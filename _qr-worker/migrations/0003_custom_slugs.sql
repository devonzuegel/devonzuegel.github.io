ALTER TABLE codes ADD COLUMN slug TEXT;

CREATE UNIQUE INDEX codes_slug_unique ON codes(slug) WHERE slug IS NOT NULL;

CREATE TRIGGER codes_slug_on_insert
BEFORE INSERT ON codes
WHEN EXISTS (SELECT 1 FROM codes WHERE id = NEW.slug OR slug = NEW.id)
BEGIN
  SELECT RAISE(ABORT, 'tracking_slug_conflict');
END;

CREATE TRIGGER codes_slug_on_update
BEFORE UPDATE OF slug ON codes
WHEN (OLD.slug IS NOT NULL AND NEW.slug IS NOT OLD.slug)
  OR EXISTS (SELECT 1 FROM codes WHERE id = NEW.slug)
BEGIN
  SELECT RAISE(ABORT, 'tracking_slug_conflict');
END;
