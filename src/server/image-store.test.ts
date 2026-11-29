import type { D1Queryable } from "@/server/db";
import { createTestD1 } from "@/testing/d1";
import type { Database } from "bun:sqlite";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  test,
} from "bun:test";
import {
  expirePageImage,
  expireSiteImages,
  findCurrentImageKey,
  latestSiteImages,
  newImageKey,
  parseImageKey,
} from "./image-store";

let sqlite: Database;
let db: D1Queryable;

afterEach(() => setSystemTime());

beforeEach(async () => {
  ({ db, sqlite } = await createTestD1());
});

function addSite(userId: string, hostname: string): number {
  const site = sqlite
    .query<{ id: number }, [string, string]>(
      "INSERT INTO sites (user_id, url_base) VALUES (?, ?) RETURNING id",
    )
    .get(userId, hostname);
  if (!site) throw new Error(`Failed to add ${hostname}`);
  return site.id;
}

function addImage(hostname: string, path: string, expiresAt = 0) {
  sqlite.run(
    `INSERT INTO global_images
       (page_url, hostname, key, size_in_bytes, generated_at, expires_at)
     VALUES (?, ?, ?, 3, 0, ?)`,
    [
      `https://${hostname}${path}`,
      hostname,
      `global/${hostname}${path}`,
      expiresAt,
    ],
  );
}

function imageHostnames(): string[] {
  return sqlite
    .query<{ hostname: string }, []>(
      "SELECT hostname FROM global_images ORDER BY page_url",
    )
    .all()
    .map(({ hostname }) => hostname);
}

function expiresAt(pageUrl: string): number | undefined {
  return sqlite
    .query<{ expires_at: number }, [string]>(
      "SELECT expires_at FROM global_images WHERE page_url = ?",
    )
    .get(pageUrl)?.expires_at;
}

describe("expirePageImage", () => {
  const addFreshImage = (hostname: string, path: string) =>
    addImage(hostname, path, 9999999999999);
  const page = (pageUrl: string, hostname: string) => ({ pageUrl, hostname });

  test("expires one page on the user's website and nothing else", async () => {
    addSite("user_a", "example.com");
    addFreshImage("example.com", "/");
    addFreshImage("example.com", "/pricing");

    expect(
      await expirePageImage(
        db,
        page("https://example.com/pricing", "example.com"),
        "user_a",
      ),
    ).toBe(true);
    expect(expiresAt("https://example.com/pricing")).toBe(0);
    expect(expiresAt("https://example.com/")).toBe(9999999999999);
  });

  test("refuses a page whose hostname doesn't match", async () => {
    addSite("user_a", "example.com");
    addFreshImage("other.com", "/");

    expect(
      await expirePageImage(
        db,
        page("https://other.com/", "example.com"),
        "user_a",
      ),
    ).toBe(false);
    expect(expiresAt("https://other.com/")).toBe(9999999999999);
  });

  test("reports a page without an image", async () => {
    addSite("user_a", "example.com");
    expect(
      await expirePageImage(
        db,
        page("https://example.com/", "example.com"),
        "user_a",
      ),
    ).toBe(false);
  });
});

describe("expireSiteImages", () => {
  const fresh = 9999999999999;

  test("expires every image of the user's website and nothing else", async () => {
    const siteId = addSite("user_a", "example.com");
    addSite("user_a", "other.com");
    addImage("example.com", "/", fresh);
    addImage("example.com", "/pricing", fresh);
    addImage("other.com", "/", fresh);

    const expired = await expireSiteImages(db, siteId, "user_a");

    expect(expired?.sort()).toEqual([
      "https://example.com/",
      "https://example.com/pricing",
    ]);
    expect(expiresAt("https://example.com/")).toBe(0);
    expect(expiresAt("https://example.com/pricing")).toBe(0);
    expect(expiresAt("https://other.com/")).toBe(fresh);
    expect(imageHostnames()).toEqual([
      "example.com",
      "example.com",
      "other.com",
    ]);
  });

  test("refuses another user's website", async () => {
    const siteId = addSite("user_a", "example.com");
    addImage("example.com", "/", fresh);

    expect(await expireSiteImages(db, siteId, "user_b")).toBeNull();
    expect(expiresAt("https://example.com/")).toBe(fresh);
  });

  test("returns no pages for a website without images", async () => {
    const siteId = addSite("user_a", "example.com");
    expect(await expireSiteImages(db, siteId, "user_a")).toEqual([]);
  });
});

