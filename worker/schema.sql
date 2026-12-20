CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,   -- lower-case name: one board entry per name
  score INTEGER NOT NULL,
  level INTEGER NOT NULL,
  kills INTEGER NOT NULL,
  ts INTEGER NOT NULL,      -- ms since 1970
  ip TEXT NOT NULL          -- salted hash, used only for rate limiting
);
CREATE INDEX IF NOT EXISTS scores_by_name ON scores (name_key, score DESC);
CREATE INDEX IF NOT EXISTS scores_by_ip ON scores (ip, ts);
