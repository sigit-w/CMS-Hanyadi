ALTER TABLE public.bimbel_enrollments
    ADD COLUMN IF NOT EXISTS payment_type VARCHAR(16);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bimbel_enrollments_payment_type_check'
  ) THEN
    ALTER TABLE public.bimbel_enrollments
      ADD CONSTRAINT bimbel_enrollments_payment_type_check
      CHECK (payment_type IS NULL OR payment_type IN ('upfront', 'bulanan', 'tenor'));
  END IF;
END $$;
