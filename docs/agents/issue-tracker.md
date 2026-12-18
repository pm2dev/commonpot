# GitHub Issues

Use [pm2dev/commonpot](https://github.com/pm2dev/commonpot/issues) for development tickets and published specifications. PRs as a request surface: no.

## Finding work

- Verify the target with `gh repo view --json nameWithOwner,hasIssuesEnabled`.
- List work with `gh issue list --repo pm2dev/commonpot --state open`.
- Read the ticket and discussion with `gh issue view NUMBER --repo pm2dev/commonpot --comments`. Check dependencies before starting.

## Writing tickets

Describe the user outcome, scope and observable acceptance checks. Use synthetic examples and keep private planning notes local. Break large changes into independently testable pieces. Use GitHub sub-issues and dependencies where available, or link the parent and blockers by issue number.

When authorized to publish, use `gh issue create --repo pm2dev/commonpot --title "Title" --body-file FILE`. Link the implementation to the issue. Record verification and remaining gaps before closing.
