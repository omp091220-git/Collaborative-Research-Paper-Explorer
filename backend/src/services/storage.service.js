import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { storageConfig, resolveUploadsDir, validateStorageConfig } from "../config/storage.js";

/**
 * Normalizes any file path or key into a standard relative storage key with POSIX forward slashes.
 * e.g. "uploads\\123.pdf" -> "uploads/123.pdf"
 *      "C:\\app\\uploads\\123.pdf" -> "uploads/123.pdf"
 */
export function normalizeStorageKey(inputPath) {
  if (!inputPath || typeof inputPath !== "string") return "";

  const uploadsDir = resolveUploadsDir();
  let normalized = inputPath.replace(/\\/g, "/");

  if (normalized.split("/").includes("..")) {
    throw new Error("Invalid storage key: path traversal is not allowed.");
  }

  // If absolute path within uploadsDir, make relative
  const normUploadsDir = uploadsDir.replace(/\\/g, "/");
  if (normalized.startsWith(normUploadsDir)) {
    normalized = normalized.slice(normUploadsDir.length);
    if (normalized.startsWith("/")) normalized = normalized.slice(1);
    return `uploads/${normalized}`;
  }

  // If starts with uploads/, keep it clean
  if (normalized.startsWith("uploads/")) {
    return normalized;
  }

  // Strip leading slash or dot-slash
  normalized = normalized.replace(/^(\.\/|\/)/, "");

  if (!normalized.startsWith("uploads/")) {
    return `uploads/${normalized}`;
  }

  return normalized;
}

/**
 * Local Filesystem Driver
 */
class LocalStorageDriver {
  constructor(uploadsDir) {
    this.uploadsDir = uploadsDir;
  }

  getAbsoluteDiskPath(key) {
    const normKey = normalizeStorageKey(key);
    // Remove "uploads/" prefix to resolve within uploadsDir
    const subPath = normKey.replace(/^uploads\/?/, "");
    const baseDir = path.resolve(this.uploadsDir);
    const resolved = path.resolve(baseDir, subPath);
    if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
      throw new Error("Invalid storage key: path escapes uploads directory.");
    }
    return resolved;
  }

  async uploadFile(options, explicitKey = null) {
    const rawKey =
      explicitKey ||
      options.destinationKey ||
      options.key ||
      options.filename ||
      options.originalname ||
      "file.pdf";
    const normKey = normalizeStorageKey(rawKey);
    const destPath = this.getAbsoluteDiskPath(normKey);

    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const { localFilePath, buffer, stream, contentType = "application/pdf" } = options;
    let size = 0;

    if (buffer) {
      fs.writeFileSync(destPath, buffer);
      size = buffer.length;
    } else if (localFilePath) {
      const resolvedSrc = path.resolve(localFilePath);
      if (resolvedSrc !== destPath) {
        fs.copyFileSync(resolvedSrc, destPath);
      }
      const stats = fs.statSync(destPath);
      size = stats.size;
    } else if (stream) {
      await new Promise((resolve, reject) => {
        const writeStream = fs.createWriteStream(destPath);
        stream.pipe(writeStream);
        writeStream.on("finish", resolve);
        writeStream.on("error", reject);
      });
      const stats = fs.statSync(destPath);
      size = stats.size;
    } else {
      throw new Error("uploadFile requires buffer, localFilePath, or stream.");
    }

    return {
      key: normKey,
      size,
      contentType,
      provider: "local",
    };
  }

  async getFileStream(key) {
    const absPath = this.getAbsoluteDiskPath(key);
    if (!fs.existsSync(absPath)) {
      return null;
    }
    const stats = fs.statSync(absPath);
    return {
      stream: fs.createReadStream(absPath),
      contentType: "application/pdf",
      contentLength: stats.size,
      absolutePath: absPath,
      provider: "local",
    };
  }

  async getSignedDownloadUrl(_key, _expiresInSeconds) {
    // Local driver does not generate cloud presigned URLs
    return null;
  }

  async deleteFile(key) {
    try {
      const absPath = this.getAbsoluteDiskPath(key);
      if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
        return true;
      }
      return false;
    } catch (err) {
      console.warn(`[LocalStorage] Failed to delete file ${key}:`, err.message);
      return false;
    }
  }

  async deleteFiles(keys = []) {
    let allDeleted = true;
    for (const key of keys) {
      const deleted = await this.deleteFile(key);
      if (!deleted) allDeleted = false;
    }
    return allDeleted;
  }

  async fileExists(key) {
    const absPath = this.getAbsoluteDiskPath(key);
    return fs.existsSync(absPath);
  }

  async getFileMetadata(key) {
    const absPath = this.getAbsoluteDiskPath(key);
    if (!fs.existsSync(absPath)) return null;
    const stats = fs.statSync(absPath);
    return {
      size: stats.size,
      lastModified: stats.mtime,
      contentType: "application/pdf",
      provider: "local",
    };
  }
}

