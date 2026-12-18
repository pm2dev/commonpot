# Commonpot

Build a touch-first personal budgeting app around one paycheck at a time. Start with the [architecture](docs/architecture.md) and [database design](docs/database-design.md) when working on financial workflows.

## Development workflow

Follow the [development workflow](docs/development-workflow.md). Start each issue on a dedicated branch from `origin/develop`. Squash feature PRs into `develop` and use a merge commit for release PRs from `develop` to `main`. Both stages require passing checks, Codex review and explicit owner approval. Never push directly to either shared branch.

## Agent skills

### Issue tracker

Use [GitHub Issues](https://github.com/pm2dev/commonpot/issues) for development work. Follow the [issue workflow](docs/agents/issue-tracker.md).

### Domain docs

Commonpot has one domain glossary and one set of architecture decision records. Follow the [domain guide](docs/agents/domain.md).

## Coding standards

Use the project skills in [.agents/skills](.agents/skills) for their respective tasks.

- Use `tdd` for behavior changes. Write one failing test through a public interface, implement the smallest passing change, then refactor. Repeat one behavior at a time.
- Use `codebase-design` to keep public interfaces small. Put financial calculations in shared domain modules so phone, tablet and import flows agree.
- Use `domain-modeling` for terminology and decisions. Use `diagnosing-bugs` to reproduce failures before fixing them. Add a regression test.
- Use `code-review` before merging. Check correctness, privacy, accessibility and duplicate handling. Report what was tested and any gaps.

## Financial and privacy checks

- Use integer cents for USD calculations. Distinguish assigned funds, actual spending and cleared balances.
- Test repeat imports, pending payments, rollover and transfers when changing related behavior. Run the [SQL checks](docs/database-design.md#design-validation-and-limits) only in a disposable database.
- Scope financial reads and writes to the authenticated user's workspace. Test access with a second user. Use synthetic fixtures and keep private financial records out of logs and issues.
- Keep `docs/requirements.md` local and ignored. Never depend on it being present in another checkout.
- Verify touch interactions on phone and tablet layouts. Keep actions accessible without hover.
