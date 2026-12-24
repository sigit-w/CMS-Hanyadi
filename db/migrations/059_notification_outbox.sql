-- Fase 6at (ADR-043): antrean pesan WhatsApp (outbox).
-- Sender generik dipicu manual; tanpa env provider berstatus dry_run.
-- Idempotent: aman dijalankan ulang.

CREATE TABLE IF NOT EXISTS public.notification_outbox (
    id BIGSERIAL PRIMARY KEY,
    channel VARCHAR(16) NOT NULL DEFAULT 'whatsapp',
    recipient_wa VARCHAR(32) NOT NULL,
    template_key VARCHAR(64) NOT NULL,
    message_text TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(16) NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'sent', 'failed', 'dry_run')),
    provider_response TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_outbox_status
    ON public.notification_outbox (status, created_at);
