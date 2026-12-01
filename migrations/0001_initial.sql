CREATE TABLE categories (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  PRIMARY KEY (owner, id),
  UNIQUE (owner, name_key)
);

CREATE TABLE expenses (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount BETWEEN 1 AND 999999999999),
  category TEXT NOT NULL,
  note TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('momo', 'mb')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  PRIMARY KEY (owner, id)
);

CREATE INDEX expenses_by_owner_created ON expenses (owner, created_at DESC);
