/**
 * Vite plugin that turns `src/content` into the `virtual:mosaic-content`
 * module at build time. Markdown is parsed, highlighted and rendered here, in
 * Node, so neither the Worker nor the browser bundles marked or Shiki.
 *
 * Each collection is its own module (`virtual:mosaic-content/guideLinks`, …),
 * so a page that only needs guide links does not pull in every article's HTML.
 */

import { Marked, type Tokens } from "marked";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { codeToHtml } from "shiki";
import type { Plugin } from "vite";
import { z } from "zod";
import type {
  Guide,
  GuideLink,
  HelpArticle,
  HelpCategory,
  LegalDocument,
} from "./content-types";
import { readImageSize } from "./image-size";

const VIRTUAL_PREFIX = "virtual:mosaic-content/";

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const NEW_TAB = ' target="_blank" rel="noopener noreferrer"';

/** What `walkTokens` adds to tokens before they render. */
type CodeToken = Tokens.Code & { highlighted?: string };
type ImageToken = Tokens.Image & {
  inLink?: boolean;
  size?: { width: number; height: number } | null;
};

const publicDir = path.resolve("public");

/** The size of an image in `public/`, or `null` for any other image. */
async function publicImageSize(src: string) {
  if (!/^\/(?!\/)/.test(src)) return null;
  const file = path.join(publicDir, src);
  if (!file.startsWith(publicDir + path.sep)) return null;
  return readFile(file).then(readImageSize, () => null);
}

/**
 * Plain CommonMark: no GFM, so bare URLs stay text. Code with a language is
 * highlighted by Shiki. External links open in a new tab. Images load lazily,
 * link to themselves unless already in a link, and get their `width` and
 * `height` when they come from `public/`, so the page doesn't shift when they
 * load.
 */
const markdown = new Marked({
  async: true,
  gfm: false,
  async walkTokens(token) {
    if (token.type === "code" && token.lang) {
      (token as CodeToken).highlighted = await codeToHtml(token.text, {
        lang: token.lang,
        theme: "github-dark",
      });
    } else if (token.type === "link") {
      for (const child of token.tokens ?? []) {
        if (child.type === "image") (child as ImageToken).inLink = true;
      }
    } else if (token.type === "image") {
      (token as ImageToken).size = await publicImageSize(token.href);
    }
  },
  renderer: {
    code(token) {
      return (token as CodeToken).highlighted ?? false;
    },
    link(token) {
      if (!/^https?:/.test(token.href)) return false;
      const title = token.title ? ` title="${escapeHtml(token.title)}"` : "";
      const text = this.parser.parseInline(token.tokens);
      return `<a href="${escapeHtml(token.href)}"${title}${NEW_TAB}>${text}</a>`;
    },
    image(token) {
      const { href, text, title, inLink, size } = token as ImageToken;
      const src = escapeHtml(href);
      const img =
        `<img src="${src}" alt="${escapeHtml(text)}"` +
        (title ? ` title="${escapeHtml(title)}"` : "") +
        ' loading="lazy"' +
        (size ? ` width="${size.width}" height="${size.height}"` : "") +
        ">";
      return inLink ? img : `<a href="${src}"${NEW_TAB}>${img}</a>`;
    },
  },
});

/** Composes a Markdown document headed by the page title. */
export function toMarkdownDocument(title: string, content: string): string {
  const trimmed = content.trim();
  const heading = trimmed.match(/^# ([^\n]+?)\s*\n/);

  // Drop the source heading only when it repeats the page title.
  const body =
    heading && heading[1].trim().toLowerCase() === title.trim().toLowerCase()
      ? trimmed.slice(heading[0].length)
      : trimmed;

  return `# ${title}\n\n${body}\n`;
}

export async function renderMarkdown(source: string): Promise<string> {
  return markdown.parse(source);
}

/** A frontmatter value: a quoted string, number, boolean, or bare string. */
function frontmatterValue(raw: string): unknown {
  if (raw.startsWith('"')) return JSON.parse(raw);
  if (raw.startsWith("'")) return raw.slice(1, -1).replaceAll("''", "'");
  if (raw === "true" || raw === "false") return raw === "true";
  if (raw !== "" && !Number.isNaN(Number(raw))) return Number(raw);
  return raw;
}

/** Reads the one-line `key: value` frontmatter that content files use. */
export function parseFrontmatter(raw: string): {
  data: Record<string, unknown>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  const data: Record<string, unknown> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z]\w*):\s*(.*?)\s*$/);
    if (!field) throw new Error(`Unsupported frontmatter line: ${line}`);
    data[field[1]] = frontmatterValue(field[2]);
  }
  return { data, body: match[2] };
}

const isoDate = z.coerce.date().transform((date) => date.toISOString());

const helpSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(""),
  category: z.string().default("General"),
  publishedAt: isoDate,
});

const guideSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number(),
  svgLight: z.string().optional(),
  svgDark: z.string().optional(),
  /** The logo is a wordmark: it keeps the row height and grows wide. */
  wordmark: z.boolean().optional(),
});

const legalSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  updatedAt: isoDate,
  order: z.number(),
});

