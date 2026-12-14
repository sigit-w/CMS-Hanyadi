-- Bimbel dua mode: paket (tenor/upfront) dan bulanan per mapel.
-- Termasuk tarif mapel per jenjang, snapshot enrollment, dan diskon terpisah.
-- Idempotent: aman dijalankan ulang.

-- ---------- Mode billing global ----------
INSERT INTO public.app_settings (key, value)
VALUES ('bimbel_billing_model', '{"model":"paket"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------- Tarif mapel per jenjang ----------
CREATE TABLE IF NOT EXISTS public.mapel_biaya (
    id BIGSERIAL PRIMARY KEY,
    mapel_id BIGINT NOT NULL REFERENCES public.mapels(id) ON DELETE CASCADE,
    jenjang_id BIGINT NOT NULL REFERENCES public.jenjang(id) ON DELETE CASCADE,
    amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT mapel_biaya_unique UNIQUE (mapel_id, jenjang_id)
);
CREATE INDEX IF NOT EXISTS idx_mapel_biaya_jenjang ON public.mapel_biaya (jenjang_id);

DROP TRIGGER IF EXISTS trg_mapel_biaya_updated_at ON public.mapel_biaya;
CREATE TRIGGER trg_mapel_biaya_updated_at
BEFORE UPDATE ON public.mapel_biaya
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- ---------- Snapshot billing pada enrollment ----------
ALTER TABLE public.bimbel_enrollments
    ADD COLUMN IF NOT EXISTS billing_model VARCHAR(16),
    ADD COLUMN IF NOT EXISTS monthly_amount NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS discount_note VARCHAR(255);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bimbel_enrollments_billing_model_check') THEN
    ALTER TABLE public.bimbel_enrollments
      ADD CONSTRAINT bimbel_enrollments_billing_model_check
      CHECK (billing_model IS NULL OR billing_model IN ('paket','bulanan'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bimbel_enrollments_discount_check') THEN
    ALTER TABLE public.bimbel_enrollments
      ADD CONSTRAINT bimbel_enrollments_discount_check
      CHECK (discount_amount >= 0);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.bimbel_enrollment_items (
    id BIGSERIAL PRIMARY KEY,
    enrollment_id BIGINT NOT NULL REFERENCES public.bimbel_enrollments(id) ON DELETE CASCADE,
    mapel_id BIGINT NOT NULL REFERENCES public.mapels(id) ON DELETE RESTRICT,
    price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT bimbel_enrollment_items_unique UNIQUE (enrollment_id, mapel_id)
);
CREATE INDEX IF NOT EXISTS idx_bimbel_enrollment_items_enrollment
    ON public.bimbel_enrollment_items (enrollment_id);

-- ---------- Diskon pada invoice ----------
ALTER TABLE public.bimbel_invoices
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS discount_note VARCHAR(255),
    ADD COLUMN IF NOT EXISTS discount_updated_by BIGINT REFERENCES public.contributors(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS discount_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bimbel_invoices_discount_check') THEN
    ALTER TABLE public.bimbel_invoices
      ADD CONSTRAINT bimbel_invoices_discount_check
      CHECK (discount_amount >= 0 AND discount_amount <= amount);
  END IF;
END $$;

-- ---------- Backfill snapshot enrollment lama ----------
UPDATE public.bimbel_enrollments e
SET billing_model = CASE
      WHEN COALESCE(e.payment_type, CASE WHEN p.billing_mode = 'monthly' THEN 'bulanan' END) = 'bulanan'
        THEN 'bulanan' ELSE 'paket' END,
    monthly_amount = CASE
      WHEN COALESCE(e.payment_type, CASE WHEN p.billing_mode = 'monthly' THEN 'bulanan' END) = 'bulanan'
        THEN p.monthly_amount ELSE e.monthly_amount END
FROM public.program_belajar p
WHERE p.id = e.program_id
  AND e.billing_model IS NULL;

-- ---------- Permission ubah mode billing ----------
INSERT INTO public.permissions (code, description)
VALUES ('bimbel_billing_model.manage', 'Ubah metode tagihan Bimbel (paket/bulanan)')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.code = 'admin' AND p.code = 'bimbel_billing_model.manage'
ON CONFLICT DO NOTHING;
