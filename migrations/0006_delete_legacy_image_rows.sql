-- /i/* now serves only versioned keys (global/<sha256>-<version>.jpeg), which
-- never change content. Rows still naming a key from before versioning (an
-- overwritten global/<sha256>.jpeg, or a per-site <prefix>/<sha256>.jpeg|png
-- copied in by 0002) are for pages nobody has requested since their 30 days
-- ran out. Deleting them sends the next /use request for such a page down the
-- first-image path, which stores a versioned key. Their R2 objects are left
-- behind as orphans.
DELETE FROM global_images WHERE key NOT GLOB 'global/*-*.jpeg';
