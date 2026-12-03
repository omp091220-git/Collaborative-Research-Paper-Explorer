// backend/src/utils/emailService.js
// Gmail API (OAuth 2.0) Email Service — Vercel serverless compatible (stateless HTTPS, zero SMTP sockets).

import crypto from "node:crypto";

const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
const OAUTH_TIMEOUT_MS = 10 * 1000;
const GMAIL_SEND_TIMEOUT_MS = 15 * 1000;
const DEFAULT_SENDER_NAME = "Collaborative Research Paper Explorer";

let testGmailClient = null;
let testFetchImpl = null;

// In-memory access token cache reused across warm serverless invocations.
let tokenCache = {
  accessToken: null,
  expiresAt: 0,
  credentialFingerprint: null,
};
let pendingTokenRefresh = null;

/**
 * Inject a mock Gmail client for automated tests.
 * Pass null to restore the default Gmail API client.
 */
export const setGmailClientForTesting = (client) => {
  testGmailClient = client;
};

export const _setGmailClientForTesting = setGmailClientForTesting;

export const resetGmailClientForTesting = () => {
  testGmailClient = null;
};

export const _resetGmailClientForTesting = resetGmailClientForTesting;

/**
 * Inject a custom fetch implementation for automated tests.
 */
export const setFetchForTesting = (fetchFn) => {
  testFetchImpl = fetchFn;
};

export const _setFetchForTesting = setFetchForTesting;

export const resetFetchForTesting = () => {
  testFetchImpl = null;
};

export const _resetFetchForTesting = resetFetchForTesting;

export const resetTokenCacheForTesting = () => {
  tokenCache = {
    accessToken: null,
    expiresAt: 0,
    credentialFingerprint: null,
  };
  pendingTokenRefresh = null;
};

export const _resetTokenCacheForTesting = resetTokenCacheForTesting;

const getFetch = () => {
  const fn = testFetchImpl || globalThis.fetch;
  if (typeof fn !== "function") {
    throw new Error("Global fetch API is unavailable in this Node.js runtime.");
  }
  return fn;
};

const getGmailCredentials = () => {
  const clientId = (process.env.GMAIL_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GMAIL_CLIENT_SECRET || "").trim();
  const refreshToken = (process.env.GMAIL_REFRESH_TOKEN || "").trim();
  const senderEmail = (process.env.GMAIL_SENDER_EMAIL || "").trim();
  const from = (process.env.GMAIL_FROM || "").trim();

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, or GMAIL_REFRESH_TOKEN environment variable is missing."
    );
  }

  const fingerprint = crypto
    .createHash("sha256")
    .update(`${clientId}:${clientSecret}:${refreshToken}`)
    .digest("hex");

  return {
    clientId,
    clientSecret,
    refreshToken,
    senderEmail,
    from,
    fingerprint,
  };
};

const resolveSenderAddress = () => {
  const from = (process.env.GMAIL_FROM || "").trim();
  if (from) return sanitizeHeaderValue(from);

  const senderEmail = (process.env.GMAIL_SENDER_EMAIL || "").trim();
  if (senderEmail) {
    return `"${DEFAULT_SENDER_NAME}" <${sanitizeHeaderValue(senderEmail)}>`;
  }

  return "";
};

const sanitizeHeaderValue = (value) =>
  String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim();

const encodeSubjectHeader = (subject) => {
  const clean = sanitizeHeaderValue(subject);
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  const encoded = Buffer.from(clean, "utf8").toString("base64");
  return `=?UTF-8?B?${encoded}?=`;
};

const wrapBase64 = (input) => {
  const b64 = Buffer.from(String(input ?? ""), "utf8").toString("base64");
  return b64.match(/.{1,76}/g)?.join("\r\n") || "";
};

/**
 * Escapes interpolated values before inserting them into HTML templates.
 */
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

/**
 * Builds a base64url-encoded RFC 2822 MIME message suitable for Gmail API `users.messages.send`.
 */
export const buildRawMimeMessage = ({ from, to, subject, text, html }) => {
  const cleanTo = sanitizeHeaderValue(to);
  if (!cleanTo) {
    throw new Error("Recipient email address is required.");
  }

  const headers = [
    "MIME-Version: 1.0",
    ...(from ? [`From: ${sanitizeHeaderValue(from)}`] : []),
    `To: ${cleanTo}`,
    `Subject: ${encodeSubjectHeader(subject || "")}`,
  ];

  let mimeBody;

  if (text && html) {
    const boundary = `crpe_alt_${crypto.randomBytes(12).toString("hex")}`;
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    mimeBody = [
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      wrapBase64(text),
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      wrapBase64(html),
      `--${boundary}--`,
      "",
    ].join("\r\n");
  } else if (html) {
    headers.push('Content-Type: text/html; charset="UTF-8"');
    headers.push("Content-Transfer-Encoding: base64");
    mimeBody = wrapBase64(html);
  } else {
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    headers.push("Content-Transfer-Encoding: base64");
    mimeBody = wrapBase64(text || "");
  }

  const rawMessage = `${headers.join("\r\n")}\r\n\r\n${mimeBody}`;
  return Buffer.from(rawMessage, "utf8").toString("base64url");
};

