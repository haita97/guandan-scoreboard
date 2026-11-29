ALTER TABLE players
ADD COLUMN avatar_id TEXT NOT NULL DEFAULT 'panda'
CHECK (avatar_id IN (
  'panda',
  'fox',
  'tiger',
  'rabbit',
  'dragon',
  'bear',
  'cat',
  'turtle',
  'sun',
  'orange',
  'rocket',
  'mahjong'
));
