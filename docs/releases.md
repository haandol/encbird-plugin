# Versioned plugin releases

The public destination is `haandol/encbird-plugin`. A release uses a stable `vX.Y.Z` annotated tag, an exact source commit and a verified installable ZIP. Preparation and every publishing step run in this repository's Docker image. Setup alone does not authorize any push or release.

## Prepare the environment and version

Open a standalone clone of the public repository with **Dev Containers: Reopen in Container**. The container includes Bun, Git, GitHub CLI and archive tools, and no Node.js command. It mounts only the public checkout and separate dependency/test volumes; host SSH or GitHub credential directories are not mounted. Real learner browser login remains a desktop workflow.

Startup installs the repository pre-push guard. It blocks host pushes and requires a matching receipt from a separate, credential-free `bun run check:push` before an authenticated push. [Continuous verification](continuous-verification.md) describes the guard, hook delegation and receipts.

`bun run version:check` verifies all release versions. The root package version, plugin package, lockfile, portable/Codex/Claude manifests and Claude marketplace entry must agree. Runtime version metadata follows the plugin package. The learning API contract version is the plugin version that first ships the contract; these commands do not change it, and a release that changes the contract carries the matching contract copies.

```sh
bun run version:bump -- patch
# Or select an explicit stable version:
bun run version:set -- 0.1.1
bun run check
```

A repeated explicit version is a no-op; downgrades or existing version drift stop for inspection. The version command does not commit, tag, push or publish. Review the generated bundles, commit the versioned source, then use that exact commit throughout the release.

## Prepare and inspect the package

Write concise Korean release notes from the actual public changes, with no private service implementation or user data. In the container, prepare the committed source:

```sh
release_version=0.1.1
release_commit=$(git rev-parse HEAD)
bun run release:prepare -- "$release_version" "$release_commit" /tmp/release-notes.md
```

Preparation runs the complete checks without publication credentials, unless a `bun run check:push` receipt already matches the same commit, tree, source fingerprint and Bun version; then it reuses that result instead of repeating it. Run `check:push` once for the release commit and prepare from it. It requires clean committed source and stops if a fresh build changes tracked files. Rebuild and commit those changes before trying again. The package retains the marketplace and `plugins/encbird` installation layout, including runtime bundles, skills, contracts and license files. Relative file targets in the packaged Markdown must exist in that package. Git metadata, development sources, tests, dependencies and environment files are excluded.

Outputs are kept under `.release/VERSION/COMMIT/`. Keep the ZIP, manifest, checksums and generated release notes together. Record the ZIP SHA-256 printed by preparation. The public source tag must be annotated and point to that exact versioned commit; conflicting tags are never replaced.

## Push and publish only when requested

First land the source commit on remote `main` through the repository's applicable review path. Before passing publication credentials to a Git process, verify the clean commit in a credential-free container process:

```sh
bun run check:push
```

Make any authorized branch push inside the container, with automatic tag following disabled:

```sh
git -c push.followTags=false push origin main
```

Do not substitute a direct main push when remote review rules require a PR. If a squash or another merge changes the commit SHA, prepare the package again from the merged SHA at the same version; do not relabel an older artifact. Publishing does not push or merge an unreviewed branch for you.

Use `release:push` to create/reuse and push only the verified annotated version tag. It requires the same commit and ZIP checksum as publication. `bun run tag:push -- VERSION` is the shorter entry point for a tag that has already been prepared. The check command never publishes:

```sh
bun run release:check -- VERSION FULL_COMMIT_SHA ZIP_SHA256
bun run release:push -- VERSION FULL_COMMIT_SHA ZIP_SHA256
bun run release:publish -- VERSION FULL_COMMIT_SHA ZIP_SHA256
```

New release checks and writes require successful `test`, `build`, and `runtime` checks as declared in the exact source commit's verification policy. Missing, pending or skipped required checks are not success. This also applies before main protection is activated. The publisher verifies or resumes a matching draft, verifies uploaded bytes, and publishes it. Conflicting metadata/assets and tag/source mismatches stop the operation. An identical already-published release is verified without resetting Latest or imposing new CI requirements on its historical commit.

Use existing forwarded Git authentication for branch pushes when available. For GitHub Release API calls, pass the host's authenticated `gh` credential through standard input into the selected, trusted project container. Replace the placeholders; do not paste a token into a shell argument:

```sh
# On the host; execution of the publisher stays inside Docker.
gh auth token | docker exec -i CONTAINER_ID \
  sh /workspaces/encbird-plugin/scripts/release-with-token.sh \
  publish VERSION FULL_COMMIT_SHA ZIP_SHA256 --publish
```

`release-with-token.sh publish VERSION FULL_COMMIT_SHA ZIP_SHA256 --push` performs the verified tag step with the same credential handoff. The relay also accepts `push-version VERSION` for an existing tag. The token exists only in that process and its GitHub/Git children; it is not saved in a file or configured in the container environment. Do not run dependency installation, builds, tests or arbitrary commands with that publication token. This pipeline is for an explicitly authorized operation, not a setup check.

## Recovery and verification limits

Run one publisher at a time across containers and machines. The publisher checks for newer stable releases before preparing a publication and again before making it public; it refuses to lower Latest, but those reads are not a distributed lock.

Preserve the same version, commit, package, checksum and notes after interruption. Inspect the remote tag and release before retrying. Do not increment the version to conceal a failed publish, replace assets with `--clobber`, move tags, bypass hooks, or force-push. Preserve artifacts that still need reconciliation.

After creating a draft, the publisher makes a bounded sequence of read-only observations if the matching draft is not immediately listed. It does not create the draft again. If it remains unavailable, it stops with the prepared artifacts intact and no uploads; inspect the existing tag and draft before another invocation. Authentication or API failures remain errors and are not treated as an empty release list.

Release tests use temporary Git repositories and fake GitHub responses. Run them in the project container; host runs may skip container-only cases. A mock run does not establish real account authentication, live service compatibility, branch permissions or a published release. CI performs verification only. It does not automatically publish a release, and local source changes do not activate GitHub protection; follow the explicit rollout in [Continuous verification](continuous-verification.md).
