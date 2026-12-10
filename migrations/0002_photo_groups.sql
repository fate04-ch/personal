-- Non-destructive migration to support multi-photo groups per album entry.
-- Existing rows automatically fall back to [src] in application logic when images is '[]'.
ALTER TABLE photos ADD COLUMN images TEXT NOT NULL DEFAULT '[]';
