#!/usr/bin/env node
// termguard: flags terminology drift across product strings and docs.
// If "Workspace" is approved as "Espacio de trabajo" in Spanish, every translated
// string and doc that carries the English term should use that exact translation.
//
// Run: node --experimental-strip-types termguard.ts <projectDir> [--json]
// Layout expected in <projectDir>:
//   glossary.json                 { "Workspace": { "es": "Espacio de trabajo", ... } }
//   locales/en.json, locales/<lang>/*.json   (nested key/value UI strings)
//   docs/en/*.md, docs/<lang>/*.md            (same file names per language)
// Exit code 1 when drift is found, so it can gate a PR in CI.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, basename } from "node:path";

type Glossary = Record<string, Record<string, string>>;
type Finding = {
  surface: "ui" | "docs";
  lang: string;
  file: string;
  where: string;
  term: string;
  expected: string;
  found: string;
};

const flatten = (obj: unknown, prefix = "", out: Record<string, string> = {}) => {
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else if (typeof obj === "string") {
    out[prefix] = obj;
  }
  return out;
};

const has = (text: string, needle: string) =>
  text.toLocaleLowerCase().includes(needle.toLocaleLowerCase());

const countOf = (text: string, needle: string) =>
  text.toLocaleLowerCase().split(needle.toLocaleLowerCase()).length - 1;

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

function checkUi(root: string, glossary: Glossary): Finding[] {
  const findings: Finding[] = [];
  const enPath = join(root, "locales", "en.json");
  if (!existsSync(enPath)) return findings;
  const en = flatten(readJson(enPath));

  for (const lang of readdirSync(join(root, "locales"))) {
    const dir = join(root, "locales", lang);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const target = flatten(readJson(join(dir, file)));
      for (const [key, source] of Object.entries(en)) {
        const translated = target[key];
        if (translated === undefined) continue;
        for (const [term, langs] of Object.entries(glossary)) {
          const expected = langs[lang];
          if (!expected || !has(source, term)) continue;
          if (!has(translated, expected)) {
            findings.push({ surface: "ui", lang, file: `locales/${lang}/${file}`, where: key, term, expected, found: translated });
          }
        }
      }
    }
  }
  return findings;
}

function checkDocs(root: string, glossary: Glossary): Finding[] {
  const findings: Finding[] = [];
  const enDir = join(root, "docs", "en");
  if (!existsSync(enDir)) return findings;

  for (const lang of readdirSync(join(root, "docs")).filter((l) => l !== "en")) {
    for (const file of readdirSync(join(root, "docs", lang)).filter((f) => f.endsWith(".md"))) {
      const enFile = join(enDir, file);
      if (!existsSync(enFile)) continue;
      const source = readFileSync(enFile, "utf8");
      const translated = readFileSync(join(root, "docs", lang, file), "utf8");
      for (const [term, langs] of Object.entries(glossary)) {
        const expected = langs[lang];
        if (!expected) continue;
        const want = countOf(source, term);
        const got = countOf(translated, expected);
        if (want > 0 && got < want) {
          findings.push({
            surface: "docs", lang, file: `docs/${lang}/${basename(file)}`, where: "whole file", term, expected,
            found: `approved term used ${got} of ${want} times`,
          });
        }
      }
    }
  }
  return findings;
}

function main() {
  const args = process.argv.slice(2);
  const root = args.find((a) => !a.startsWith("--")) ?? ".";
  const asJson = args.includes("--json");
  const glossary: Glossary = readJson(join(root, "glossary.json"));

  const findings = [...checkUi(root, glossary), ...checkDocs(root, glossary)];

  if (asJson) {
    console.log(JSON.stringify(findings, null, 2));
  } else if (findings.length === 0) {
    console.log("termguard: no terminology drift found");
  } else {
    console.log(`termguard: ${findings.length} terminology drift issue(s)\n`);
    for (const f of findings) {
      console.log(`[${f.surface}] ${f.lang}  ${f.file}  (${f.where})`);
      console.log(`   "${f.term}" should be "${f.expected}"`);
      console.log(`   found: ${f.found}\n`);
    }
  }
  process.exit(findings.length ? 1 : 0);
}

main();