/**
 * Exchanges the configured OAuth 2.0 refresh token for a short-lived Gmail API access token.
 * Uses in-memory caching across warm Vercel serverless invocations and deduplicates concurrent refreshes.
 */
export const getGmailAccessToken = async ({ forceRefresh = false } = {}) => {
  const creds = getGmailCredentials();

  const cacheValid =
    !forceRefresh &&
    tokenCache.accessToken &&
    tokenCache.credentialFingerprint === creds.fingerprint &&
    Date.now() < tokenCache.expiresAt - TOKEN_REFRESH_BUFFER_MS;

  if (cacheValid) {
    return tokenCache.accessToken;
  }

  if (forceRefresh) {
    tokenCache = {
      accessToken: null,
      expiresAt: 0,
      credentialFingerprint: creds.fingerprint,
    };
  }

  if (pendingTokenRefresh) {
    return pendingTokenRefresh;
  }

  pendingTokenRefresh = (async () => {
    const fetchFn = getFetch();
    const body = new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    });

    const response = await fetchFn(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok || !data?.access_token) {
      const oauthError = data?.error_description || data?.error || `HTTP ${response.status}`;
      throw new Error(`Gmail OAuth token refresh failed: ${oauthError}`);
    }

    const expiresInSec = Number(data.expires_in) > 0 ? Number(data.expires_in) : 3600;
    tokenCache = {
      accessToken: data.access_token,
      expiresAt: Date.now() + expiresInSec * 1000,
      credentialFingerprint: creds.fingerprint,
    };

    return tokenCache.accessToken;
  })();

  try {
    return await pendingTokenRefresh;
  } finally {
    pendingTokenRefresh = null;
  }
};

const sendRawViaGmailApi = async (rawMessage, allowRetry = true) => {
  const fetchFn = getFetch();
  const accessToken = await getGmailAccessToken({ forceRefresh: false });

  const response = await fetchFn(GMAIL_SEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: rawMessage }),
    signal: AbortSignal.timeout(GMAIL_SEND_TIMEOUT_MS),
  });

  if (response.status === 401 && allowRetry) {
    const freshToken = await getGmailAccessToken({ forceRefresh: true });
    const retryResponse = await fetchFn(GMAIL_SEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${freshToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: rawMessage }),
      signal: AbortSignal.timeout(GMAIL_SEND_TIMEOUT_MS),
    });

    let retryData = {};
    try {
      retryData = await retryResponse.json();
    } catch {
      retryData = {};
    }

    if (!retryResponse.ok) {
      const apiMsg =
        retryData?.error?.message ||
        retryData?.error_description ||
        `Gmail API responded with status ${retryResponse.status}`;
      throw new Error(apiMsg);
    }

    return {
      messageId: retryData.id || retryData.messageId || null,
      threadId: retryData.threadId || null,
    };
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const apiMsg =
      data?.error?.message ||
      data?.error_description ||
      `Gmail API responded with status ${response.status}`;
    throw new Error(apiMsg);
  }

  return {
    messageId: data.id || data.messageId || null,
    threadId: data.threadId || null,
  };
};

/**
 * Creates a Gmail API client configured via Google OAuth 2.0 environment variables.
 */
export const createGmailClient = () => {
  if (testGmailClient) {
    return testGmailClient;
  }

  // Validate required OAuth 2.0 credentials eagerly
  getGmailCredentials();

  return {
    getAccessToken: getGmailAccessToken,
    sendMail: async ({ from, to, subject, text, html }) => {
      const effectiveFrom = from || resolveSenderAddress();
      const raw = buildRawMimeMessage({
        from: effectiveFrom,
        to,
        subject,
        text,
        html,
      });
      return sendRawViaGmailApi(raw);
    },
  };
};

