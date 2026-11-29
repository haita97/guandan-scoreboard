CREATE TABLE IF NOT EXISTS players (
  player_key TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 32),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY NOT NULL,
  played_at TEXT NOT NULL,
  team_a_levels INTEGER NOT NULL CHECK (team_a_levels BETWEEN 0 AND 13),
  team_b_levels INTEGER NOT NULL CHECK (team_b_levels BETWEEN 0 AND 13),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS match_players (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_key TEXT NOT NULL REFERENCES players(player_key),
  team TEXT NOT NULL CHECK (team IN ('A', 'B')),
  PRIMARY KEY (match_id, player_key)
);

CREATE INDEX IF NOT EXISTS matches_played_at_idx
  ON matches (played_at DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS match_players_player_idx
  ON match_players (player_key, match_id);

CREATE TABLE IF NOT EXISTS write_attempts (
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS write_attempts_ip_created_idx
  ON write_attempts (ip_hash, created_at);
