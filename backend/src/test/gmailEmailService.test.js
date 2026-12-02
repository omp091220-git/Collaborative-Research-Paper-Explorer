import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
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
} from "../utils/emailService.js";

describe("Gmail API (OAuth 2.0) Email Service", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    resetGmailClientForTesting();
    resetFetchForTesting();
    resetTokenCacheForTesting();
    process.env = { ...originalEnv };
  });

  it("buildRawMimeMessage constructs valid base64url multipart/alternative MIME with sanitized headers", () => {
    const raw = buildRawMimeMessage({
      from: '"ScholarSphere" <sender@university.edu>',
      to: "user@example.com\r\nBcc: attacker@evil.com",
      subject: "Verify Your Email — ScholarSphere",
      text: "Hello plain text",
      html: "<p>Hello <strong>HTML</strong></p>",
    });

    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    assert.match(decoded, /MIME-Version: 1\.0/);
    assert.match(decoded, /From: "ScholarSphere" <sender@university\.edu>/);
    assert.match(decoded, /To: user@example\.com Bcc: attacker@evil\.com/);
    assert.doesNotMatch(decoded, /To: user@example\.com\r\nBcc:/);
    assert.match(decoded, /Subject: =\?UTF-8\?B\?/);
    assert.match(decoded, /Content-Type: multipart\/alternative; boundary="crpe_alt_/);
    assert.match(decoded, /Content-Type: text\/plain; charset="UTF-8"/);
    assert.match(decoded, /Content-Type: text\/html; charset="UTF-8"/);
    assert.ok(decoded.includes(Buffer.from("Hello plain text", "utf8").toString("base64")));
    assert.ok(decoded.includes(Buffer.from("<p>Hello <strong>HTML</strong></p>", "utf8").toString("base64")));
  });

  it("createGmailClient throws when OAuth credentials are missing", () => {
    delete process.env.GMAIL_CLIENT_ID;
    delete process.env.GMAIL_CLIENT_SECRET;
    delete process.env.GMAIL_REFRESH_TOKEN;

    assert.throws(
      () => createGmailClient(),
      /GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, or GMAIL_REFRESH_TOKEN environment variable is missing/
    );
  });

  it("getGmailAccessToken exchanges refresh token, caches in memory, and deduplicates concurrent refreshes", async () => {
    process.env.GMAIL_CLIENT_ID = "client-id-123";
    process.env.GMAIL_CLIENT_SECRET = "client-secret-xyz";
    process.env.GMAIL_REFRESH_TOKEN = "refresh-token-abc";

    let tokenFetchCount = 0;
    setFetchForTesting(async (url, opts) => {
      tokenFetchCount++;
      assert.equal(url, "https://oauth2.googleapis.com/token");
      assert.equal(opts.method, "POST");
      assert.match(opts.body, /grant_type=refresh_token/);
      assert.match(opts.body, /refresh_token=refresh-token-abc/);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: "ya29.mock-access-token",
          expires_in: 3600,
          token_type: "Bearer",
        }),
      };
    });

    const [t1, t2] = await Promise.all([
      getGmailAccessToken(),
      getGmailAccessToken(),
    ]);
    const t3 = await getGmailAccessToken();

    assert.equal(t1, "ya29.mock-access-token");
    assert.equal(t2, "ya29.mock-access-token");
    assert.equal(t3, "ya29.mock-access-token");
    assert.equal(tokenFetchCount, 1);
  });

  it("retries once with a refreshed access token when Gmail API returns 401", async () => {
    process.env.EMAIL_SERVICE_MODE = "gmail";
    process.env.GMAIL_CLIENT_ID = "client-id-123";
    process.env.GMAIL_CLIENT_SECRET = "client-secret-xyz";
    process.env.GMAIL_REFRESH_TOKEN = "refresh-token-abc";
    process.env.GMAIL_SENDER_EMAIL = "noreply@university.edu";

    let tokenCall = 0;
    let sendCall = 0;
    const authHeaders = [];

    setFetchForTesting(async (url, opts) => {
      if (url === "https://oauth2.googleapis.com/token") {
        tokenCall++;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: tokenCall === 1 ? "ya29.stale-token" : "ya29.fresh-token",
            expires_in: 3600,
          }),
        };
      }

      if (url === "https://gmail.googleapis.com/gmail/v1/users/me/messages/send") {
        sendCall++;
        authHeaders.push(opts.headers.Authorization);
        if (sendCall === 1) {
          return {
            ok: false,
            status: 401,
            json: async () => ({ error: { message: "Invalid Credentials" } }),
          };
        }

        const parsedBody = JSON.parse(opts.body);
        assert.ok(parsedBody.raw, "Gmail send payload must contain base64url raw message");
        const decodedMime = Buffer.from(parsedBody.raw, "base64url").toString("utf8");
        assert.match(decodedMime, /To: researcher@university\.edu/);

        return {
          ok: true,
          status: 200,
          json: async () => ({ id: "18f123abc", threadId: "18f123thread" }),
        };
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    const result = await sendEmailVerificationEmail({
      to: "researcher@university.edu",
      name: "Dr. Ada Lovelace",
      verificationToken: "verify_tok_987",
    });

    assert.equal(result.success, true);
    assert.equal(result.mode, "gmail");
    assert.equal(result.messageId, "18f123abc");
    assert.equal(tokenCall, 2);
    assert.equal(sendCall, 2);
    assert.deepEqual(authHeaders, ["Bearer ya29.stale-token", "Bearer ya29.fresh-token"]);
  });

  it("handles OAuth invalid_grant failures gracefully without throwing", async () => {
    process.env.EMAIL_SERVICE_MODE = "gmail";
    process.env.GMAIL_CLIENT_ID = "client-id-123";
    process.env.GMAIL_CLIENT_SECRET = "client-secret-xyz";
    process.env.GMAIL_REFRESH_TOKEN = "revoked-refresh-token";

    setFetchForTesting(async (url) => {
      assert.equal(url, "https://oauth2.googleapis.com/token");
      return {
        ok: false,
        status: 400,
        json: async () => ({
          error: "invalid_grant",
          error_description: "Token has been expired or revoked.",
        }),
      };
    });

    const result = await sendPasswordResetEmail({
      to: "researcher@university.edu",
      name: "Dr. Grace Hopper",
      resetToken: "reset_tok_456",
    });

    assert.equal(result.success, false);
    assert.equal(result.mode, "gmail");
    assert.match(result.error, /Token has been expired or revoked/);
  });

  it("auto-selects gmail mode when OAuth credentials exist and EMAIL_SERVICE_MODE is unset", async () => {
    delete process.env.EMAIL_SERVICE_MODE;
    process.env.GMAIL_CLIENT_ID = "client-id-123";
    process.env.GMAIL_CLIENT_SECRET = "client-secret-xyz";
    process.env.GMAIL_REFRESH_TOKEN = "refresh-token-abc";

    setGmailClientForTesting({
      sendMail: async () => ({ messageId: "auto-gmail-id" }),
    });

    const result = await sendEmail({
      to: "otp@university.edu",
      subject: "Your Verification Code",
      text: "Your OTP is 123456",
      html: "<p>Your OTP is <strong>123456</strong></p>",
    });

    assert.equal(result.success, true);
    assert.equal(result.mode, "gmail");
    assert.equal(result.messageId, "auto-gmail-id");
  });

  it("rejects legacy smtp mode in EMAIL_SERVICE_MODE", async () => {
    process.env.EMAIL_SERVICE_MODE = "smtp";

    await assert.rejects(
      () =>
        sendEmail({
          to: "user@example.com",
          subject: "Test",
          text: "Hello",
        }),
      /EMAIL_SERVICE_MODE must be gmail, console, or disabled/
    );
  });

  it("disables console mode when NODE_ENV=production", async () => {
    process.env.NODE_ENV = "production";
    process.env.EMAIL_SERVICE_MODE = "console";

    const result = await sendPasswordResetEmail({
      to: "user@example.com",
      resetToken: "abc123",
    });

    assert.equal(result.success, false);
    assert.equal(result.mode, "console");
    assert.match(result.error, /not permitted in production/);
  });
});
