-- Run once in the D1 console on a database made before the daily run existed.
ALTER TABLE scores ADD COLUMN day TEXT;
CREATE INDEX IF NOT EXISTS scores_by_day ON scores (day, name_key, score DESC);
