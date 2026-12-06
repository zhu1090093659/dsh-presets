# dsh-presets Repository Instructions

This repository owns the community agent-preset catalog: `presets/` is the
publishing source for the Workshop's Presets category (the catalog plus one
directory per preset), read by the dsh-web market build from the pinned submodule
commit. The same repository carries the preset-center plugin that installs,
declares, disables and uninstalls those presets.

## Common Commands

```sh
pnpm install
pnpm build
pnpm test
pnpm typecheck
pnpm preset:check   # scripts/preset-catalog.cjs --check
```

## Rules

- Presets are contributed under `presets/<id>/` with one entry appended to
  `presets/catalog.json`; the submission checklist and review rules are in
  [CONTRIBUTING.md](CONTRIBUTING.md).
- A composition mounts only official `@deepseek-ai/*` packages, by bare package
  name and without pinned versions, and must not carry absolute paths or
  machine-local configuration. A preset's system prompt must name tools that
  exist on every platform the composition enables.
- Use Conventional Commits (`feat(presets): ...`, `fix(...)`, `docs(...)`). No
  emoji in code, comments, documentation, or commit messages.
- The integration branch is `main`.

## Agent Notes

Decision records live in [.agents/notes](.agents/notes/README.md). Read it before
changing how presets are reviewed or merged.

## Comments

- Default to no comment. Keep one only when it explains a non-obvious reason,
  invariant, compatibility or security boundary, or tool-required directive that
  the code and types cannot express.
- Delete comments that restate names or control flow, label sections or tests,
  narrate history, duplicate documentation, preserve commented-out code, or
  instruct agents about workflow. Update every retained comment to current
  behavior in the present tense and keep it beside the code it constrains.
- Preserve shebangs, license notices, generated-file headers, TypeScript, lint,
  coverage, i18n and test directives, and other markers consumed by tooling.
  Given/When/Then markers are test-structure directives and stay even though this
  repository has no test-standards gate. Never hand-edit generated or vendored
  comments; change the owning source and regenerate.
- Public API JSDoc is optional: retain only contract information not recoverable
  from the signature, types or nearby tests. A TODO needs a concrete owner or
  trigger and is removed once resolved.
