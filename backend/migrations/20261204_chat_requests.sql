-- ==============================================================================
-- Chat / Connection Requests for 1-to-1 Direct Messaging
-- ==============================================================================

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
