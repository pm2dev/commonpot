# Commonpot development workflow

Work moves from an issue branch into `develop`, then from `develop` into `main` in a release. Several completed issues can ship together. **Both merges require passing checks, a Codex review and explicit approval from the repository owner.** Approval for one merge applies only to the reviewed changes and target.

| Change | Source | Pull request target | Merge method | Railway destination |
| --- | --- | --- | --- | --- |
| Feature, fix or documentation | `codex/<issue>-<description>` | `develop` | Squash and merge | Development |
| Release | `develop` | `main` | Merge commit | Production |

## 1. Implement one issue

1. Read the [GitHub issue](agents/issue-tracker.md), its dependencies and acceptance criteria. Fetch the latest remote branches and create a dedicated branch from `origin/develop`.
2. For behavior changes, start with a failing test at the public interface. Implement and verify one behavior at a time. Use synthetic data.
3. Follow the [local verification instructions](../README.md#verify-changes). Push the issue branch and open a draft PR into `develop`. Reference the issue number, summarize the user outcome, list verification results and call out gaps.
4. Run the [Codex code review](../.agents/skills/code-review/SKILL.md) against `origin/develop`. Check the diff against the issue and [coding standards](../AGENTS.md). Resolve findings and rerun affected checks after changes.
5. Verify the PR target and latest commit, mark it ready and obtain explicit owner approval. Squash merge only after checks pass. Confirm the merge on GitHub and record the result on the issue.

### Clean up after a verified merge

Keep `develop` and `main` permanently, including after a release. Delete merged feature, fix and documentation branches locally and on GitHub. No archive branch is needed.

1. Confirm GitHub shows the PR merged into `develop` and the merge commit is in `origin/develop`. Compare the remaining branch tips with the PR's final head commit. Squash merges create a new commit, so the original head may lack a direct ancestry link to `develop`.
2. Preserve any newer work. Check for dependent PRs and active worktrees. Review abandoned or unmerged branches separately. Closing an issue alone never triggers deletion.
3. Switch off the issue branch and fast-forward local `develop`. Delete the remote branch if it still exists and remove the verified local branch. Prune stale remote references and confirm the issue branch is gone. Record verification and close the completed issue.

Enable GitHub's automatic deletion of merged head branches only after verifying deletion protection for both shared branches under [Issue #34](https://github.com/pm2dev/commonpot/issues/34). Until then, delete merged issue branches manually. Local cleanup remains necessary either way.

## 2. Validate the integrated application

Once [Railway environments](https://github.com/pm2dev/commonpot/issues/4) are configured, a merge into `develop` automatically deploys to development. Verify the deployed revision, migration results and health check. Exercise affected workflows with synthetic data on phone and tablet layouts. Record integration and user acceptance results. Fix regressions through new issue branches and repeat verification.

## 3. Release to production

1. Open a separate draft PR from `develop` to `main`. Include all issues since the last release, release notes, development acceptance results, migration order, backup and rollback steps.
2. Review the full diff against `origin/main` using Codex. Run the complete regression and integration suites. Review privacy, security, data integrity and migration compatibility across the combined changes.
3. Resolve defects through `develop`. If the release changes, repeat review and verification for the updated revision. Obtain separate owner approval for production.
4. Use a merge commit to preserve shared ancestry. After Railway deploys `main`, confirm the production revision and health, run a non-destructive smoke check and record the outcome. Follow the release rollback plan if verification fails.

## Phase 0 enforcement

- [Issue #3](https://github.com/pm2dev/commonpot/issues/3) tracks GitHub Actions checks on both PR targets. Until CI is available, record equivalent local checks and any gaps. A missing check is never evidence of a passing run.
- [Issue #34](https://github.com/pm2dev/commonpot/issues/34) tracks required PRs and status checks, plus protection against direct pushes, force pushes and deletion on both shared branches. Follow these rules manually until enforcement is verified.
- Document the Codex review and explicit owner approval for each merge. Keep them as manual gates wherever GitHub cannot enforce them. Do not configure an approval requirement that the sole maintainer cannot satisfy on their own PR.
