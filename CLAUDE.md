# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

This repo is example/support material for the article "Estrutura, Versionamento e Testes para Prompts": a structure for managing and versioning LLM prompts (`prompts/`), plus a Vitest suite that statically validates it — no LLM calls, no application code. `prompts/` (data) and `tests/prompts.test.ts` (validation) are the core deliverable; `scripts/export-prompt.js` is a small dev convenience on top (see Commands) and isn't itself validated by anything.

## Commands

Package manager is Yarn 4 (Berry), pinned via the `packageManager` field in `package.json` and resolved through Corepack — don't run `npm install` here, it'll create a conflicting lockfile.

```bash
yarn install                 # install deps (fetches the pinned Yarn 4.x itself via Corepack on first run)

yarn test                     # validate prompts/ once (registry, YAML syntax, templates, test cases)
yarn test:watch                # Vitest watch mode
yarn vitest run tests/prompts.test.ts -t "agent-code-reviewer"   # run one agent's checks by name

yarn typecheck                 # tsc --noEmit
yarn lint                      # biome check .
yarn lint:fix                  # biome check --write .
yarn format                    # biome format --write .

yarn export-prompt <agent-id>  # write that agent's current version as exports/<agent-id>.md
yarn export-prompt              # no id given: interactive picker (@clack/prompts), needs a real TTY
```

`export-prompt` reads `current_version` from `registry.yaml` and dumps the raw template (plus id/version/model/input_variables) to `exports/`, which is gitignored — a throwaway snapshot for pasting into a doc or chat UI, not a versioned artifact.

`.yarnrc.yml` sets `nodeLinker: node-modules` (not Yarn's default Plug'n'Play) so `node_modules/` stays a normal directory — chosen deliberately to keep Vitest/Biome/tsc behaving exactly as before, with no PnP-specific editor SDK setup required.

## Architecture

### `prompts/` — the content being validated

```
prompts/
├── registry.yaml                    # index: agent id -> description, current_version, path, model
└── <project>/
    └── <agent-id>/
        ├── README.md                    # usage, input variables (required/optional), where it's used, output format, changelog
        └── v<semver>/
            ├── prompt.yaml               # _type, id, version, input_variables[], template
            └── prompt.tests.yaml         # cases: [{ name, inputs, expect_contains }]
```

`<project>` groups agents that belong to the same product/system (e.g. `open-delivery`, `frontendly`) — it's one folder level, not reflected in `registry.yaml`'s schema beyond being part of each agent's `path`. A new prompt version is a new `v<semver>/` folder — never edit a shipped version's `prompt.yaml` in place — plus bumping `current_version`/`path` for that agent in `registry.yaml`. Every agent needs a `prompt.yaml`, a `prompt.tests.yaml` with at least one case, and a `README.md`, or `tests/prompts.test.ts` fails on that agent.

### Placeholder syntax: `{{name}}`, not single-brace

Templates use Mustache-style `{{name}}` placeholders — deliberately *not* a single-brace `str.format()` style. Reason: prompts whose output is JSON (e.g. `agent-triagem-bugs-frontend`) embed a literal JSON schema directly in the template body. Under single-brace substitution every literal `{`/`}` in that JSON has to be escaped as `{{`/`}}` to avoid breaking rendering — easy to get wrong, and it makes the schema in the YAML diverge from what you'd actually paste from a spec. With `{{name}}` as the delimiter, a bare `{` or `}` is always inert literal text, so JSON schemas go into `template:` unmodified. Keep this convention for new prompts; don't reintroduce single-brace substitution.

### `tests/prompts.test.ts` — the renderer lives in the test file, not in a library

There is no `src/` in this repo. The template tokenizer/renderer (`parseTemplate`/`renderTemplate`, implementing the `{{name}}` semantics above) is defined directly inside `tests/prompts.test.ts` rather than imported from a shared library. For every agent declared in `registry.yaml` it checks, in order:
1. `prompt.yaml` has the required fields (`id`, `version`, `input_variables`, non-empty `template`).
2. The template's `{{name}}` tags are syntactically valid — a malformed tag (e.g. a stray space breaking the identifier) fails this check.
3. `input_variables` matches the set of names actually used in the template exactly (no undeclared, no unused).
4. Every case in `prompt.tests.yaml` renders the template and contains every string listed in `expect_contains`.

`expect_contains` failures report exactly which substituted or static text is missing from the rendered output — usually enough to diagnose without re-reading the whole render.

There is no `yarn test:coverage` script and no `@vitest/coverage-v8` dependency: `@vitest/coverage-v8` never instruments the spec file that is actually running (only modules it imports), so a coverage report over `tests/prompts.test.ts` — where the renderer under test lives — always comes back as 0/0, regardless of config. Getting real coverage numbers would require moving `parseTemplate`/`renderTemplate` out into an imported module, which the "no `src/`" decision above deliberately avoids.

## TypeScript gotchas

- `tsconfig.json` sets `exactOptionalPropertyTypes: true`. An optional field (`foo?: string`) may be *omitted* from an object literal but may not be explicitly set to `undefined` — build such objects with `...(value !== undefined ? { key: value } : {})` rather than `{ key: value }` when `value` might be `undefined`.
- `tsc` (via `npm run typecheck`) only type-checks (`noEmit: true`). There is no build step in this repo — `tests/` is the only TypeScript, and it runs directly through Vitest's on-the-fly transpilation.
