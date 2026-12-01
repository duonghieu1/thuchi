ALTER TABLE expenses
  DROP CONSTRAINT expenses_provider_check,
  ADD CONSTRAINT expenses_provider_check CHECK (provider IN (
    'momo', 'mb', 'vcb', 'bidv', 'icb', 'tcb', 'acb', 'vpb', 'vba', 'tpb', 'ocb', 'vib-2', 'shb', 'hdb', 'lpb'
  ));

CREATE TABLE payment_settings (
  owner TEXT PRIMARY KEY NOT NULL,
  visible_providers TEXT NOT NULL
);
