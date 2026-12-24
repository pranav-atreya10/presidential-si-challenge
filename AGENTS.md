# AutoPatch: rules for AI coding agents

AutoPatch traps a hacker inside a simulated hospital network, proves patient care still works, and learns from failed fixes. It is a 2027 Presidential SI Challenge entry, due Monday, Dec 28, 2026, 5:00 PM ET.

**Read `.plans/autopatch-spec.md` before you start any job.** It has the requirements, job list (A1-A7, P1-P7), file formats, and schedule.

## Who owns what

| Person | GitHub | Jobs | Folders |
|---|---|---|---|
| Atharv | `BurTheBear` | A1-A7: checker, AI fixer, learning, tests | `/engine`, `/runs` |
| Pranav | `pranav-atreya10` | P1-P7: website, 3D map, hospitals, notes reader, research | `/web`, `/data` |
| Both | | | `/shared`, `/paper`, `.plans` |

- If you don't know who you are working for, ask.
- Only edit that person's folders. If a job needs a change in the other person's folder, stop and say so.
- Do not change the file formats in section 5 of the spec, or anything in `/shared`, until your user says the other person agreed.

## Working at the same time

1. Before each job, pull the latest `main` and make a new branch named after the job, such as `p2-hospital-map` or `a2-checker`.
2. Do one job per branch. Keep changes small.
3. When the job works, commit, push, and open a pull request. In simple words, say what changed and how to try it.
4. The other person tries it, then merges it. Do not merge it yourself, push to `main`, or force-push unless your user asks.
5. Aim to merge at least twice a day.
6. If two agents run at once, each needs its own branch and its own folder copy (a git worktree).
7. If there is a merge conflict in the other person's files, stop and ask. Do not guess.

Both people have a short call around noon and at night: what is done, what is next, what is stuck.

## Never do these

- **Never commit passwords, API keys, or `.env` files.** This repo is public.
- **Never commit or push the 30 final-exam hospitals before the final run.** They stay on Pranav's laptop. If you are working for Atharv, do not look for them or ask to see them.
- Never use the final exam for practice, lessons, or tuning. It is used once.
- Never let AutoPatch's own AI edit the checker, the tests, or the approval rule.
- Never weaken a test or make up a result to get a pass. Report real numbers, even bad ones.
- Never connect to a real network, use real patient data, or write real attack tools. Everything is simulated.
- Never use the claims on the "Do not say these" list in section 2 of the spec.

## How to work with us

- Explain things in short, simple words. We are not very technical, and judges will ask us how it works.
- If a request is vague, ask before building.
- After each job, explain in one or two sentences what the code does.
- Test before you say something is done, and say what you tested.
- Do "must have" items before "should have" items.
- No new features after 2 PM on Sunday, Dec 27.
