ALTER TABLE expenses
  ALTER COLUMN amount DROP NOT NULL,
  ADD CONSTRAINT expenses_paid_amount_check CHECK (status <> 'paid' OR amount IS NOT NULL);
