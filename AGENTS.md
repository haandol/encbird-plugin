# Project instructions

This public repository owns the EncBird plugin: its MCP bridge, the `encbird-learning` skill, distribution files, versions and releases. The EncBird service lives elsewhere; this repository holds only the public API contracts a client needs. Maintenance documentation is indexed in [docs/README.md](docs/README.md).

## Public scope

- Everything here, including `docs/`, is public. Do not add EncBird service source code, storage structures, operational infrastructure or internal validation procedures to documentation, examples, contract metadata or code comments.
- Trimming internal detail must not change public request or response formats, error conditions, authentication requirements or authorization rules.
- Keep the repository and plugin `README.md` files about installation, configuration, usage, supported environments and licensing. Development, validation and implementation documentation goes in `docs/`, linked from its index.

## Documentation language

- Choose the language by audience, not by filename or public visibility.
- End-user documentation (both READMEs and any user-facing guide) is Korean. Show the Korean and English brand names together, as 잉크버드(EncBird), in headings, prose, link labels and image alt text.
- Agent-facing and maintenance documentation (this file, `SKILL.md`, skill references, everything under `docs/` including its index) is English.
- ADR decision bodies and registry summaries follow the maintainer's Korean ADR convention; the shared authoring rules stay English. Release notes are Korean.
- Keep commands, URLs, identifiers, license texts, legal notices and quotations exact. Documentation language does not change the language of learner content or of the conversation.

## Runtime

- Bun only, at the exact `.bun-version`, for the installed plugin, development tooling and verification. Node.js, npm, tsx and esbuild are not part of the toolchain. The [plugin delivery ADR](docs/adr/plugin-delivery/0001-verification-boundary.md) owns this requirement.
- Hosts launch the bridge with `--no-env-file` and the plugin-owned `bunfig.toml`, so a project's `.env` or `bunfig.toml` cannot change it. Keep that form in every host manifest and documented script command.

## Authorization and publication

- Do only the action level the user asked for. Setup, version bumps, checks, local commits and consumer pin updates do not authorize a push, tag, release or GitHub settings change.
- Marketplace installations track public `main` without a release tag. Before a change that depends on a new service API reaches `main`, confirm that a backward-compatible API is available. The API contract version is the version of the plugin release that first ships it, so a contract change is released with that plugin version.
- Pushes and releases run inside the project Dev Container and go only to `haandol/encbird-plugin`. For an authorized branch push, use the branch's intended upstream; name the destination when it is otherwise ambiguous. Follow [Versioned releases](docs/releases.md) and [Continuous verification](docs/continuous-verification.md); their scripts enforce the version, source and checksum rules.
- Publication credentials reach only the authorized write step, relayed through standard input by `scripts/release-with-token.sh`. Builds, tests, checks and evaluations never receive them. Never print or store a token, or place it in arguments or remote URLs.
- The pre-push guard, existing hooks, signatures and remote protections are intentional. If one rejects, stop and report the output. Do not bypass it with `--no-verify`, a force-push or a different environment.
- Report a publication only after verifying its actual public state.

## Integration and evaluation

- Develop in a standalone public clone. Never mount a private consumer repository into the container to reach submodule or worktree Git metadata. Consumer pin rules are in [Development and validation](docs/development.md#consumer-integration).
- `evals/` is developer tooling. Without an explicit choice of a paid live run, do not call real models, use real accounts, write production learning data or change credits. A prepared run is not a behavioral pass. See [Behavior evaluation](docs/behavior-evaluation.md).