/** Parse every Markdown file in a directory, sorted by file name. */
async function loadCollection<T extends { title: string }>(
  directory: string,
  schema: z.ZodType<T>,
) {
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".md"))
    .sort();

  return Promise.all(
    names.map(async (name) => {
      const file = path.join(directory, name);
      const { data, body } = parseFrontmatter(await readFile(file, "utf8"));
      const result = schema.safeParse(data);
      if (!result.success) {
        throw new Error(
          `${file}: invalid frontmatter: ${result.error.message}`,
        );
      }

      const slug =
        typeof data.slug === "string" ? data.slug : name.slice(0, -3);
      return {
        entry: {
          slug,
          ...result.data,
          contentHtml: await renderMarkdown(body),
        },
        markdown: toMarkdownDocument(result.data.title, body),
      };
    }),
  );
}

function linkList(heading: string, links: Array<[string, string]>): string {
  const items = links.map(([title, href]) => `- [${title}](${href})`);
  return `## ${heading}\n\n${items.join("\n")}\n`;
}

export type Content = {
  helpArticles: HelpArticle[];
  helpCategories: HelpCategory[];
  guides: Guide[];
  guideLinks: GuideLink[];
  legalDocuments: LegalDocument[];
  /** Markdown mirror of each content page, keyed by pathname. */
  markdownPages: Record<string, string>;
};

export async function loadContent(
  contentDir: string,
  llmsTxtPath: string,
): Promise<Content> {
  const [help, guideFiles, legal, llmsTxt] = await Promise.all([
    loadCollection(path.join(contentDir, "help"), helpSchema),
    loadCollection(path.join(contentDir, "guides"), guideSchema),
    loadCollection(path.join(contentDir, "legal"), legalSchema),
    readFile(llmsTxtPath, "utf8"),
  ]);
  help.sort((a, b) => b.entry.publishedAt.localeCompare(a.entry.publishedAt));
  guideFiles.sort((a, b) => a.entry.order - b.entry.order);
  legal.sort((a, b) => a.entry.order - b.entry.order);

  const helpArticles = help.map(({ entry }) => entry);
  const guides = guideFiles.map(({ entry }) => entry);

  const helpCategories: HelpCategory[] = [];
  for (const { category, slug, title, description } of helpArticles) {
    let group = helpCategories.find((entry) => entry.category === category);
    if (!group) {
      group = { category, entries: [] };
      helpCategories.push(group);
    }
    group.entries.push({ slug, title, description });
  }

  const markdownPages: Record<string, string> = {
    // The homepage has no Markdown body, so agents get the llms.txt site map.
    "/": `${llmsTxt.trim()}\n`,
    "/help": [
      "# Help\n",
      ...helpCategories.map(({ category, entries }) =>
        linkList(
          category,
          entries.map(({ slug, title }) => [title, `/help/${slug}`]),
        ),
      ),
      linkList(
        "Guides",
        guides.map(({ slug, title }) => [title, `/help/guides/${slug}`]),
      ),
    ].join("\n"),
    "/legal": legal.map(({ markdown }) => markdown).join("\n---\n\n"),
  };
  for (const { entry, markdown } of help) {
    markdownPages[`/help/${entry.slug}`] = markdown;
  }
  for (const { entry, markdown } of guideFiles) {
    markdownPages[`/help/guides/${entry.slug}`] = markdown;
  }

  return {
    helpArticles,
    helpCategories,
    guides,
    guideLinks: guides.map(
      ({ slug, title, description, svgLight, svgDark, wordmark }) => ({
        slug,
        title,
        description,
        svgLight,
        svgDark,
        wordmark,
      }),
    ),
    legalDocuments: legal.map(({ entry }) => entry),
    markdownPages,
  };
}

export function mosaicContent(
  contentDir = path.resolve("src/content"),
  // Served as a static file too; the home page's Markdown mirror reuses it.
  llmsTxtPath = path.resolve("public/llms.txt"),
): Plugin {
  let content: Promise<Content> | undefined;

  return {
    name: "mosaic:content",
    resolveId(id) {
      if (!id.startsWith(VIRTUAL_PREFIX)) return;
      return { id: `\0${id}`, moduleSideEffects: false };
    },
    async load(id) {
      if (!id.startsWith(`\0${VIRTUAL_PREFIX}`)) return;
      const key = id.slice(VIRTUAL_PREFIX.length + 1) as keyof Content;
      content ??= loadContent(contentDir, llmsTxtPath);
      const value = (await content)[key];
      if (value === undefined) this.error(`Unknown content module: ${key}`);
      return `export default ${JSON.stringify(value)};`;
    },
    configureServer(server) {
      const reload = (file: string) => {
        if (!file.startsWith(contentDir) && file !== llmsTxtPath) return;
        content = undefined;
        for (const environment of Object.values(server.environments)) {
          const graph = environment.moduleGraph;
          for (const [id, module] of graph.idToModuleMap) {
            if (id.startsWith(`\0${VIRTUAL_PREFIX}`))
              graph.invalidateModule(module);
          }
        }
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add([contentDir, llmsTxtPath]);
      server.watcher.on("add", reload);
      server.watcher.on("change", reload);
      server.watcher.on("unlink", reload);
    },
  };
}
