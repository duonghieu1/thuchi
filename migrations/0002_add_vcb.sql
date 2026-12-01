ALTER TABLE expenses
  DROP CONSTRAINT expenses_provider_check,
  ADD CONSTRAINT expenses_provider_check CHECK (provider IN ('momo', 'mb', 'vcb'));