/**
 * S3-Compatible Cloud Storage Driver (AWS S3, Cloudflare R2, MinIO)
 */
class S3StorageDriver {
  constructor(s3Config, mockClient = null) {
    this.bucket = s3Config.bucket;
    this.signedUrlExpiresSeconds = s3Config.signedUrlExpiresSeconds || 900;
    this.signedUrlGenerator = s3Config.signedUrlGenerator || null;

    if (mockClient || s3Config.client) {
      this.client = mockClient || s3Config.client;
    } else {
      const clientConfig = {
        region: s3Config.region || "auto",
        credentials: {
          accessKeyId: s3Config.accessKeyId,
          secretAccessKey: s3Config.secretAccessKey,
        },
      };

      if (s3Config.endpoint) {
        clientConfig.endpoint = s3Config.endpoint;
      }
      if (s3Config.forcePathStyle) {
        clientConfig.forcePathStyle = true;
      }

      this.client = new S3Client(clientConfig);
    }
  }

  async uploadFile(options, explicitKey = null) {
    const rawKey =
      explicitKey ||
      options.destinationKey ||
      options.key ||
      options.filename ||
      options.originalname ||
      "file.pdf";
    const normKey = normalizeStorageKey(rawKey);

    const {
      localFilePath,
      buffer,
      stream,
      contentType = "application/pdf",
      metadata = {},
    } = options;

    let bodyData;
    let size = 0;

    if (buffer) {
      bodyData = buffer;
      size = buffer.length;
    } else if (localFilePath) {
      bodyData = fs.readFileSync(localFilePath);
      size = bodyData.length;
    } else if (stream) {
      // Buffer the stream to ensure size is known for S3 content-length
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      }
      bodyData = Buffer.concat(chunks);
      size = bodyData.length;
    } else {
      throw new Error("uploadFile requires buffer, localFilePath, or stream.");
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: normKey,
      Body: bodyData,
      ContentType: contentType,
      ContentLength: size,
      Metadata: metadata,
    });

    const response = await this.client.send(command);

    return {
      key: normKey,
      size,
      contentType,
      etag: response.ETag,
      provider: "s3",
    };
  }

  async getFileStream(key) {
    const normKey = normalizeStorageKey(key);
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: normKey,
      });

      const response = await this.client.send(command);

      return {
        stream: response.Body instanceof Readable ? response.Body : Readable.from(response.Body),
        contentType: response.ContentType || "application/pdf",
        contentLength: response.ContentLength,
        etag: response.ETag,
        provider: "s3",
      };
    } catch (err) {
      if (err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404) {
        return null;
      }
      throw err;
    }
  }

  async getSignedDownloadUrl(key, expiresInSeconds) {
    const normKey = normalizeStorageKey(key);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: normKey,
    });

    if (this.signedUrlGenerator) {
      return await this.signedUrlGenerator(this.client, command, {
        expiresIn: expiresInSeconds || this.signedUrlExpiresSeconds,
      });
    }

    return await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds || this.signedUrlExpiresSeconds,
    });
  }

  async deleteFile(key) {
    const normKey = normalizeStorageKey(key);
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: normKey,
      });
      await this.client.send(command);
      return true;
    } catch (err) {
      console.warn(`[S3Storage] Failed to delete ${normKey}:`, err.message);
      return false;
    }
  }

  async deleteFiles(keys = []) {
    if (!keys || keys.length === 0) return true;
    const normKeys = keys.map(normalizeStorageKey);

    try {
      const command = new DeleteObjectsCommand({
        Bucket: this.bucket,
        Delete: {
          Objects: normKeys.map((k) => ({ Key: k })),
          Quiet: true,
        },
      });
      await this.client.send(command);
      return true;
    } catch (err) {
      console.warn("[S3Storage] Bulk delete failed, falling back to sequential delete:", err.message);
      let allDeleted = true;
      for (const k of normKeys) {
        const ok = await this.deleteFile(k);
        if (!ok) allDeleted = false;
      }
      return allDeleted;
    }
  }

  async fileExists(key) {
    const normKey = normalizeStorageKey(key);
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: normKey,
      });
      await this.client.send(command);
      return true;
    } catch (err) {
      if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  async getFileMetadata(key) {
    const normKey = normalizeStorageKey(key);
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: normKey,
      });
      const response = await this.client.send(command);
      return {
        size: response.ContentLength,
        lastModified: response.LastModified,
        contentType: response.ContentType,
        etag: response.ETag,
        provider: "s3",
      };
    } catch (err) {
      if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
        return null;
      }
      throw err;
    }
  }
}

