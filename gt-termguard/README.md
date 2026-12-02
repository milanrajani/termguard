# termguard

A small TypeScript CLI that catches terminology drift across localized UI strings and docs.

Once a team approves a translation for a product term (for example "Workspace" → "Espacio de trabajo"), termguard checks every translated string and doc page that contains the English term and flags the ones that use something else. It exits with code 1 when it finds drift, so it can run as a CI check on every PR.

## Run

```
node --experimental-strip-types termguard.ts sample          # readable report
node --experimental-strip-types termguard.ts sample --json   # for a PR bot or Slack/Linear hook
```

## Input layout

```
glossary.json                    approved term per language
locales/en.json                  source UI strings (nested keys)
locales/<lang>/*.json            translated UI strings
docs/en/*.md, docs/<lang>/*.md   docs, same file name per language
```

## What the sample catches

- A settings title that says "área de trabajo" where "Espacio de trabajo" is approved
- A brand feature name ("Smart Sync") translated when it should stay as is
- A French invoice label that drifted from "Facturation"
- A Spanish doc page that uses the approved term only part of the time

## Next steps I'd take

- Glossary pulled from the translation memory automatically, not hand-written
- Fuzzy matching for inflected forms (plural, gender) instead of exact substring
- Posts findings as a GitHub PR comment, with a one-click fix suggestion
