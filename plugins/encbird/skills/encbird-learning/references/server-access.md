# Server access

Choose `scripts/encbird.mjs` from this skill only as the skill's access rule describes: deliberately, for a shell workflow or when host MCP tools are unavailable. The runner calls the same runtime as MCP, including authentication, input/output validation, privacy filtering, request pacing, and safe errors. It uses the configured remote `/mcp` endpoint and does not accept arbitrary URLs or bearer tokens. Keep using the installed tools or runner when the transport changes; do not recreate its login or HTTP flow.

## Connection and credentials

Before the call that starts a new sign-in, tell the learner in their language what connecting allows, then wait for their agreement:

- Data that become available: their display name and CEFR level, saved expressions and their details, selected review quizzes, EncBird-generated suggested expressions and FreeChat scenarios, their own brief packs, and the processing status of learning candidates they submit.
- Permissions requested: sign-in always asks for both `learning.read` (read the data above and preview costs) and `learning.write` (register expressions, save review results, close registered suggestions, submit learning candidates and request brief packs).
- Granting `learning.write` does not approve any cost or save; each write still follows its workflow's approval and learner-input rules.

If the learner declines, do not start sign-in. The notice is not repeated when checking a sign-in that has already started. A cancelled or denied sign-in is not a connection.

For MCP, `encbird_connect` starts browser sign-in and returns `authentication_pending`. Ask the learner to finish signing in, then call connect once to check for `connected`. Never request or read a token, callback URL, authorization code, or credential file.

`CONNECTION_INACTIVE` requires a new connection after cleanup. On `OAUTH_INVALID_GRANT` or `reauthenticationRequired`, have the learner sign in to the same account. Cancelled or wrong-account sign-in does not complete recovery. Use the tool's returned next step for incomplete cleanup and report complete revocation only after `disconnected`. Do not delete pending credential records. Recovery does not log the learner out of other applications.

Credentials are isolated by host/client profile by default. The script uses the fixed client name `encbird-script`, so a connected host does not automatically sign the script in. If the runner is deliberately selected and has no connection, explain its separate sign-in and connect through the script. Reuse an existing runner connection when continuing that workflow.

Never discover another host's credential files, copy or migrate credentials, or set `ENCBIRD_AUTH_SCOPE` automatically to reuse its login. A user or operator can deliberately configure the same stable `ENCBIRD_AUTH_SCOPE` for MCP and scripts to share a profile; this is an explicit configuration choice, not the default or a workaround for failed sign-in. Preserve that choice without guessing profiles or changing scope between retries. Authentication scope is not a substitute for actual `sourceHost` or `sourceSessionId` in learning evidence.

## Script commands

Resolve the installed skill's absolute path, then use the `scripts/encbird.mjs` file beside these references. The examples below assume the working directory is this skill's root. They require Bun and no dependency installation. Keep `--no-env-file` and `--config=../../bunfig.toml` so a `.env` or `bunfig.toml` in the working directory cannot change the runner; with another working directory, pass the absolute paths of the plugin's `bunfig.toml` and the script.

```sh
bun --no-env-file --config=../../bunfig.toml scripts/encbird.mjs list
bun --no-env-file --config=../../bunfig.toml scripts/encbird.mjs describe encbird_search_expressions
```

`list` returns names, descriptions, and read-only flags without contacting the service. `describe` returns one tool's complete schema. Use these only when the needed schema is not already available.

Apply [Privacy and evidence](privacy.md) before creating input files, command arguments or standard input, including every entry of a read plan. For one call, pass exactly one JSON arguments object on standard input. Keep user content out of shell interpolation; use a safely written input file for dynamic text.

```sh
bun --no-env-file --config=../../bunfig.toml scripts/encbird.mjs call encbird_connect <<'JSON'
{}
JSON
```

The script opens the browser and stays alive until sign-in completes or times out. A fixed progress message appears on standard error; standard output contains the final JSON result. Do not terminate the script simply because the learner has not finished yet. Cancel it when the learner cancels.

```sh
bun --no-env-file --config=../../bunfig.toml scripts/encbird.mjs call encbird_search_expressions <<'JSON'
{"query":"meeting","limit":5}
JSON
```

For a known set of independent reads, `read-plan` accepts 1 to 5 entries and executes them sequentially. The entire plan's tool names and input schemas are checked before any service request. Writes and connection changes are rejected. Do not split an unbounded collection into many plans to bypass the limit.

```sh
bun --no-env-file --config=../../bunfig.toml scripts/encbird.mjs read-plan <<'JSON'
[
  {"name":"encbird_get_context","arguments":{}},
  {"name":"encbird_search_expressions","arguments":{"query":"meeting","limit":5}}
]
JSON
```

A plan returns `data.status` as `completed` or `stopped`, with ordered `data.results` containing each tool name and result. It stops at the first error. Inspect the individual results; a stopped plan does not imply later calls ran. Reuse completed results rather than rerunning the whole plan. Input is limited to 1 MiB. Exit code 0 means completion; code 1 means an error or a stopped plan.

Single writes use `call` with the tool's exact schema after satisfying the relevant workflow's approval, evidence, and learner-input requirements. The script neither grants approval nor invents operation keys, source messages, or ratings. Never automate a sequence across an approval or learner-response boundary.

## Request controls and failures

The runtime paces learning requests per authentication profile and stores service pauses with that profile, so another script or MCP process in the same profile cannot bypass them. On HTTP 429 or 503 it returns `retryAfterSeconds` instead of sleeping or replaying the request. These are local client guardrails, not the service's published quota. Authentication and revocation have their own finite workflows outside this budget.

Follow the skill's bounded retry rule. Do not reconnect, switch profiles, or launch parallel processes to bypass `RATE_LIMITED`, `SERVICE_UNAVAILABLE`, or `REQUEST_THROTTLED`. For `AUTH_BUSY`, let the active operation finish before an explicit retry. Validate arguments or resolve approvals and conflicts before trying those operations again. `NOT_ENOUGH_CREDIT` follows the recovery in [Expressions and review](expressions-and-review.md).
