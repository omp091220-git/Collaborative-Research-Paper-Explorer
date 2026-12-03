import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import annotationRoutes from "./routes/annotation.routes.js";
import authRoutes from "./routes/auth.routes.js";
import paperRoutes from "./routes/paper.routes.js";
import paperAssetRoutes from "./routes/paperAsset.routes.js";
import adminMonitoringRoutes from "./routes/adminMonitoring.routes.js";
import tagRoutes from "./routes/tag.routes.js";
import paperTagAssignmentRoutes from "./routes/paperTagAssignment.routes.js";
import collaboratorRoutes from "./routes/collaborator.routes.js";
import discussionRoutes from "./routes/discussion.routes.js";
import invitationRoutes from "./routes/invitation.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import recommendationRoutes from "./routes/recommendation.routes.js";
import directMessageRoutes from "./routes/directMessage.routes.js";
import groupRoutes from "./routes/group.routes.js";
import researcherRoutes from "./routes/researcher.routes.js";
import accessRequestRoutes from "./routes/accessRequest.routes.js";
import postRoutes from "./routes/post.routes.js";
import userAccountRoutes from "./routes/userAccount.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import tagSuggestionRoutes from './routes/tagSuggestion.routes.js';


import summaryRoutes from './routes/summary.routes.js';
import researchExportRoutes from './routes/researchExport.routes.js';

const app = express();

if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Health-check endpoint
app.get(["/health", "/api/health"], (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Research Paper Explorer API is running!",
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/papers/:paperId/collaborators", collaboratorRoutes);
app.use("/api/papers/:paperId/discussions", discussionRoutes);
app.use("/api/papers/:paperId", paperAssetRoutes);
app.use("/api/papers/:paperId", summaryRoutes);
app.use("/api/papers/:paperId", researchExportRoutes);
app.use("/api/papers", paperRoutes);
app.use("/api/annotations", annotationRoutes);
app.use("/api/admin/monitoring", adminMonitoringRoutes);
app.use("/api/tags", tagRoutes);
app.use("/api/paper-tags", paperTagAssignmentRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/papers", tagSuggestionRoutes);
app.use("/api/direct-messages", directMessageRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/researchers", researcherRoutes);
app.use("/api/access-requests", accessRequestRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/users", userAccountRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found.",
  });
});

// Error handler must be registered last
app.use(errorHandler);

export default app;

