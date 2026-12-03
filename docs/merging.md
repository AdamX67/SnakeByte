# Merging policy

## Auto-merge

GitHub's auto-merge is **off** at the repository level (`allow_auto_merge: false`).
That setting can only be changed by someone with **Administration: write** on the
repository — go to **Settings → General → Pull Requests → Allow auto-merge**.

Until it is enabled, `gh pr merge <n> --auto` fails with
`Auto-merge is not allowed on this repository` and merges stay manual.

## How merges happen now

1. A pull request is opened from a feature branch.
2. `verify` runs on real browsers, alongside CodeQL and the Vercel preview build.
3. **Only after `verify` is green** is the merge performed, explicitly, with
   `gh pr merge <n> --merge`.
4. `security.yml` then re-runs on `main`, and Vercel promotes the commit to
   production.

Nothing merges on its own. A red `verify` stops the merge.

## Checking it yourself

```bash
# Is auto-merge enabled repo-wide?
gh api repos/AdamX67/SnakeByte --jq .allow_auto_merge

# Was auto-merge ever armed on a given PR?
gh api repos/AdamX67/SnakeByte/issues/<n>/timeline \
  --jq '.[] | select(.event=="auto_merge_enabled")'
```

The second command prints nothing for every PR opened so far, which confirms no
merge came from GitHub's auto-merge feature.
