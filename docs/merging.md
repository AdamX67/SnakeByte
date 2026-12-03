# Merging policy

## What state the repository is in

| Setting | Value | Meaning |
| --- | --- | --- |
| `allow_auto_merge` | `true` | Auto-merge is available, but see below |
| branch protection on `main` | `enabled: false` | **No check gates a merge** |
| required status checks | `[]` | Nothing must pass before merging |
| merge queue | none | — |

The second and third rows are the ones that matter. Because `main` has no
required checks, `gh pr merge <n> --merge` succeeds immediately, whether or not
`verify` has finished. A pull request can be merged while its tests are still
running, including while they are failing.

That is how PR #26 merged itself the moment a merge was requested: there was
nothing to wait for, so "wait for the checks, then merge" had no effect.

**Enabling `allow_auto_merge` does not change this on its own.** It was switched
on, and a probe PR (#29) armed with `gh pr merge --auto --merge` still merged
immediately, with `auto_merge` never appearing on the PR. Auto-merge only has
something to wait for once a required check exists — the feature is not a
check gate by itself.

## Turning on real auto-merge

GitHub's auto-merge only becomes usable once **both** of these exist. Both need
repository administration, which the automation in this workspace does not have
(it is an installation token with repository `admin` but without the
Administration scope — every write returns
`403 Resource not accessible by integration`).

1. **Settings → General → Pull Requests → Allow auto-merge.**
   Equivalent: `gh api -X PATCH repos/OWNER/REPO -F allow_auto_merge=true`

2. **Require `verify` on `main`**, otherwise there is nothing for auto-merge to
   wait for and it merges instantly. Either:
   - Settings → Branches → add a rule for `main` with *Require status checks to
     pass* → `verify`, or
   - a ruleset:

     ```bash
     gh api -X POST repos/OWNER/REPO/rulesets --input - <<'JSON'
     {
       "name": "main-gate",
       "target": "branch",
       "enforcement": "active",
       "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
       "rules": [{
         "type": "required_status_checks",
         "parameters": {
           "required_status_checks": [
             { "context": "verify" },
             { "context": "Analyze JavaScript and TypeScript" },
             { "context": "CodeQL" }
           ],
           "strict_required_status_checks_policy": true
         }
       }]
     }
     JSON
     ```

With both in place, arming a PR is one command:

```bash
gh pr merge <n> --auto --merge
```

GitHub then merges it itself once the required checks pass, and records an
`auto_merge_enabled` event on the timeline.

## How merges happen until then

Explicitly, and only after `verify` is green:

1. Pull request opened from a feature branch.
2. `verify` runs on real browsers, alongside CodeQL and the Vercel preview.
3. The merge is performed with `gh pr merge <n> --merge` **after** the run
   reports success.
4. `security.yml` re-runs on `main`; Vercel promotes the commit to production.

## Checking it yourself

```bash
# Repository settings
gh api repos/AdamX67/SnakeByte \
  --jq '{auto_merge: .allow_auto_merge, required: .required_status_checks}'

# Is main actually gated?
gh api repos/AdamX67/SnakeByte/branches/main \
  --jq '.protection.required_status_checks'

# Did auto-merge ever arm on a given PR?
gh api repos/AdamX67/SnakeByte/issues/<n>/timeline \
  --jq '.[] | select(.event=="auto_merge_enabled")'
```

The last command prints nothing for every PR up to #26.
