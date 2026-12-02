import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import ImageKit, { toFile } from "@imagekit/nodejs";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { getStorageConfig, resolveUploadsDir, validateStorageConfig } from "../config/storage.js";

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
 * Reads upload payload options into a Buffer and byte length.
 */
async function readUploadBuffer(options) {
  const { localFilePath, buffer, stream } = options || {};
  if (Buffer.isBuffer(buffer)) {
    return { bodyBuffer: buffer, size: buffer.length };
  }
  if (buffer instanceof Uint8Array) {
    const buf = Buffer.from(buffer);
    return { bodyBuffer: buf, size: buf.length };
  }
  if (localFilePath) {
    const bodyBuffer = fs.readFileSync(localFilePath);
    return { bodyBuffer, size: bodyBuffer.length };
  }
  if (stream) {
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    const bodyBuffer = Buffer.concat(chunks);
    return { bodyBuffer, size: bodyBuffer.length };
  }
  throw new Error("uploadFile requires buffer, localFilePath, or stream.");
}

/**
 * Local Filesystem Driver
 */
class LocalStorageDriver {
  constructor(uploadsDir) {
    this.uploadsDir = uploadsDir;
  }

  getProviderName() {
    return "local";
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
 * ImageKit Cloud Storage Driver (using official @imagekit/nodejs SDK)
 */
class ImageKitStorageDriver {
  constructor(ikConfig = {}, mockClient = null, fetchImpl = null) {
    this.publicKey = (ikConfig.publicKey || "").trim();
    this.privateKey = (ikConfig.privateKey || "").trim();
    this.urlEndpoint = (ikConfig.urlEndpoint || "").trim().replace(/\/+$/, "");

    const rawFolder = (ikConfig.folder || "/papers").trim();
    this.folder = rawFolder.startsWith("/") ? rawFolder : `/${rawFolder}`;
    this.folder = this.folder.replace(/\/+$/, "") || "/papers";

    this.isPrivateFile = Boolean(ikConfig.isPrivateFile);
    this.signedUrlExpiresSeconds = ikConfig.signedUrlExpiresSeconds || 900;
    this.fetchImpl = fetchImpl || globalThis.fetch;

    if (mockClient) {
      this.client = mockClient;
    } else {
      if (!this.privateKey || !this.urlEndpoint || !this.publicKey) {
        throw new Error(
          "IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT are required for ImageKit storage."
        );
      }
      this.client = new ImageKit({
        privateKey: this.privateKey,
      });
    }
  }

  getProviderName() {
    return "imagekit";
  }

  _normalizeImageKitFilePath(keyOrPath, defaultFolder = this.folder) {
    if (!keyOrPath || typeof keyOrPath !== "string") return "";
    let clean = keyOrPath.replace(/\\/g, "/").trim();
    if (/^https?:\/\//i.test(clean)) {
      return clean;
    }
    if (clean.startsWith(this.urlEndpoint) && this.urlEndpoint) {
      clean = clean.slice(this.urlEndpoint.length);
    }
    clean = clean.replace(/^(\.\/|\/)/, "");
    if (clean.startsWith("uploads/")) {
      clean = clean.slice("uploads/".length);
    }
    if (clean.startsWith(`${defaultFolder.replace(/^\//, "")}/`)) {
      return `/${clean}`;
    }
    return `${defaultFolder}/${clean}`;
  }

  _buildUrl(keyOrUrl, { signed = false, expiresIn } = {}) {
    if (!keyOrUrl || typeof keyOrUrl !== "string") return null;

    if (/^https?:\/\//i.test(keyOrUrl) && !signed) {
      return keyOrUrl;
    }

    let src = keyOrUrl;
    if (/^https?:\/\//i.test(src) && this.urlEndpoint && src.startsWith(this.urlEndpoint)) {
      src = src.slice(this.urlEndpoint.length) || "/";
    } else if (!/^https?:\/\//i.test(src)) {
      src = this._normalizeImageKitFilePath(src);
    }

    if (this.client?.helper?.buildSrc) {
      return this.client.helper.buildSrc({
        urlEndpoint: this.urlEndpoint,
        src,
        signed: Boolean(signed),
        ...(signed && expiresIn ? { expiresIn } : {}),
      });
    }

    if (/^https?:\/\//i.test(src)) return src;
    return `${this.urlEndpoint}${src.startsWith("/") ? src : `/${src}`}`;
  }

  async _findAssetByKey(key) {
    if (!this.client?.assets?.list || !key) return null;
    const ikPath = this._normalizeImageKitFilePath(key);
    const fileName = path.posix.basename(ikPath);
    const dir = path.posix.dirname(ikPath);
    if (!fileName) return null;

    try {
      const results = await this.client.assets.list({
        path: dir === "." ? this.folder : dir,
        searchQuery: `name = "${fileName.replace(/"/g, '\\"')}"`,
        type: "file",
        limit: 10,
      });
      if (!Array.isArray(results) || results.length === 0) return null;
      return (
        results.find((item) => item.filePath === ikPath) ||
        results.find((item) => item.name === fileName) ||
        null
      );
    } catch {
      return null;
    }
  }

  async uploadFile(options, explicitKey = null) {
    const rawKey =
      explicitKey ||
      options.destinationKey ||
      options.key ||
      options.filename ||
      options.originalname ||
      `paper-${Date.now()}.pdf`;

    const normKey = normalizeStorageKey(rawKey);
    const fileName = path.posix.basename(normKey) || `paper-${Date.now()}.pdf`;
    const contentType = options.contentType || "application/pdf";
    const { bodyBuffer, size } = await readUploadBuffer(options);

    const fileParam =
      typeof toFile === "function"
        ? await toFile(bodyBuffer, fileName, { type: contentType })
        : bodyBuffer;

    // Extracted assets live under uploads/assets/<paper>/<job>/<attempt>/<file>.
    // Mirror that directory inside ImageKit so (a) identically named figures from
    // different papers cannot overwrite each other (overwriteFile defaults to true)
    // and (b) _normalizeImageKitFilePath(key) later resolves to the real location.
    // PDFs keep using the configured base folder, exactly as before.
    let targetFolder = options.folder || this.folder;
    if (!options.folder && /^uploads\/assets\//.test(normKey)) {
      const subDir = path.posix.dirname(normKey.slice("uploads/".length));
      if (subDir && subDir !== ".") {
        targetFolder = `${this.folder}/${subDir}`;
      }
    }

    const uploadParams = {
      file: fileParam,
      fileName,
      folder: targetFolder,
      useUniqueFileName: options.useUniqueFileName ?? false,
      overwriteFile: options.overwriteFile ?? true,
      ...(options.isPrivateFile !== undefined || this.isPrivateFile
        ? { isPrivateFile: options.isPrivateFile ?? this.isPrivateFile }
        : {}),
      ...(Array.isArray(options.tags) && options.tags.length > 0
        ? { tags: options.tags }
        : {}),
    };

    const response = await this.client.files.upload(uploadParams);

    if (!response || !response.fileId || !response.url) {
      throw new Error("ImageKit upload did not return fileId and url.");
    }

    return {
      key: response.filePath || normKey,
      filePath: response.filePath || normKey,
      fileId: response.fileId,
      url: response.url,
      size: response.size || size,
      contentType,
      provider: "imagekit",
    };
  }

  async getFileStream(key, options = {}) {
    const fetchFn = this.fetchImpl;
    if (typeof fetchFn !== "function") {
      throw new Error("Fetch API is unavailable for ImageKit retrieval.");
    }

    let targetUrl = options.url || null;
    if (!targetUrl && options.fileId && this.client?.files?.get) {
      try {
        const meta = await this.client.files.get(options.fileId);
        targetUrl = meta?.url || null;
      } catch (err) {
        if (err?.status === 404) return null;
      }
    }

    if (!targetUrl && key) {
      const candidate = this._buildUrl(key, {
        signed: this.isPrivateFile,
        expiresIn: this.signedUrlExpiresSeconds,
      });
      targetUrl = candidate;
    }

    if (!targetUrl) return null;

    let response = await fetchFn(targetUrl, {
      signal: AbortSignal.timeout(30_000),
    });

    // If private file requires signed URL, retry once with a signed ImageKit URL
    if ((response.status === 401 || response.status === 403) && this.privateKey) {
      const signedUrl = this._buildUrl(targetUrl, {
        signed: true,
        expiresIn: this.signedUrlExpiresSeconds,
      });
      if (signedUrl && signedUrl !== targetUrl) {
        response = await fetchFn(signedUrl, {
          signal: AbortSignal.timeout(30_000),
        });
        targetUrl = signedUrl;
      }
    }

    if (response.status === 404 && options.url && options.fileId && this.client?.files?.get) {
      try {
        const meta = await this.client.files.get(options.fileId);
        if (meta?.url && meta.url !== targetUrl) {
          targetUrl = meta.url;
          response = await fetchFn(targetUrl, {
            signal: AbortSignal.timeout(30_000),
          });
          if ((response.status === 401 || response.status === 403) && this.privateKey) {
            const signedUrl = this._buildUrl(targetUrl, {
              signed: true,
              expiresIn: this.signedUrlExpiresSeconds,
            });
            if (signedUrl && signedUrl !== targetUrl) {
              response = await fetchFn(signedUrl, {
                signal: AbortSignal.timeout(30_000),
              });
              targetUrl = signedUrl;
            }
          }
        }
      } catch {
        // Fall through to 404 handling below
      }
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`ImageKit PDF fetch failed with status ${response.status}.`);
    }

    const contentLengthHeader = response.headers?.get?.("content-length");
    const contentLength = contentLengthHeader
      ? parseInt(contentLengthHeader, 10)
      : undefined;
    const contentType =
      response.headers?.get?.("content-type") || "application/pdf";

    let stream;
    if (response.body && typeof Readable.fromWeb === "function") {
      stream = Readable.fromWeb(response.body);
    } else {
      const buf = Buffer.from(await response.arrayBuffer());
      stream = Readable.from(buf);
    }

    return {
      stream,
      contentType,
      contentLength: Number.isFinite(contentLength) ? contentLength : undefined,
      url: targetUrl,
      provider: "imagekit",
    };
  }

  async getSignedDownloadUrl(key, expiresInSeconds, options = {}) {
    const target = options.url || key;
    if (!target) return null;
    return this._buildUrl(target, {
      signed: true,
      expiresIn: expiresInSeconds || this.signedUrlExpiresSeconds,
    });
  }

  async deleteFile(key, options = {}) {
    try {
      let fileId = options?.fileId || null;

      if (!fileId && key) {
        // Check if key itself is an ImageKit 24-char hex ID
        if (/^[a-f0-9]{24}$/i.test(key)) {
          fileId = key;
        } else {
          const asset = await this._findAssetByKey(key);
          fileId = asset?.fileId || null;
        }
      }

      if (!fileId) {
        return false;
      }

      await this.client.files.delete(fileId);
      return true;
    } catch (err) {
      if (err?.status === 404) {
        return false;
      }
      console.warn(`[ImageKitStorage] Failed to delete file ${options?.fileId || key}:`, err.message);
      return false;
    }
  }

  async deleteFiles(items = []) {
    if (!items || items.length === 0) return true;

    const fileIds = [];
    const fallbackKeys = [];

    for (const item of items) {
      if (typeof item === "object" && item?.fileId) {
        fileIds.push(item.fileId);
      } else if (typeof item === "string" && /^[a-f0-9]{24}$/i.test(item)) {
        fileIds.push(item);
      } else {
        fallbackKeys.push(typeof item === "object" ? item.key || item.filePath : item);
      }
    }

    let allDeleted = true;

    if (fileIds.length > 0 && this.client?.files?.bulk?.delete) {
      try {
        for (let i = 0; i < fileIds.length; i += 100) {
          await this.client.files.bulk.delete({
            fileIds: fileIds.slice(i, i + 100),
          });
        }
      } catch (err) {
        console.warn("[ImageKitStorage] Bulk delete failed, falling back:", err.message);
        for (const id of fileIds) {
          const ok = await this.deleteFile(id, { fileId: id });
          if (!ok) allDeleted = false;
        }
      }
    } else if (fileIds.length > 0) {
      for (const id of fileIds) {
        const ok = await this.deleteFile(id, { fileId: id });
        if (!ok) allDeleted = false;
      }
    }

    for (const key of fallbackKeys) {
      if (!key) continue;
      const ok = await this.deleteFile(key);
      if (!ok) allDeleted = false;
    }

    return allDeleted;
  }

  async fileExists(key, options = {}) {
    const meta = await this.getFileMetadata(key, options);
    return Boolean(meta);
  }

  async getFileMetadata(key, options = {}) {
    try {
      let details = null;
      if (options?.fileId && this.client?.files?.get) {
        details = await this.client.files.get(options.fileId);
      } else if (key) {
        details = await this._findAssetByKey(key);
      }

      if (!details) return null;

      return {
        fileId: details.fileId,
        url: details.url,
        filePath: details.filePath,
        size: details.size,
        lastModified: details.updatedAt || details.createdAt,
        contentType: "application/pdf",
        provider: "imagekit",
      };
    } catch (err) {
      if (err?.status === 404) {
        return null;
      }
      throw err;
    }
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

  getProviderName() {
    return "s3";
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
    const contentType = options.contentType || "application/pdf";
    const metadata = options.metadata || {};

    const { bodyBuffer: bodyData, size } = await readUploadBuffer(options);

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
    this.init(customConfig);
  }

  init(customConfig = null) {
    const config = customConfig || getStorageConfig();
    this.provider = config.provider;
    this.uploadsDir = resolveUploadsDir();

    if (
      this.provider === "imagekit" &&
      config.imagekit.publicKey &&
      config.imagekit.privateKey &&
      config.imagekit.urlEndpoint
    ) {
      this.driver = new ImageKitStorageDriver(config.imagekit);
    } else if (this.provider === "s3") {
      validateStorageConfig(config);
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

  resetDriver() {
    this.init();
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

  async getFileStream(key, options = {}) {
    return await this.driver.getFileStream(key, options);
  }

  async getSignedDownloadUrl(key, expiresInSeconds, options = {}) {
    return await this.driver.getSignedDownloadUrl(key, expiresInSeconds, options);
  }

  async deleteFile(key, options = {}) {
    return await this.driver.deleteFile(key, options);
  }

  async deleteFiles(keys) {
    return await this.driver.deleteFiles(keys);
  }

  async fileExists(key, options = {}) {
    return await this.driver.fileExists(key, options);
  }

  async getFileMetadata(key, options = {}) {
    return await this.driver.getFileMetadata(key, options);
  }
}

export const storageService = new StorageService();
export { LocalStorageDriver, ImageKitStorageDriver, S3StorageDriver, StorageService };
export default storageService;
