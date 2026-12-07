# CQU faculty daily visit

GitHub-hosted Chromium visits https://faculty.cqu.edu.cn/yaoyao/zh_CN/index.htm and uses the page's normal heart button when eligible. No local computer, SerpApi key or university login is required.

## Schedule and retries

- Beijing time 09:17, 13:17, 18:17 and 23:47. GitHub may delay scheduled jobs.
- A verified run on the same Beijing date makes subsequent slots skip.
- The website uses a rolling 24-hour praise cookie. The task retains equivalent cooldown state; it does not clear that restriction to obtain another like.
- Navigation or connection failure before submission can be retried at a later slot.
- Before sending the praise request, the task must persist a pending attempt in the dedicated `cqu-faculty-visit-state` branch. If persistence fails, no like is sent.
- If a submitted request times out or its outcome cannot be verified, subsequent attempts respect the cooldown. There is no automatic second submission just because the response was lost.
- A late successful retry can push the next eligible like into a later slot the following day. This is daily checking, not a guarantee of one additional like on every calendar date.

## Verification and records

The task observes the button's update response and reads the server counter again. The page's immediate visual increment alone is not treated as confirmation. The total can also change because of other visitors, so it is not an exclusive attribution of the count change.

Only non-sensitive timestamps, status and counts are stored in the dedicated state branch. No login cookies or tokens are written there. The temporary `GITHUB_TOKEN` is used only for GitHub state storage; it is never sent to the university site.

Read the run's **Summary** and logs under **Actions → CQU Faculty Daily Visit**. Failures produce failed runs and use the account's existing GitHub Actions notification preferences. If all daily slots fail before submission, the next day's first slot tries again. No workflow can guarantee delivery while GitHub or the university site is unavailable.

## Manual runs

Use **Run workflow**. Leave `dry_run` unchecked for a normal guarded visit. Check it to test cloud access and read the count without clicking or updating state.

The `initialize_state` option is for the one-time installation step only. It creates or checks the state branch without visiting the homepage. Routine runs fail if that branch later disappears; do not reinitialize missing history within an existing cooldown.

Source edits and pull requests run offline tests only. Scheduled runs and manual dispatch execute the visit. An existing state branch with missing or invalid data stops the task instead of silently resetting the cooldown.
