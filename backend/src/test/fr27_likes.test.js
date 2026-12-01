import { describe, it, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";

import { authenticateToken } from "../middleware/authenticate.js";
import { optionalAuthenticate } from "../routes/post.routes.js";
import {
  likePost,
  unlikePost,
  getPostLikeStatus,
} from "../controllers/postLike.controller.js";
import {
  _setLikeDepsForTesting,
  _resetLikeDepsForTesting,
} from "../services/postLike.service.js";
import errorHandler from "../middleware/errorHandler.js";
import { getValidatedJwtSecret } from "../utils/jwt.js";
import { createSession, invalidateAllUserSessions } from "../services/session.service.js";

const PUBLIC_POST_ID = "11111111-1111-4111-8111-111111111101";
const PRIVATE_POST_ID = "11111111-1111-4111-8111-111111111102";
const MISSING_POST_ID = "11111111-1111-4111-8111-111111111999";

const USER_ALICE_ID = "22222222-2222-4222-8222-222222222201";
const USER_BOB_ID = "22222222-2222-4222-8222-222222222202";
const USER_OUTSIDER_ID = "22222222-2222-4222-8222-222222222203";

describe("FR-27: Post Likes & Unlikes Test Suite", () => {
  let server;
  let baseUrl;
  let aliceToken;
  let bobToken;
  let outsiderToken;

  // In-memory store simulating posts + UNIQUE (user_id, post_id) constraint
  let postsStore;
  let likesSet; // Set<"userId:postId">

  const resetStore = () => {
    postsStore = new Map([
      [
        PUBLIC_POST_ID,
        {
          id: PUBLIC_POST_ID,
          author_id: USER_ALICE_ID,
          visibility: "PUBLIC",
          author_account_type: "PUBLIC",
          like_count: 0,
        },
      ],
      [
        PRIVATE_POST_ID,
        {
          id: PRIVATE_POST_ID,
          author_id: USER_ALICE_ID,
          visibility: "PRIVATE",
          author_account_type: "PRIVATE",
          like_count: 0,
          allowedUsers: new Set([USER_ALICE_ID, USER_BOB_ID]),
        },
      ],
    ]);
    likesSet = new Set();
  };

  before(async () => {
    resetStore();

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.get("/api/posts/:postId/like", optionalAuthenticate, getPostLikeStatus);
    app.post("/api/posts/:postId/like", authenticateToken, likePost);
    app.delete("/api/posts/:postId/like", authenticateToken, unlikePost);
    app.use(errorHandler);

    const secret = getValidatedJwtSecret();
    aliceToken = jwt.sign(
      { _id: USER_ALICE_ID, id: USER_ALICE_ID, email: "alice@test.edu", role: "RESEARCHER" },
      secret,
      { expiresIn: "1h" }
    );
    bobToken = jwt.sign(
      { _id: USER_BOB_ID, id: USER_BOB_ID, email: "bob@test.edu", role: "STUDENT" },
      secret,
      { expiresIn: "1h" }
    );
    outsiderToken = jwt.sign(
      { _id: USER_OUTSIDER_ID, id: USER_OUTSIDER_ID, email: "outsider@test.edu", role: "STUDENT" },
      secret,
      { expiresIn: "1h" }
    );

    await createSession({ userId: USER_ALICE_ID, token: aliceToken });
    await createSession({ userId: USER_BOB_ID, token: bobToken });
    await createSession({ userId: USER_OUTSIDER_ID, token: outsiderToken });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  afterEach(() => {
    _resetLikeDepsForTesting();
    resetStore();
  });

  after(async () => {
    await invalidateAllUserSessions(USER_ALICE_ID);
    await invalidateAllUserSessions(USER_BOB_ID);
    await invalidateAllUserSessions(USER_OUTSIDER_ID);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  const wireMockDeps = () => {
    _setLikeDepsForTesting({
      getAccessiblePost: async (postId, viewerUser) => {
        const post = postsStore.get(postId);
        if (!post) {
          const err = new Error("Post not found.");
          err.statusCode = 404;
          throw err;
        }
        if (post.visibility === "PUBLIC" && post.author_account_type === "PUBLIC") {
          return post;
        }
        if (!viewerUser || !viewerUser.id) {
          const err = new Error("Authentication required.");
          err.statusCode = 401;
          throw err;
        }
        if (!post.allowedUsers.has(viewerUser.id)) {
          const err = new Error("Access denied. This is a private post.");
          err.statusCode = 403;
          throw err;
        }
        return post;
      },
      insertPostLike: async (postId, userId) => {
        const post = postsStore.get(postId);
        const key = `${userId}:${postId}`;
        const inserted = !likesSet.has(key);
        if (inserted) {
          likesSet.add(key);
          post.like_count += 1;
        }
        return {
          post_id: postId,
          like_count: post.like_count,
          liked: true,
          already_liked: !inserted,
        };
      },
      deletePostLike: async (postId, userId) => {
        const post = postsStore.get(postId);
        const key = `${userId}:${postId}`;
        const deleted = likesSet.delete(key);
        if (deleted) {
          post.like_count = Math.max(0, post.like_count - 1);
        }
        return {
          post_id: postId,
          like_count: post.like_count,
          liked: false,
          already_unliked: !deleted,
        };
      },
      findPostLikeStatus: async (postId, viewerUserId) => {
        const post = postsStore.get(postId);
        return {
          post_id: postId,
          like_count: post.like_count,
          liked: viewerUserId ? likesSet.has(`${viewerUserId}:${postId}`) : false,
        };
      },
    });
  };

  it("1. An authorized user can like an accessible post and 6. like count increases", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.liked, true);
    assert.equal(body.like_count, 1);
  });

  it("2. An authorized user can unlike a post and 7. like count decreases", async () => {
    wireMockDeps();
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });

    const res = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.liked, false);
    assert.equal(body.like_count, 0);
  });

  it("3. Repeated like requests do not create duplicate likes", async () => {
    wireMockDeps();
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    const res2 = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res2.status, 200);
    const body2 = await res2.json();
    assert.equal(body2.liked, true);
    assert.equal(body2.like_count, 1);
    assert.equal(body2.already_liked, true);
  });

  it("4. Repeated unlike requests do not produce negative counts", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.liked, false);
    assert.equal(body.like_count, 0);
  });

  it("5. Two different users can like the same post", async () => {
    wireMockDeps();
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    const resBob = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    const bodyBob = await resBob.json();
    assert.equal(bodyBob.like_count, 2);
    assert.equal(bodyBob.liked, true);
  });

  it("8. A user cannot remove another user's like", async () => {
    wireMockDeps();
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    const resBobUnlike = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    const body = await resBobUnlike.json();
    assert.equal(body.like_count, 1);
    assert.equal(body.already_unliked, true);
  });

  it("9. Unauthenticated users cannot like or unlike (401)", async () => {
    wireMockDeps();
    const resLike = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "POST",
    });
    assert.equal(resLike.status, 401);

    const resUnlike = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      method: "DELETE",
    });
    assert.equal(resUnlike.status, 401);
  });

  it("10. Users cannot like inaccessible private posts (403)", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${PRIVATE_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${outsiderToken}` },
    });
    assert.equal(res.status, 403);
  });

  it("11. Invalid post IDs return 400", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/not-a-uuid/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res.status, 400);
  });

  it("12. Missing posts return 404", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${MISSING_POST_ID}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.equal(res.status, 404);
  });

  it("13. Concurrent like requests from same user do not create duplicate relations", async () => {
    wireMockDeps();
    const requests = Array.from({ length: 5 }, () =>
      fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${aliceToken}` },
      })
    );
    const responses = await Promise.all(requests);
    for (const r of responses) {
      assert.equal(r.status, 200);
    }
    const statusRes = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/like`, {
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    const statusBody = await statusRes.json();
    assert.equal(statusBody.like_count, 1);
    assert.equal(statusBody.liked, true);
  });
});
