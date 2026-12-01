import { describe, it, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import { authenticateToken } from "../middleware/authenticate.js";
import { optionalAuthenticate } from "../routes/post.routes.js";
import {
  listPostComments,
  createPostComment,
  removePostComment,
} from "../controllers/postComment.controller.js";
import {
  _setCommentDepsForTesting,
  _resetCommentDepsForTesting,
} from "../services/postComment.service.js";
import errorHandler from "../middleware/errorHandler.js";
import { getValidatedJwtSecret } from "../utils/jwt.js";
import { createSession, invalidateAllUserSessions } from "../services/session.service.js";

const PUBLIC_POST_ID = "11111111-1111-4111-8111-111111111101";
const OTHER_PUBLIC_POST_ID = "11111111-1111-4111-8111-111111111103";
const PRIVATE_POST_ID = "11111111-1111-4111-8111-111111111102";
const MISSING_POST_ID = "11111111-1111-4111-8111-111111111999";

const USER_ALICE_ID = "22222222-2222-4222-8222-222222222201";
const USER_BOB_ID = "22222222-2222-4222-8222-222222222202";
const USER_OUTSIDER_ID = "22222222-2222-4222-8222-222222222203";

describe("FR-28: Social Post Comments Test Suite", () => {
  let server;
  let baseUrl;
  let aliceToken;
  let bobToken;
  let outsiderToken;

  let postsStore;
  let commentsStore;

  const resetStore = () => {
    postsStore = new Map([
      [
        PUBLIC_POST_ID,
        {
          id: PUBLIC_POST_ID,
          author_id: USER_ALICE_ID,
          visibility: "PUBLIC",
          author_account_type: "PUBLIC",
          comment_count: 0,
        },
      ],
      [
        OTHER_PUBLIC_POST_ID,
        {
          id: OTHER_PUBLIC_POST_ID,
          author_id: USER_BOB_ID,
          visibility: "PUBLIC",
          author_account_type: "PUBLIC",
          comment_count: 0,
        },
      ],
      [
        PRIVATE_POST_ID,
        {
          id: PRIVATE_POST_ID,
          author_id: USER_ALICE_ID,
          visibility: "PRIVATE",
          author_account_type: "PRIVATE",
          comment_count: 0,
          allowedUsers: new Set([USER_ALICE_ID, USER_BOB_ID]),
        },
      ],
    ]);
    commentsStore = [];
  };

  before(async () => {
    resetStore();

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.get("/api/posts/:postId/comments", optionalAuthenticate, listPostComments);
    app.post("/api/posts/:postId/comments", authenticateToken, createPostComment);
    app.delete(
      "/api/posts/:postId/comments/:commentId",
      authenticateToken,
      removePostComment
    );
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
    _resetCommentDepsForTesting();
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
    _setCommentDepsForTesting({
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
      findCommentsByPostId: async (postId, { limit, offset }) => {
        const filtered = commentsStore.filter((c) => c.post_id === postId);
        return {
          comments: filtered.slice(offset, offset + limit),
          total: filtered.length,
        };
      },
      insertPostComment: async (postId, userId, content) => {
        const post = postsStore.get(postId);
        const comment = {
          id: randomUUID(),
          post_id: postId,
          user_id: userId,
          content,
          author_name: userId === USER_ALICE_ID ? "Alice" : "Bob",
          author_role: userId === USER_ALICE_ID ? "RESEARCHER" : "STUDENT",
          created_at: new Date().toISOString(),
        };
        commentsStore.push(comment);
        post.comment_count += 1;
        return { comment, comment_count: post.comment_count };
      },
      findCommentById: async (commentId, postId) => {
        return (
          commentsStore.find((c) => c.id === commentId && c.post_id === postId) ||
          null
        );
      },
      deletePostComment: async (postId, commentId) => {
        const idx = commentsStore.findIndex(
          (c) => c.id === commentId && c.post_id === postId
        );
        const post = postsStore.get(postId);
        if (idx !== -1) {
          commentsStore.splice(idx, 1);
          post.comment_count = Math.max(0, post.comment_count - 1);
        }
        return { deleted: idx !== -1, comment_count: post.comment_count };
      },
    });
  };

  it("1 & 2. Authorized user can create and retrieve comments on an accessible post", async () => {
    wireMockDeps();
    const createRes = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ content: "Great methodology section!" }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.comment.content, "Great methodology section!");
    assert.equal(created.comment_count, 1);

    const listRes = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`);
    assert.equal(listRes.status, 200);
    const listed = await listRes.json();
    assert.equal(listed.total, 1);
    assert.equal(listed.comments[0].content, "Great methodology section!");
  });

  it("3. Rejects empty or whitespace-only comments with 400", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ content: "   " }),
    });
    assert.equal(res.status, 400);
  });

  it("4. Rejects invalid post ID with 400", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/not-a-uuid/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ content: "Hello" }),
    });
    assert.equal(res.status, 400);
  });

  it("5. Returns 404 for nonexistent post", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${MISSING_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ content: "Hello" }),
    });
    assert.equal(res.status, 404);
  });

  it("6. Rejects unauthenticated comment creation with 401", async () => {
    wireMockDeps();
    const res = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: "Anonymous" }),
    });
    assert.equal(res.status, 401);
  });

  it("7 & 8. Prevents unauthorized user from viewing or commenting on private post (403)", async () => {
    wireMockDeps();
    const viewRes = await fetch(`${baseUrl}/api/posts/${PRIVATE_POST_ID}/comments`, {
      headers: { Authorization: `Bearer ${outsiderToken}` },
    });
    assert.equal(viewRes.status, 403);

    const postRes = await fetch(`${baseUrl}/api/posts/${PRIVATE_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${outsiderToken}`,
      },
      body: JSON.stringify({ content: "Sneaking in" }),
    });
    assert.equal(postRes.status, 403);
  });

  it("9 & 10. Multiple comments on same post stay isolated from other posts", async () => {
    wireMockDeps();
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({ content: "First comment" }),
    });
    await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bobToken}`,
      },
      body: JSON.stringify({ content: "Second comment" }),
    });

    const resPost1 = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`);
    const body1 = await resPost1.json();
    assert.equal(body1.total, 2);

    const resPost2 = await fetch(`${baseUrl}/api/posts/${OTHER_PUBLIC_POST_ID}/comments`);
    const body2 = await resPost2.json();
    assert.equal(body2.total, 0);
  });

  it("11. Prevents unauthorized comment deletion (403) while allowing comment author", async () => {
    wireMockDeps();
    const createRes = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bobToken}`,
      },
      body: JSON.stringify({ content: "Bob's comment" }),
    });
    const { comment } = await createRes.json();

    const outsiderDel = await fetch(
      `${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments/${comment.id}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${outsiderToken}` },
      }
    );
    assert.equal(outsiderDel.status, 403);

    const bobDel = await fetch(
      `${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments/${comment.id}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${bobToken}` },
      }
    );
    assert.equal(bobDel.status, 200);
    const delBody = await bobDel.json();
    assert.equal(delBody.comment_count, 0);
  });

  it("12. Concurrent comment submissions do not corrupt count or records", async () => {
    wireMockDeps();
    const requests = Array.from({ length: 5 }, (_, idx) =>
      fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aliceToken}`,
        },
        body: JSON.stringify({ content: `Concurrent comment #${idx + 1}` }),
      })
    );
    const responses = await Promise.all(requests);
    for (const r of responses) {
      assert.equal(r.status, 201);
    }

    const listRes = await fetch(`${baseUrl}/api/posts/${PUBLIC_POST_ID}/comments`);
    const listBody = await listRes.json();
    assert.equal(listBody.total, 5);
    assert.equal(listBody.comments.length, 5);
  });
});