/**
 * Storage Service Factory & Facade
 */
class StorageService {
  constructor(customConfig = null) {
    this.init(customConfig || storageConfig);
  }

  init(config = storageConfig) {
    validateStorageConfig(config);
    this.provider = config.provider;
    this.uploadsDir = config.uploadsDir || resolveUploadsDir();

    if (this.provider === "s3") {
      this.driver = new S3StorageDriver(config.s3);
    } else {
      this.driver = new LocalStorageDriver(this.uploadsDir);
      this.provider = "local";
    }
  }

  /**
   * Override provider or driver for testing purposes
   */
  setDriverForTesting(provider, customDriver) {
    if (typeof provider === "object" && !customDriver) {
      this.driver = provider;
      this.provider = typeof provider.getProviderName === "function" ? provider.getProviderName() : "custom";
    } else {
      this.provider = provider;
      this.driver = customDriver;
    }
  }

  getProvider() {
    return this.provider;
  }

  getStorageProvider() {
    return this.provider;
  }

  getUploadsDir() {
    return this.uploadsDir;
  }

  getLocalAbsolutePath(key) {
    if (this.driver instanceof LocalStorageDriver) {
      return this.driver.getAbsoluteDiskPath(key);
    }
    const cleanKey = normalizeStorageKey(key);
    const relativeSubpath = cleanKey.startsWith("uploads/")
      ? cleanKey.slice("uploads/".length)
      : cleanKey;
    return path.resolve(this.uploadsDir || resolveUploadsDir(), relativeSubpath);
  }

  getCanonicalKey(inputPath) {
    return normalizeStorageKey(inputPath);
  }

  async uploadFile(options, key = null) {
    return await this.driver.uploadFile(options, key);
  }

  async getFileStream(key) {
    return await this.driver.getFileStream(key);
  }

  async getSignedDownloadUrl(key, expiresInSeconds) {
    return await this.driver.getSignedDownloadUrl(key, expiresInSeconds);
  }

  async deleteFile(key) {
    return await this.driver.deleteFile(key);
  }

  async deleteFiles(keys) {
    return await this.driver.deleteFiles(keys);
  }

  async fileExists(key) {
    return await this.driver.fileExists(key);
  }

  async getFileMetadata(key) {
    return await this.driver.getFileMetadata(key);
  }
}

export const storageService = new StorageService();
export { LocalStorageDriver, S3StorageDriver, StorageService };
export default storageService;