describe("latestSiteImages", () => {
  test("lists the user's newest images without query-string pages", async () => {
    addSite("user_a", "example.com");
    addSite("user_b", "other.com");
    addImage("example.com", "/");
    addImage("example.com", "/docs");
    addImage("example.com", "/reset?token=secret");
    addImage("example.com", "/p%3Fq");
    addImage("other.com", "/");
    // Newest last: the reset page is the newest image overall.
    sqlite.run(
      `UPDATE global_images SET generated_at = CASE page_url
         WHEN 'https://example.com/docs' THEN 1
         WHEN 'https://example.com/p%3Fq' THEN 2
         WHEN 'https://example.com/' THEN 3
         ELSE 4 END`,
    );

    const { results } = await latestSiteImages(db, "user_a").all<{
      page_url: string;
      url_base: string;
    }>();
    expect(results).toEqual([
      expect.objectContaining({
        page_url: "https://example.com/",
        url_base: "example.com",
      }),
      expect.objectContaining({ page_url: "https://example.com/p%3Fq" }),
      expect.objectContaining({ page_url: "https://example.com/docs" }),
    ]);
  });
});

const hash = "a".repeat(64);

describe("image keys", () => {
  test("a new key names its page's hash and differs from the last one", async () => {
    const key = await newImageKey("https://example.com");
    const pageHash = parseImageKey(key);
    expect(pageHash).toMatch(/^[0-9a-f]{64}$/);
    setSystemTime(Date.now() + 1);
    const next = await newImageKey("https://example.com");
    expect(next).not.toBe(key);
    expect(parseImageKey(next)).toBe(pageHash);
    expect(
      parseImageKey(await newImageKey("https://example.com/other")),
    ).not.toBe(pageHash);
  });

  test("rejects keys Mosaic does not create", () => {
    for (const key of [
      "global/test.jpeg",
      `global/${hash}.jpeg`,
      `msk7vkfb-u4ks6195/${hash}.jpeg`,
      `j57cqpbz24vagv88w6kq1c62zd7xvxzx/${hash}.png`,
      `global/${hash}-.jpeg`,
      `global/${hash}-ABC.jpeg`,
      `global/${hash}-abc.jpeg/extra`,
      `${hash}-abc.jpeg`,
      `../global/${hash}-abc.jpeg`,
    ]) {
      expect(parseImageKey(key)).toBeNull();
    }
  });

  test("finds a page's current key and never a neighbor's", async () => {
    const store = (pageHash: string, version: string) =>
      sqlite.run(
        `INSERT INTO global_images
           (page_url, hostname, key, size_in_bytes, generated_at, expires_at)
         VALUES (?, 'example.com', ?, 3, 0, 0)`,
        [
          `https://example.com/${pageHash}`,
          `global/${pageHash}-${version}.jpeg`,
        ],
      );
    for (const neighbor of [
      "b".repeat(64),
      `${"a".repeat(63)}b`,
      `${"a".repeat(63)}0`,
    ]) {
      store(neighbor, "1");
    }
    expect(await findCurrentImageKey(db, hash)).toBeNull();
    store(hash, "zzzzzzzzzzz");
    expect(await findCurrentImageKey(db, hash)).toBe(
      `global/${hash}-zzzzzzzzzzz.jpeg`,
    );
  });
});
