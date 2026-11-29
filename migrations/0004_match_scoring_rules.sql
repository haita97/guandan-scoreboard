ALTER TABLE matches
ADD COLUMN is_shutout INTEGER NOT NULL DEFAULT 0
CHECK (is_shutout IN (0, 1));

ALTER TABLE matches
ADD COLUMN is_comeback INTEGER NOT NULL DEFAULT 0
CHECK (is_comeback IN (0, 1));
