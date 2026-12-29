import { Glob } from "bun";
import { describe, expect, test } from "bun:test";
import path from "node:path";
import packageJson from "../../package.json";

// Nothing compiles class names any more, so a misspelled class would only
// show up as a page that looks wrong. These tests catch it instead.

const src = path.resolve(import.meta.dir, "..");

async function readAll(pattern: string) {
  const files = await Array.fromAsync(new Glob(pattern).scan(src));
  const texts = await Promise.all(
    files
      .filter((file) => !file.includes(".test."))
      .map((file) => Bun.file(path.join(src, file)).text()),
  );
  return texts.join("\n");
}

const css = (await readAll("styles/*.css"))
  .replaceAll(/\/\*[\s\S]*?\*\//g, "")
  .replaceAll(/@import[^;]+;/g, "");
const defined = new Set(
  // A selector's dot, never a decimal's: `.5rem` has no letter after it.
  [...css.matchAll(/\.([a-z][\w-]*)/g)].map(([, name]) => name),
);

const components = await readAll("**/*.tsx");
/** Every string in a `className` or `triggerClass`, split into classes. */
const used = new Set(
  [
    ...components.matchAll(
      /(?:className|triggerClass)=(?:("[^"]*")|\{([^}]*)\})/g,
    ),
  ].flatMap(([, literal, expression]) =>
    [...(literal ?? expression).matchAll(/"([^"]*)"/g)].flatMap(([, text]) =>
      text.split(/\s+/).filter(Boolean),
    ),
  ),
);
used.add("dark"); // Set on `<html>` by src/lib/theme.ts.

describe("stylesheets", () => {
  test("define every class the components use", () => {
    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });

  test("have no class the components don't use", () => {
    expect([...defined].filter((name) => !used.has(name))).toEqual([]);
  });
});

test("Tailwind, shadcn, and their helpers stay out", () => {
  const names = Object.keys({
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  });
  expect(
    names.filter((name) => /tailwind|shadcn|^clsx$|radix/.test(name)),
  ).toEqual([]);
});
