CREATE TABLE account_security (
  owner text PRIMARY KEY NOT NULL,
  question text NOT NULL,
  pin_salt text NOT NULL,
  pin_hash text NOT NULL,
  answer_salt text NOT NULL,
  answer_hash text NOT NULL,
  pin_attempts integer NOT NULL DEFAULT 0,
  pin_retry_at integer NOT NULL DEFAULT 0,
  answer_attempts integer NOT NULL DEFAULT 0,
  answer_retry_at integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE pin_sessions (
  owner text NOT NULL REFERENCES account_security(owner) ON DELETE CASCADE,
  token_hash text NOT NULL,
  pin_salt text NOT NULL,
  expires_at integer NOT NULL,
  PRIMARY KEY (owner, token_hash)
);
