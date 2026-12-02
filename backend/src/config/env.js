import dotenv from "dotenv";

dotenv.config();

const requiredVariables = ["JWT_SECRET", "DATABASE_URL"];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(
      `Missing required environment variable: ${variable}`
    );
  }
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters.");
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  backendUrl: (process.env.BACKEND_URL || "http://localhost:5000").replace(/\/+$/, ""),
  frontendUrl: (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, ""),

  allowedEmailDomains: (
    process.env.ALLOWED_EMAIL_DOMAINS || ""
  )
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean),

  // Google OAuth 2.0 / Institutional OIDC SSO settings
  sso: {
    enabled: Boolean(
      (process.env.GOOGLE_CLIENT_ID || process.env.OIDC_CLIENT_ID) &&
      (process.env.GOOGLE_CLIENT_SECRET || process.env.OIDC_CLIENT_SECRET)
    ),
    issuer:
      process.env.GOOGLE_ISSUER ||
      process.env.OIDC_ISSUER ||
      "https://accounts.google.com",
    clientId: process.env.GOOGLE_CLIENT_ID || process.env.OIDC_CLIENT_ID || "",
    clientSecret:
      process.env.GOOGLE_CLIENT_SECRET || process.env.OIDC_CLIENT_SECRET || "",
    redirectUri:
      process.env.GOOGLE_CALLBACK_URL ||
      process.env.OIDC_REDIRECT_URI ||
      `${(process.env.BACKEND_URL || "http://localhost:5000").replace(/\/+$/, "")}/api/auth/google/callback`,
    scopes:
      process.env.GOOGLE_SCOPES ||
      process.env.OIDC_SCOPES ||
      "openid email profile",
  },

  // FR-01, FR-03: Email delivery via Gmail API (OAuth 2.0)
  email: {
    mode: (process.env.EMAIL_SERVICE_MODE || "").trim().toLowerCase(),
    gmailClientId: process.env.GMAIL_CLIENT_ID || "",
    gmailClientSecret: process.env.GMAIL_CLIENT_SECRET || "",
    gmailRefreshToken: process.env.GMAIL_REFRESH_TOKEN || "",
    senderEmail: process.env.GMAIL_SENDER_EMAIL || "",
    from: process.env.GMAIL_FROM || "",
  },

  // FR-04: Session expiration & idle inactivity tracking
  session: {
    inactivityTimeoutMs:
      Number(process.env.SESSION_INACTIVITY_TIMEOUT_MS) || 30 * 60 * 1000, // 30 minutes of inactivity
    maxAgeMs:
      Number(process.env.SESSION_MAX_AGE_MS) || 8 * 60 * 60 * 1000, // 8 hours absolute max
  },
};
