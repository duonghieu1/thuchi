CREATE TABLE account_security (
  owner TEXT PRIMARY KEY NOT NULL,
  question TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  answer_salt TEXT NOT NULL,
  answer_hash TEXT NOT NULL,
  pin_attempts INTEGER NOT NULL DEFAULT 0,
  pin_retry_at BIGINT NOT NULL DEFAULT 0,
  answer_attempts INTEGER NOT NULL DEFAULT 0,
  answer_retry_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE pin_sessions (
  owner TEXT NOT NULL REFERENCES account_security(owner) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (owner, token_hash)
);
