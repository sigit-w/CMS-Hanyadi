-- Pengaturan umum: rekening bank untuk pendaftaran tryout.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.app_settings (
    key VARCHAR(64) PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by BIGINT REFERENCES public.contributors(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (key, value)
VALUES ('bank_account', '{"bank_name":"","account_name":"","account_number":""}'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.app_settings OWNER TO bank_soal_user;