const resolveEmailMode = () => {
  const isProduction = process.env.NODE_ENV === "production";
  let mode = (process.env.EMAIL_SERVICE_MODE || "").trim().toLowerCase();

  if (!mode) {
    const hasGmailCreds = Boolean(
      process.env.GMAIL_CLIENT_ID &&
        process.env.GMAIL_CLIENT_SECRET &&
        process.env.GMAIL_REFRESH_TOKEN
    );
    mode = hasGmailCreds ? "gmail" : isProduction ? "disabled" : "console";
  }

  if (!["gmail", "console", "disabled"].includes(mode)) {
    throw new Error("EMAIL_SERVICE_MODE must be gmail, console, or disabled.");
  }

  return mode;
};

/**
 * Generic email dispatcher using the Gmail API (OAuth 2.0), console logging (dev), or disabled mode.
 */
export const sendEmail = async ({ to, subject, text, html, from, consolePreview } = {}) => {
  if (typeof to !== "string" || !to.trim()) {
    throw new Error("Recipient email is required.");
  }

  const isProduction = process.env.NODE_ENV === "production";
  const mode = resolveEmailMode();

  if (mode === "console") {
    if (isProduction) {
      console.error("Console email mode is not permitted in production.");
      return {
        success: false,
        mode: "console",
        error: "Console email mode is not permitted in production.",
      };
    }

    if (typeof consolePreview === "function") {
      consolePreview();
    } else {
      console.log("\n========== [DEVELOPMENT EMAIL] ==========");
      console.log(`To: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log("=========================================\n");
    }

    return {
      success: true,
      mode: "console",
    };
  }

  if (mode === "disabled") {
    if (isProduction) {
      console.warn("Email delivery is disabled.");
    }
    return {
      success: false,
      mode: "disabled",
    };
  }

  let client;
  try {
    client = createGmailClient();
  } catch (error) {
    console.error("Gmail API configuration failed:", error.message);
    return {
      success: false,
      mode: "gmail",
      error: "Email service is not configured correctly.",
    };
  }

  const sender = from || resolveSenderAddress();

  try {
    const info = await client.sendMail({
      from: sender,
      to: to.trim(),
      subject,
      text,
      html,
    });

    if (!isProduction) {
      console.log(`[EMAIL SUCCESS] Email sent via Gmail API. Message ID: ${info?.messageId}`);
    }

    return {
      success: true,
      mode: "gmail",
      messageId: info?.messageId || null,
    };
  } catch (error) {
    console.error("Gmail API email delivery failed:", error.message);
    return {
      success: false,
      mode: "gmail",
      error: error.message || "Email could not be delivered.",
    };
  }
};

/**
 * Sends a password-reset email.
 *
 * @param {object} params
 * @param {string} params.to Recipient email
 * @param {string} [params.name] Recipient name
 * @param {string} params.resetToken Raw reset token
 * @param {string} [params.resetUrl] Optional reset URL override
 */
export const sendPasswordResetEmail = async ({
  to,
  name,
  resetToken,
  resetUrl,
}) => {
  if (
    typeof to !== "string" ||
    !to.trim() ||
    typeof resetToken !== "string" ||
    !resetToken
  ) {
    throw new Error("Recipient email and reset token are required.");
  }

  const frontendUrl = (
    process.env.FRONTEND_URL || "http://localhost:5173"
  ).replace(/\/+$/, "");

  const targetUrl =
    resetUrl ||
    `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

  const recipientName = name?.trim() || "Researcher";
  const subject =
    "Password Reset Request - Collaborative Research Paper Explorer";

  const text = `Hello ${recipientName},

We received a request to reset your password for the Collaborative Research Paper Explorer.

Use the following link to choose a new password:
${targetUrl}

This link is valid for 15 minutes and can only be used once.

If you did not request this password reset, you can ignore this email.

Best regards,
The Collaborative Research Paper Explorer Team`;

  const safeName = escapeHtml(recipientName);
  const safeEmail = escapeHtml(to);
  const safeUrl = escapeHtml(targetUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Password Reset Request</title>
</head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;color:#334155;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:32px">
    <h1 style="color:#0f172a;text-align:center">Research Paper Explorer</h1>
    <p style="text-align:center;color:#64748b">Password Reset Request</p>

    <p>Hello <strong>${safeName}</strong>,</p>
    <p>We received a request to reset the password for the account associated with <strong>${safeEmail}</strong>.</p>

    <p style="text-align:center;margin:28px 0">
      <a href="${safeUrl}" style="background:#4f46e5;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block">
        Reset My Password
      </a>
    </p>

    <p>This link is valid for 15 minutes and can only be used once. If you did not request this, you can ignore this email.</p>

    <p>If the button does not work, copy this link into your browser:</p>
    <p style="word-break:break-all"><a href="${safeUrl}">${safeUrl}</a></p>

    <hr style="border:0;border-top:1px solid #e2e8f0;margin-top:28px">
    <p style="text-align:center;color:#94a3b8;font-size:12px">
      Collaborative Research Paper Explorer
    </p>
  </div>
</body>
</html>`;

  const result = await sendEmail({
    to,
    subject,
    text,
    html,
    consolePreview: () => {
      console.log("\n========== [DEVELOPMENT EMAIL] ==========");
      console.log(`To: ${to}`);
      console.log(`Name: ${name || "Researcher"}`);
      console.log(`Subject: ${subject}`);
      console.log(`Reset link: ${targetUrl}`);
      console.log("Validity: 15 minutes; single use");
      console.log("=========================================\n");
    },
  });

  if (result.mode === "console" && result.success) {
    return { ...result, targetUrl };
  }

  if (!result.success && result.mode === "gmail") {
    return {
      ...result,
      error: result.error || "Password-reset email could not be delivered.",
    };
  }

  return result;
};

/**
 * Sends an email-verification email.
 *
 * @param {object} params
 * @param {string} params.to Recipient email
 * @param {string} [params.name] Recipient name
 * @param {string} params.verificationToken Raw verification token
 * @param {string} [params.verificationUrl] Optional verification URL override
 */
export const sendEmailVerificationEmail = async ({
  to,
  name,
  verificationToken,
  verificationUrl,
}) => {
  if (
    typeof to !== "string" ||
    !to.trim() ||
    typeof verificationToken !== "string" ||
    !verificationToken
  ) {
    throw new Error("Recipient email and verification token are required.");
  }

  const frontendUrl = (
    process.env.FRONTEND_URL || "http://localhost:5173"
  ).replace(/\/+$/, "");

  const targetUrl =
    verificationUrl ||
    `${frontendUrl}/verify-email?token=${encodeURIComponent(
      verificationToken
    )}`;

  const recipientName = name?.trim() || "Researcher";
  const subject = "Verify Your Email - Collaborative Research Paper Explorer";

  const text = `Hello ${recipientName},

Thank you for registering with the Collaborative Research Paper Explorer.

Please verify your email address to activate your account by clicking the link below:
${targetUrl}

This link is valid for 24 hours and can only be used once.

If you did not create an account, you can safely ignore this email.

Best regards,
The Collaborative Research Paper Explorer Team`;

  const safeName = escapeHtml(recipientName);
  const safeEmail = escapeHtml(to);
  const safeUrl = escapeHtml(targetUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Verify Your Email</title>
</head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;color:#334155;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:32px">
    <h1 style="color:#0f172a;text-align:center">Research Paper Explorer</h1>
    <p style="text-align:center;color:#64748b">Email Verification</p>

    <p>Hello <strong>${safeName}</strong>,</p>
    <p>Thank you for creating an account associated with <strong>${safeEmail}</strong>. Please confirm your email address to activate your account.</p>

    <p style="text-align:center;margin:28px 0">
      <a href="${safeUrl}" style="background:#4f46e5;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:bold">
        Verify My Email
      </a>
    </p>

    <p>This link is valid for 24 hours and can only be used once.</p>

    <p>If the button does not work, copy this link into your browser:</p>
    <p style="word-break:break-all"><a href="${safeUrl}">${safeUrl}</a></p>

    <hr style="border:0;border-top:1px solid #e2e8f0;margin-top:28px">
    <p style="text-align:center;color:#94a3b8;font-size:12px">
      Collaborative Research Paper Explorer
    </p>
  </div>
</body>
</html>`;

  const result = await sendEmail({
    to,
    subject,
    text,
    html,
    consolePreview: () => {
      console.log("\n========== [DEVELOPMENT EMAIL - VERIFICATION] ==========");
      console.log(`To: ${to}`);
      console.log(`Name: ${name || "Researcher"}`);
      console.log(`Subject: ${subject}`);
      console.log(`Verification link: ${targetUrl}`);
      console.log("Validity: 24 hours; single use");
      console.log("=========================================================\n");
    },
  });

  if (result.mode === "console" && result.success) {
    return { ...result, targetUrl };
  }

  if (!result.success && result.mode === "gmail") {
    return {
      ...result,
      error:
        result.error === "Email service is not configured correctly."
          ? result.error
          : "Email verification could not be delivered.",
    };
  }

  return result;
};

export default {
  sendEmail,
  sendPasswordResetEmail,
  sendEmailVerificationEmail,
  createGmailClient,
  getGmailAccessToken,
  buildRawMimeMessage,
  setGmailClientForTesting,
  resetGmailClientForTesting,
  setFetchForTesting,
  resetFetchForTesting,
  resetTokenCacheForTesting,
};
