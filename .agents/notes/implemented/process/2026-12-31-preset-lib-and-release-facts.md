# Agent Note: Align preset lib ignore and family release rules

Status: implemented

## Problem

`CONTRIBUTING.md` 有两处与仓库实际配置和线上 CI 不符：其一，`Changing the plugin` 段写「`lib/` is committed」，要求每次改 `src/` 后提交重建的 `lib/` 并称 CI 会因未提交 `lib/` 失败；实测 `git ls-files lib` 为 0，`.gitignore` 第 2 行忽略 `lib/`，本仓 CI 与 `release.yml` 均无 `git diff` 守卫 `lib/` 的步骤，而是执行 `pnpm build` 后发布。其二，`Release` 段写「版本独立推进、不随 dsh-web monorepo」，与 dsh-web `packages/dsh-web-all/tests/satellite-rows.spec.ts` 强制外部行精确依赖等于聚合包版本、以及本仓近期 `0.4.43`–`0.4.45` 与主仓同版本发布事实冲突。同时发布段只写 `git tag` + `git push` tag，漏了推 `main` 与 ruleset 约束（`main` ruleset `pull_request` 规则要求走 PR、0 必需审批、必需检查 `preset catalog gate, typecheck, test and build`，`bypass_actors` 实测只有 `zhu1090093659`），也漏了 `release.yml` 强制要求 `docs/release-notes/$TAG.md` 存在（缺失即失败）和 `workflow_dispatch` 重跑恢复机制。

## Decision

- `Changing the plugin` 明确 `lib/` 为 git-ignored 构建产物、不提交；本地改完 `src/` 用 `pnpm build` 构建供检查/打包，CI 与 release.yml 自行构建（`prepare` 为 `tsdown`）。
- `Release` 写为家族统一 `X.Y.Z` 且卫星先发布、本仓 npm 可解析后主仓再对齐精确 pin；发布前运行与 `release.yml` Gate 对应的本地命令块（含 `pnpm preset:check`、`node --test scripts/preset-catalog.test.mjs`、typecheck、test、build），`docs/release-notes/vX.Y.Z.md` 为必交文件；写明推送 `main` 与 tag 顺序、按实时 `bypass_actors` 判断直推资格（非豁免账号先合并 PR 等检查绿）、以及传播失败时用 `workflow_dispatch`（`tag` 输入）重跑而不移动 tag。

## Alternatives considered

**重新把卫星 `lib/` 加入 git 跟踪以迎合旧 CONTRIBUTING 文本。** 否决：改变构建产物入库策略属于独立工程决策，当前 CI 与发布脚本全部按干净构建设计，改文档对齐现状才是最小正确动作。

**Release 段写成泛化的「自行升版本即可」，不提精确 pin 关系。** 否决：主仓聚合把卫星包当外部 npm 行精确 pin，本仓未先上 registry 就推主仓 tag 会直接让 `--frozen-lockfile` 或 registry 挂载冒烟失败，先发顺序是必须写清的跨仓约束。

**把 bypass 账号写死成「owner 或 write 协作者」。** 否决：线上 ruleset 的 `bypass_actors` 只含具名 `zhu1090093659`（不含持有 read 权限的 `Aa728848`），用角色描述会误导他人尝试直推被拒。

## Consequences

贡献者不再因按旧文档 `git add -f lib` 或误判直推权限而走弯路；发布流程的本地门禁命令与 `release.yml` 完全一致，且说明白文档文件缺失与版本占用时的处理方式。

验证证据：本地核对 `.gitignore` 第 2 行、`git ls-files lib`（0）、`package.json` `scripts`、`.github/workflows/ci.yml` 与 `release.yml` 的 Gate/notes/publish/dispatch 步骤，并用只读 `gh api repos/zhu1090093659/dsh-presets/rulesets` 核实（`required_approving_review_count: 0`、检查 `preset catalog gate, typecheck, test and build`、`bypass_actors` 仅 `zhu1090093659`）。提交前已在本地实跑通过（退出码均为 0）：`pnpm install --frozen-lockfile --ignore-scripts`、`pnpm preset:check`（33 presets OK）、`node --test scripts/preset-catalog.test.mjs`（9 项全过）、`pnpm typecheck`、`pnpm test`（9 个测试文件、66 个测试全过）与 `pnpm build`，build 后 `git status --porcelain` 只含本任务的 2 个文件；Markdown 链接/frontmatter/emoji/Note 结构检查通过。远端推送在本地提交落盘后进行。
