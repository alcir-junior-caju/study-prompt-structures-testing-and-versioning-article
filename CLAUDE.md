# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`study-prompt` is a standalone Node.js/TypeScript library: structured, visual terminal logging (colored/symboled output in a TTY, NDJSON when piped). It's example/support material for the article "Estrutura, Versionamento e Testes para Prompts" — the logging library itself is the deliverable, not an application built on top of it.

The `repo/` directory at the project root is a **separate, unrelated Python project** (MBA prompt-engineering coursework). It is gitignored and out of scope for this project — don't read from or write to it.

## Commands

```bash
npm install                 # install deps
npm run build                # bundle src/ -> dist/ (ESM + CJS + .d.ts) via tsup
npm run dev                   # run examples/basic.ts directly with tsx (no build needed)

npm test                      # run the full Vitest suite once
npm run test:watch            # Vitest watch mode
npm run test:coverage         # Vitest + v8 coverage report
npx vitest run tests/logger.test.ts         # run a single test file
npx vitest run -t "merges bound context"    # run tests matching a name pattern

npm run typecheck             # tsc --noEmit
npm run lint                  # biome check .
npm run lint:fix              # biome check --write .
npm run format                # biome format --write .
```

To see the colored "pretty" renderer outside a real terminal (e.g. output piped through another command, or this Bash tool), force it explicitly — auto-detection falls back to JSON whenever `stdout` isn't a TTY:

```bash
FORCE_COLOR=1 LOG_FORMAT=pretty npm run dev
```

## Architecture

All logging funnels through one private method, `Logger#write` in `src/logger.ts`: it builds a `LogRecord`, picks the sink (`stdout` vs `stderr`) and the formatter (`pretty` vs `json`) purely by looking up `src/levels.ts`'s `LEVELS` table, then writes one line. Everything else exists to feed that method correctly:

- **`src/levels.ts`** is the single source of truth for the six levels (`trace`..`fatal`): sort weight, label, symbol, color function, and which stream (`stdout`/`stderr`) each level routes to. Both formatters and `Logger.isLevelEnabled` read from this table; level behavior is never defined anywhere else.
- **Format resolution is eager, not lazy.** `LoggerOptions.format` accepts `'pretty' | 'json' | 'auto'`, but `resolveFormat()` in `logger.ts` collapses it to a concrete `'pretty' | 'json'` once, at construction time, checking in order: the explicit option, then the `LOG_FORMAT` env var, then `process.stdout.isTTY`. The resolved value is what's stored in the private `#format` field — never the literal `'auto'`. Keep that invariant if you touch this function; letting `'auto'` pass through unresolved silently breaks the TTY/JSON auto-switch (this was a real bug caught while first building the library).
- **`Logger.child(bindings, overrides)`** returns a brand-new `Logger`; it never mutates the parent. It merges `bindings` into `base` (so they appear on every subsequent record) and, only if `bindings.name`/`overrides.name` is set, appends `:name` to the parent's namespace. A child created without a `name` inherits the parent's namespace untouched.
- **Error handling has two intentional layers.** `src/utils/serialize-error.ts#serializeError` runs when a log call receives an `Error` (as the whole `meta` argument, or nested inside it), walking the `cause` chain with a `WeakSet` to stop cycles. `src/utils/safe-stringify.ts#safeStringify` is a second, independent guard at the final JSON-encoding boundary (circular refs, `BigInt`, and any stray `Error` that wasn't already caught upstream). Don't remove either on the assumption the other makes it redundant.
- **`WritableSink`** (`{ write(chunk: string): void }`, in `src/types.ts`) is the only interface `Logger` writes through — real `process.stdout`/`process.stderr` are just the default implementation, injected via the `stdout`/`stderr` constructor options. Tests never capture real stdio; they inject an in-memory sink (see the `collector()` helper in `tests/logger.test.ts`).
- **`src/formatters/pretty.ts`** and **`src/formatters/json.ts`** are pure functions (`LogRecord -> string`) with no side effects — they don't touch streams and only read `LEVELS[record.level]` for display info.

## TypeScript/build gotchas

- `tsconfig.json` sets `exactOptionalPropertyTypes: true`. An optional field (`foo?: string`) may be *omitted* from an object literal but may not be explicitly set to `undefined`. When building options objects conditionally (see `child()` in `logger.ts`, or `serializeError`), use `...(value !== undefined ? { key: value } : {})` rather than `{ key: value }` where `value` might be `undefined` — the latter fails to typecheck.
- `typescript` is deliberately pinned to `^5.9.3`, not the newer major (npm's `latest` tag resolves to TypeScript 7 as of this writing). TS 7 crashes tsup's `.d.ts` bundling step (`rollup-plugin-dts` throws on TS7's compiler API shape). Don't bump past the 5.x line without confirming that's fixed upstream.
- `tsc` (via `npm run typecheck`) is type-checking only (`noEmit: true`); the actual build (`npm run build`) goes through `tsup`/esbuild, which also produces the bundled `.d.ts`. There's no scenario where `tsc` needs to produce output.
- `dist/` is gitignored and fully generated by `npm run build` — never hand-edit it.
