import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import {
  generateSsoAuthorizationUrl,
  verifyGoogleIdToken,
  getSsoConfig,
  setCachedJwksForTesting,
  resetCachedJwksForTesting,
} from "../services/sso.service.js";
import { getValidatedJwtSecret } from "../utils/jwt.js";

describe("Google OAuth 2.0 / Continue with Google Authentication Test Suite", () => {
  const originalEnv = { ...process.env };
  const originalSsoConfig = { ...env.sso };
  const originalAllowedDomains = [...env.allowedEmailDomains];

  let testKeyPair;
  const testKid = "google-test-key-id-999";

  before(() => {
    process.env.JWT_SECRET =
      "test-jwt-secret-for-google-oauth-32-chars-long-12345";
    process.env.NODE_ENV = "test";
    process.env.GOOGLE_CLIENT_ID = "mock-google-client-id-12345.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "mock-google-client-secret-abcde";

    env.sso.enabled = true;
    env.sso.clientId = process.env.GOOGLE_CLIENT_ID;
    env.sso.clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    env.allowedEmailDomains = []; // Allow all Google accounts by default

    // Generate RSA key pair for simulating Google OIDC JWT signatures
    testKeyPair = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });

    const jwk = testKeyPair.publicKey.export({ format: "jwk" });
    jwk.kid = testKid;
    setCachedJwksForTesting({
      keys: [jwk],
    });
  });

  after(() => {
    process.env = { ...originalEnv };
    env.sso = { ...originalSsoConfig };
    env.allowedEmailDomains = [...originalAllowedDomains];
    resetCachedJwksForTesting();
  });

  const createMockGoogleToken = ({
    iss = "https://accounts.google.com",
    aud = env.sso.clientId,
    sub = "google-user-sub-1029384756",
    email = "researcher.scholar@gmail.com",
    email_verified = true,
    name = "Dr. Google Scholar",
    picture = "https://lh3.googleusercontent.com/a/mock-avatar-photo-url",
    nonce = "test-session-nonce-xyz",
    exp = Math.floor(Date.now() / 1000) + 3600,
    kid = testKid,
  } = {}) => {
    const header = {
      alg: "RS256",
      typ: "JWT",
      kid,
    };

    const payload = {
      iss,
      aud,
      sub,
      email,
      email_verified,
      name,
      picture,
      nonce,
      exp,
      iat: Math.floor(Date.now() / 1000),
    };

    const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
      "base64url"
    );
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      "base64url"
    );
    const signInput = `${encodedHeader}.${encodedPayload}`;

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(signInput);
    const signature = signer.sign(testKeyPair.privateKey, "base64url");

    return `${signInput}.${signature}`;
  };

  describe("1. Google OAuth Configuration & Discovery", () => {
    it("should report Google provider configuration and Continue with Google button text", () => {
      const config = getSsoConfig();
      assert.equal(config.enabled, true);
      assert.equal(config.provider, "google");
      assert.equal(config.buttonText, "Continue with Google");
      assert.equal(config.loginUrl, "/api/auth/google");
    });
  });

  describe("2. Google OAuth Initiation & PKCE Security", () => {
    it("should generate a valid Google authorization URL with PKCE and select_account prompt", () => {
      const { authUrl, state, nonce, codeVerifier } =
        generateSsoAuthorizationUrl();

      assert.ok(authUrl.startsWith("https://accounts.google.com/o/oauth2/v2/auth"));
      assert.ok(authUrl.includes("client_id=" + encodeURIComponent(env.sso.clientId)));
      assert.ok(authUrl.includes("prompt=select_account"));
      assert.ok(authUrl.includes("code_challenge_method=S256"));
      assert.ok(authUrl.includes("scope=openid+email+profile") || authUrl.includes("scope=openid%20email%20profile"));

      assert.ok(state && state.length >= 32);
      assert.ok(nonce && nonce.length >= 32);
      assert.ok(codeVerifier && codeVerifier.length >= 32);

      // Verify SHA256 code challenge derivation
      const expectedChallenge = crypto
        .createHash("sha256")
        .update(codeVerifier)
        .digest("base64url");
      assert.ok(authUrl.includes(`code_challenge=${expectedChallenge}`));
    });

    it("should support custom redirect URI for Google OAuth callback", () => {
      const customCallback = "http://localhost:5000/api/auth/google/callback";
      const { authUrl } = generateSsoAuthorizationUrl(customCallback);
      assert.ok(authUrl.includes(encodeURIComponent(customCallback)));
    });
  });

  describe("3. Google Token Verification & Profile Data Retrieval", () => {
    it("should successfully verify a valid Google ID token and extract sub, email, name, and picture", async () => {
      const expectedSub = "google-user-sub-1029384756";
      const expectedEmail = "researcher.scholar@gmail.com";
      const expectedName = "Dr. Google Scholar";
      const expectedPicture = "https://lh3.googleusercontent.com/a/mock-avatar-photo-url";
      const expectedNonce = "test-nonce-12345";

      const token = createMockGoogleToken({
        sub: expectedSub,
        email: expectedEmail,
        name: expectedName,
        picture: expectedPicture,
        nonce: expectedNonce,
      });

      const payload = await verifyGoogleIdToken(token, expectedNonce);

      assert.equal(payload.sub, expectedSub);
      assert.equal(payload.email, expectedEmail);
      assert.equal(payload.name, expectedName);
      assert.equal(payload.picture, expectedPicture);
      assert.equal(payload.email_verified, true);
    });

    it("should reject token if Google ID token audience does not match configured CLIENT_ID", async () => {
      const token = createMockGoogleToken({
        aud: "wrong-client-id.apps.googleusercontent.com",
      });

      await assert.rejects(
        () => verifyGoogleIdToken(token),
        /ID token audience mismatch/
      );
    });

    it("should reject token if nonce does not match session nonce", async () => {
      const token = createMockGoogleToken({
        nonce: "original-session-nonce",
      });

      await assert.rejects(
        () => verifyGoogleIdToken(token, "tampered-different-nonce"),
        /ID token nonce mismatch/
      );
    });

    it("should reject token if expired", async () => {
      const token = createMockGoogleToken({
        exp: Math.floor(Date.now() / 1000) - 60, // expired 1 min ago
      });

      await assert.rejects(
        () => verifyGoogleIdToken(token),
        /ID token has expired/
      );
    });
  });

  describe("4. Session Token Generation & User Data Structure", () => {
    it("should sign a JWT session token containing user ID, email, role, and profile picture", () => {
      const mockUser = {
        id: "738d2bb2-e924-4f01-9c60-c3d5231bf3f2",
        email: "google.user@gmail.com",
        role: "STUDENT",
        full_name: "Google Student",
        avatar_url: "https://lh3.googleusercontent.com/a/avatar.png",
      };

      const token = jwt.sign(
        {
          _id: mockUser.id,
          id: mockUser.id,
          email: mockUser.email,
          role: mockUser.role,
          full_name: mockUser.full_name,
          avatar_url: mockUser.avatar_url,
          picture: mockUser.avatar_url,
        },
        getValidatedJwtSecret(),
        { expiresIn: "8h" }
      );

      const decoded = jwt.verify(token, getValidatedJwtSecret());
      assert.equal(decoded.id, mockUser.id);
      assert.equal(decoded.email, mockUser.email);
      assert.equal(decoded.role, "STUDENT");
      assert.equal(decoded.full_name, "Google Student");
      assert.equal(decoded.picture, mockUser.avatar_url);
    });
  });
});
