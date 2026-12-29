---
summary: Locked calls about apps/api's code (2026-11-11) — the house code structure it follows, what it did not adopt while it stays undeployed and why, the error body and ApiError, config parsing, and the response-schema exceptions. Read before changing a route, the error plugin or config.ts.
updated: 2026-12-29
---

# API decisions

The counterpart to [decisions.md](decisions.md) for `apps/api`. Its storage calls (scene files as truth, a
derived `node:sqlite` index) stay there. The layout is in [architecture.md](architecture.md).

## The API in the house structure

_2026-11-11_ — `apps/api` follows the estate's code-structure skill: `server.ts` listens, `app.ts` builds
(`buildApp(config, options)`), `config.ts` is the one reader of the environment, `plugins/` holds CORS and the
error handlers, `features/scenes/` and `features/health/` hold the routes, and `lib/` holds `ApiError`. Every route
declares its schemas through `@fastify/type-provider-zod`, and `check-structure` runs strict.

**What moved.** `index.ts` (a barrel nothing imported) and the package's `exports` went. The seven routes left
`app.ts` for the two features; the file store and the index moved into `features/scenes/` whole (the owner's
Q54); the CORS registration and its note moved to `plugins/cors.ts`.

**Not adopted, while the API is undeployed.** The estate's deploy ships the client only, because a published API
would be an unauthenticated writer (that repo's decision of 2026-10-01). The skill's production pieces wait for the
day the API is exposed behind the estate's auth service, in a brief of its own with the container:

- `close-with-grace`: there is no container stopping it; Ctrl-C ends a dev server.
- `trustProxy`: there is no proxy in front of it.
- explicit `connectionTimeout`, `requestTimeout` and `keepAliveTimeout`: no long poll, no upload; bodies are scene
  documents, at most 49 KB, under Fastify's 1 MiB limit.
- a rate-limited 404: there is no `@fastify/rate-limit`, and the API binds `127.0.0.1` by default.

**Errors.** One body, `{ error, message, ... }`, which `apps/web/src/lib/api.ts` parses (the CLI works on files
and never calls the API). The codes and their statuses are listed once, in `lib/api-error.ts`. The store's three errors are subclasses of `ApiError`, so
`instanceof` still works; a stale write's `mtime` rides in the class's `details`. `SceneValidationError` lives in
`@solstice/schema` and keeps its own branch: 422 `invalid_document` with `findings`, no `message`. Fastify's own
4xx keep their status (an empty or malformed JSON body 400 `bad_request`, a body over the limit 413 `too_large`;
each used to answer 500). A 500 sends a fixed message and logs the error, so a filesystem path never reaches the
client. An unknown route answers 404 `{ error: "not_found", message }` rather than Fastify's own shape.

**Logging.** `server.ts` builds the app with pino at `warn`, so the 500s it logs reach the terminal; tests build it
silent. Under the old `logger: false`, the "logged in full" 500 branch logged nothing.

**Config.** `loadConfig(overrides, env)` parses `PORT`, `HOST`, `SOLSTICE_SCENES_DIR`, `SOLSTICE_INDEX_DB` and
`SOLSTICE_ALLOWED_ORIGINS` with zod and throws a `ConfigError` naming every bad variable. An empty value counts as
unset (the skill's rule), so `SOLSTICE_ALLOWED_ORIGINS=` gives the dev origins, and a list that splits to nothing
(`" , "`) is an error: it used to turn every browser call into a silent CORS failure. The API has never read a
`.env`, so `config.ts` loads none.

**A page on another address** (2026-12-27): `plugins/cors.ts` lets the origins on that list send `GET`, `HEAD`, `POST` and
`PUT`, and read `x-scene-mtime` and no other header. `DELETE` stays out, since no page sends it.

**A file's version belongs to its text** (2026-12-27): a read takes the time first and the text second, so a file that
changes in between leaves the page with a version that is too old, and its next Save is refused. A write hands out the
time of the file it wrote, asked of the open file before the rename. Asking the path afterwards gave the page the time
of an edit it had never seen. A write looks at the place of its file twice (2026-12-29): before it writes the new text,
and again right before the rename, so an edit, a delete or a new file made by hand in between is refused as `stale`,
`not_found` or `exists`, and the temporary file is removed. Only the rename itself is left uncovered. A `PUT` without a
version has nothing to compare with and writes. A hard link would close the last gap for a new house, but not every file
system has them.

**A new house that is sent twice** (2026-12-29). A browser repeats a `POST` by itself when a kept-open connection closes
before the answer. The page can't find out by comparing texts, because an untouched house from an earlier press holds the
same one. So each press sends a key of its own in `Idempotency-Key`, and `features/scenes/repeats.ts` keeps the answers to
the last 16 new houses by key and id, in memory, from the moment the first one starts. The same key and id get that
answer again and nothing is written. A failure isn't kept, a `409` included. Without a key, with an empty one and after a
restart the answer is `exists`, as it was before. `PUT` has no key: the page compares the file with what it sent.

**Schemas.** They live in `features/scenes/schemas.ts`, because the web client reads the replies by hand and
imports none of them (Q55). Each route declares only the statuses its handler sends itself: 200 or 201, plus
`PUT`'s 400 `invalid_precondition`. That one is `{ error: string, message: string }` with no literal code, because a
declared status encodes every reply on it, the store's `invalid_id` and Fastify's `bad_request` included. `POST`'s 409
`exists` is thrown, so the error plugin answers it. The exceptions to the skill's rules, each safe here:

- `GET :id` and `POST` reply through `SceneDocument`, a strict object (rule 6 says a response schema should not
  be). Every reply is a document `loadScene` has just parsed with that schema, so no extra key can reach it.
- `POST` and `PUT` bodies are `z.unknown()`: `loadScene` validates, and its 422 is the reply the web client reads.
  Fastify hands a body schema `null` for a missing body, so a `PUT` with no body now reads "received null" in its
  finding rather than "received undefined".
- The header schemas (`PUT`'s `x-scene-mtime`, `POST`'s `idempotency-key`) are loose objects, because Fastify replaces
  `request.headers` with what the validator returns.

**Files that can't be read** (2026-12-25). `GET /api/scenes` has a second list, `unreadable`, with the ids of the files the
last scan could not load: broken JSON, an empty file, no valid scene, a newer schema version. `scenes` keeps its
fields. The cause isn't sent, `npm run solstice -- lint` on the file says it. The index holds the ids in memory, since
it is rebuilt at every start, and a write or a delete of an id takes it out. The API never writes, moves or removes such
a file by itself, and `PUT` and `POST` refuse to write over one, so it is mended by hand and then scanned again.

**Tests** stay in `apps/api/test/`, the repo's convention, on Vitest. `replies.test.ts` holds the byte compare: each
scene read and created through the API is `JSON.stringify` of the loaded document.
