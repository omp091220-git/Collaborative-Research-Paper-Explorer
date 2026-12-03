import pool from '../config/database.js';

let tableReadyPromise = null;

export async function ensureChatRequestsTable() {
  if (!tableReadyPromise) {
    tableReadyPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS chat_requests (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED')),
          message TEXT,
          conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          responded_at TIMESTAMPTZ,
          CONSTRAINT chk_chat_req_distinct_users CHECK (sender_id <> recipient_id)
        );
        CREATE INDEX IF NOT EXISTS idx_chat_requests_sender ON chat_requests (sender_id, status);
        CREATE INDEX IF NOT EXISTS idx_chat_requests_recipient ON chat_requests (recipient_id, status);
        CREATE INDEX IF NOT EXISTS idx_chat_requests_pair ON chat_requests (sender_id, recipient_id);
      `);
    })().catch((err) => {
      tableReadyPromise = null;
      throw err;
    });
  }
  return tableReadyPromise;
}

export async function findRequestBetweenUsers(userId1, userId2) {
  await ensureChatRequestsTable();
  const res = await pool.query(
    `SELECT *
     FROM chat_requests
     WHERE (sender_id = $1 AND recipient_id = $2)
        OR (sender_id = $2 AND recipient_id = $1)
     ORDER BY updated_at DESC, created_at DESC
     LIMIT 1`,
    [userId1, userId2]
  );
  return res.rows[0] || null;
}

export async function findChatRequestById(requestId) {
  await ensureChatRequestsTable();
  const res = await pool.query(
    `SELECT cr.*,
            s.full_name AS sender_name,
            s.email AS sender_email,
            s.role AS sender_role,
            s.affiliation AS sender_affiliation,
            r.full_name AS recipient_name,
            r.email AS recipient_email,
            r.role AS recipient_role,
            r.affiliation AS recipient_affiliation
     FROM chat_requests cr
     JOIN users s ON s.id = cr.sender_id
     JOIN users r ON r.id = cr.recipient_id
     WHERE cr.id = $1
     LIMIT 1`,
    [requestId]
  );
  return res.rows[0] || null;
}

export async function createOrReopenChatRequest({ senderId, recipientId, message = null }) {
  await ensureChatRequestsTable();
  const existing = await findRequestBetweenUsers(senderId, recipientId);
  if (existing && existing.status === 'DECLINED') {
    const updated = await pool.query(
      `UPDATE chat_requests
       SET sender_id = $1,
           recipient_id = $2,
           status = 'PENDING',
           message = $3,
           conversation_id = NULL,
           responded_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [senderId, recipientId, message, existing.id]
    );
    return updated.rows[0];
  }

  const res = await pool.query(
    `INSERT INTO chat_requests (sender_id, recipient_id, status, message)
     VALUES ($1, $2, 'PENDING', $3)
     RETURNING *`,
    [senderId, recipientId, message]
  );
  return res.rows[0];
}

export async function markChatRequestAccepted(requestId, conversationId) {
  await ensureChatRequestsTable();
  const res = await pool.query(
    `UPDATE chat_requests
     SET status = 'ACCEPTED',
         conversation_id = $2,
         responded_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [requestId, conversationId]
  );
  return res.rows[0] || null;
}

export async function markChatRequestDeclined(requestId) {
  await ensureChatRequestsTable();
  const res = await pool.query(
    `UPDATE chat_requests
     SET status = 'DECLINED',
         responded_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [requestId]
  );
  return res.rows[0] || null;
}

export async function listUserChatRequests(userId) {
  await ensureChatRequestsTable();
  const incomingRes = await pool.query(
    `SELECT cr.id, cr.sender_id, cr.recipient_id, cr.status, cr.message, cr.conversation_id,
            cr.created_at, cr.updated_at, cr.responded_at,
            u.full_name AS other_user_name,
            u.email AS other_user_email,
            u.role AS other_user_role,
            u.affiliation AS other_user_affiliation
     FROM chat_requests cr
     JOIN users u ON u.id = cr.sender_id
     WHERE cr.recipient_id = $1 AND cr.status = 'PENDING'
     ORDER BY cr.created_at DESC`,
    [userId]
  );

  const outgoingRes = await pool.query(
    `SELECT cr.id, cr.sender_id, cr.recipient_id, cr.status, cr.message, cr.conversation_id,
            cr.created_at, cr.updated_at, cr.responded_at,
            u.full_name AS other_user_name,
            u.email AS other_user_email,
            u.role AS other_user_role,
            u.affiliation AS other_user_affiliation
     FROM chat_requests cr
     JOIN users u ON u.id = cr.recipient_id
     WHERE cr.sender_id = $1 AND cr.status = 'PENDING'
     ORDER BY cr.created_at DESC`,
    [userId]
  );

  return {
    incoming: incomingRes.rows,
    outgoing: outgoingRes.rows,
  };
}
