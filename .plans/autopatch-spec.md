# AutoPatch: project spec

**Team:** Pranav (`pranav-atreya10`) and Atharv (`BurTheBear`)
**Contest:** 2027 Presidential SI Challenge, High School, Trailblazer Track
**Due:** Monday, Dec 28, 2026, 5:00 PM ET, uploaded by the Team Leader
**Our own deadline:** finished version to the Team Leader on Sunday night, Dec 27

> **Check the date today.** The guidebook PDF says Dec 23. The official FAQ now says Dec 28 [1]. Ask the Team Leader to confirm it in the portal.

---

## 1. The idea

**One sentence:** When a hacker gets into a hospital's network, AutoPatch works out how to trap them, proves that patient care still works, and learns from every fix that failed.

**The problem.** To stop a hacker, a hospital has to cut connections. Cut too few and the hacker spreads. Cut too many and nurses lose patient charts. One study found that deaths among patients already in the hospital rise 34 to 38% when a ransomware attack starts [2].

**What AutoPatch does**

1. **Reads** the network map, the network rules, and a plain-English list of what must keep working.
2. **Finds** every path the hacker could take.
3. **Suggests** a fix, using AI.
4. **Checks** the fix with math. Is the hacker trapped? Does all patient care still work?
5. **Tries again** if the check fails, using the exact reason it failed.
6. **Learns.** It saves a lesson, and keeps it only if its test score goes up.

**Two modes, one engine**

| Mode | Where the bad guy starts | What it is for |
|---|---|---|
| **Attack** (main demo) | A machine that is already hacked | Trap the hacker now |
| **Checkup** (short demo) | Outside, such as guest Wi-Fi | Find and fix weak spots early |

### Words to know

- **Zone:** a group of machines, such as "nurse station."
- **Network rule:** says which zone can talk to which. A **port** is like a numbered door on a machine.
- **Must-work list:** the connections patient care needs.
- **Z3:** a free math tool. It checks every possible case instead of trying a few examples.

---

## 2. Why it is new (15 points, and the first tie-breaker)

Similar tools exist. We say so ourselves, before a judge does.

| Already exists | What it does | What we do differently |
|---|---|---|
| CloudFix [3] | AI fixes cloud permission rules, math checks them | We handle an attack in progress across a whole network |
| PACE [4] | AI writes firewall rules, math checks them | We protect a list of patient-care needs |
| Network repair agents [5] | AI repairs broken network settings using a checker | We trap a hacker, and keep what we learn |
| AIxCC and code patchers | Find and fix bugs in code | We do not touch code |
| Hospital isolation products [6] | Cut off hacked machines | We prove care still works before cutting |

**Our claim:** "We did not find another system that combines these three things: trapping a live attacker, proving patient care keeps running, and learning only from lessons that pass a test."

This came from a quick search. Job P7 is the real search. **If P7 finds the same thing, change the claim.**

### Do not say these

| Do not say | Why | Say this |
|---|---|---|
| "Nobody has built this" | CloudFix and others exist | The claim above |
| "100% accurate" | The math checks our model of the network, not a real hospital | "Every accepted fix passed the check on our model" |
| "Causes over 80% of breaches" | We have no source for it | A number from section 11 |
| "It retrains itself" | The AI model never changes. Its notes and instructions do | "It improves its own instructions and lessons" |
| "Used by hospitals" | It is a simulation | "Tested on made-up hospital networks" |

---

## 3. What we are building

**M = must have. S = should have.** Do every M before any S.

### Engine

| ID | Level | Requirement | Done when |
|---|---|---|---|
| E1 | M | Load a hospital from one JSON file (section 5) | The sample file loads. A broken file gives a clear error |
| E2 | M | Find every zone the hacker can reach, including through other zones | Finds all 3 paths in the sample |
| E3 | M | Check a fix: hacker trapped **and** all must-work items pass | All 4 results in section 5 match |
| E4 | M | Say why a fix failed, with the exact path or broken service | Every failure names one |
| E5 | M | AI suggests a fix as new rules, up to 5 tries | Solves the sample with no human help |
| E6 | M | If no safe fix is found, stop and ask a person | Never outputs a fix that failed the check |
| E7 | M | Save every step to a run file | The website can replay it |
| E8 | M | A second, simpler checker that tests ports one at a time | Agrees with the main checker on 200 small networks |
| E9 | S | Turn plain-English hospital notes into a must-work list | A person confirms the list before it is used |

### Learning

| ID | Level | Requirement | Done when |
|---|---|---|---|
| L1 | M | After a failure, write one short lesson | Lessons are saved in a file people can read |
| L2 | M | Keep a lesson only if the score on the **gate set** goes up | The log shows kept and rejected lessons |
| L3 | S | Rewrite its own instructions, with the same gate. Three rounds | Each version is saved with its score |
| L4 | M | It can never change the checker, the tests, or the approval rule | Those files are read-only to it, and a test proves it |

### Approval (depends on the risk)

This is a plain rule in code. The AI does not decide its own risk level.

| Situation | What happens |
|---|---|
| Fix passes and touches no zone used for patient care | Applied automatically, with an undo button |
| Fix passes but touches a patient-care zone | Waits for a person to approve |
| No safe fix found | A person decides, and sees the best tries and why they failed |

### Website

| ID | Level | Requirement | Done when |
|---|---|---|---|
| W1 | M | 3D hospital map: zones, machines, glowing connections | Runs smoothly on a normal laptop |
| W2 | M | Red spreads along the hacker's real path from the run file | Matches the engine's path exactly |
| W3 | M | Side panel shows each try and why it failed | A non-technical person can follow it |
| W4 | M | Moment of success: wall goes up, care lines stay green | Clear without sound |
| W5 | M | Approve and undo buttons | Follow the approval rule above |
| W6 | M | "Replay of a real saved run" label | Always visible |
| W7 | M | Public link with no password | Opens on a phone, a laptop, and in a private window |
| W8 | S | Results page with the learning chart | Uses the real results file |
| W9 | S | Reduced-motion version, plus a flat map if 3D fails | Both tested |

**Look:** Palantir-style dark mode. Near-black background, thin lines, small technical text, one cool accent color. **Red is only for danger. Green is only for working care.** Use Three.js for 3D. Do not use Palantir's name or logo.

### Not building

- Any connection to a real network or hospital
- Any real patient data
- Real attack tools. The "hacker" is only a moving dot in a simulation
- Accounts, logins, or a phone app

---

## 4. How the parts connect

```
hospital file -> CHECKER finds paths -> AI suggests a fix -> CHECKER tests it
                                             ^                    |
                                             |---- failed: why ---|
                                                                  |
                                    passed -> approval rule -> run file -> website
failed tries -> new lesson -> gate test -> keep it or throw it away
```

| Part | Tool |
|---|---|
| Engine and learning | Python, Z3 |
| AI brain | A free model on Atharv's 64 GB Mac, run with Ollama |
| Website | Next.js, TypeScript, Three.js, hosted on Vercel |

**AI model:** try `qwen4:35b-a3b` first. December 2026 guides recommend it for 64 GB Macs [7]. The backup is `qwen3.8:27b`. We have not tested either, so job A1 checks this first.

**Folders**

```
/engine    Atharv
/web       Pranav
/data      Pranav makes the hospitals
/shared    file formats. Both must agree before a change
/runs      saved runs
/paper     both
```

---

## 5. The shared file format

**Agree on this first.** It lets both people work without waiting for each other.

### Hospital file: `/data/sample.json`

Rules are read from top to bottom. The first match wins. Anything not listed is blocked.

```json
{
  "id": "sample",
  "mode": "attack",
  "zones": ["guest_wifi", "front_desk", "nurse_station", "chart_server", "med_pump", "backup"],
  "rules": [
    {"id": "r1", "from": "front_desk", "to": "nurse_station", "ports": [1, 65535], "action": "allow"},
    {"id": "r2", "from": "nurse_station", "to": "chart_server", "ports": [443, 443], "action": "allow"},
    {"id": "r3", "from": "nurse_station", "to": "med_pump", "ports": [8443, 8443], "action": "allow"},
    {"id": "r4", "from": "chart_server", "to": "backup", "ports": [1, 65535], "action": "allow"},
    {"id": "r5", "from": "front_desk", "to": "chart_server", "ports": [443, 3389], "action": "allow"}
  ],
  "must_work": [
    {"name": "Nurses open patient charts", "from": "nurse_station", "to": "chart_server", "port": 443},
    {"name": "Nurses control medicine pumps", "from": "nurse_station", "to": "med_pump", "port": 8443}
  ],
  "infected": "front_desk",
  "protect": ["chart_server", "med_pump", "backup"]
}
```

### The four results the checker must give

These were tested with Z3 while writing this spec. They are also the demo story.

| Try | Fix | Hacker trapped? | Care works? | Result |
|---|---|---|---|---|
| 0 | Nothing | No, 3 paths | Yes | Fail |
| 1 | Block front desk to charts | No, gets in through the nurse station | Yes | Fail |
| 2 | Also block nurses from charts and pumps | Yes | **No, both services break** | Fail |
| 3 | Block front desk to charts **and** to the nurse station | Yes | Yes | **Pass** |

### Run file: `/runs/<id>.json`

```json
{
  "hospital": "sample",
  "model": "name of the AI model",
  "instructions_version": 1,
  "lessons_used": ["L-004"],
  "tries": [
    {
      "n": 1,
      "new_rules": [],
      "why": "The AI's short reason",
      "trapped": false,
      "care_ok": true,
      "hacker_paths": [["front_desk", "nurse_station", "chart_server"]],
      "broken_care": [],
      "seconds": 0
    }
  ],
  "result": "passed | no_safe_fix",
  "approval": "auto | needs_person"
}
```

---

## 6. Work split

Both people get 2 large, 3 medium, and 2 small jobs. Both build part of the AI, write half the paper, and talk for half the video.

**Why this split:** in the PyroBot repo, Atharv's folder is AI model training and testing in Python. Pranav's work is the website, iPhone app, and design. Codex is on Atharv's side, which fits the backend. This is based on the one Atharv repo we could see, so swap jobs if it feels wrong.

### Atharv: the brain

| Job | Size | What | Covers |
|---|---|---|---|
| A1 | S | Get the AI model running. Time 5 test fixes | |
| A2 | **L** | Checker, plus the simple second checker | E1-E4, E8 |
| A3 | **L** | AI fixer with retries and run files | E5-E7 |
| A4 | M | Lessons and the gate | L1, L2, L4 |
| A5 | M | Rewrites its own instructions | L3 |
| A6 | S | Approval rule | Approval table |
| A7 | M | Run all tests and save the results | Section 7 |

**Tools:** Codex for A2, A3, and A7. Claude Code for A4 and A5. Have each tool review the other's checker code.

### Pranav: the hospital and the experience

| Job | Size | What | Covers |
|---|---|---|---|
| P1 | S | Website setup, dark theme, public link | W6, W7 |
| P2 | **L** | 3D hospital map | W1, W9 |
| P3 | **L** | Replay: hacker spread, tries, AI log, success moment | W2-W4 |
| P4 | M | Hospital generator that makes the 80 test hospitals | Section 7 |
| P5 | M | AI that reads plain-English notes into a must-work list | E9 |
| P6 | S | Approve and undo buttons, results page | W5, W8 |
| P7 | M | Search for similar projects, collect sources | Section 2 |

**Tools:** Claude Code. For P5, write and test it on a small model, then Atharv runs it on his Mac.

**Keep the test honest:** Pranav makes the 30 final-exam hospitals and does not show them to Atharv until the final run.

### Rules for working together

- Work on your own branch. Open a pull request, and the other person tries it before merging.
- Only edit your own folders. Ask before changing `/shared`.
- Commit often. The history shows that both people did real work.
- Before merging, explain in one sentence what the code does. Judges ask questions live at regionals.
- Keep a shared log of problems, fixes, and AI tools used. The paper needs it.

---

## 7. Testing: how we prove it works (20 points)

**80 made-up hospitals**

| Set | Count | Used for |
|---|---|---|
| Practice | 30 | Making mistakes and writing lessons |
| Gate | 20 | Deciding whether to keep a lesson |
| Final exam | 30 | Used **once**, at the end |

Include some hospitals with no safe fix. The right answer there is to stop and ask a person.

**Compare five versions on the final exam**

| Version | Question it answers |
|---|---|
| 1. Unplug the hacked zone | Is the simple way good enough? |
| 2. Math only, no AI | Do we need AI at all? |
| 3. AI, no learning | Starting point |
| 4. AI + lessons | Does learning help? |
| 5. AI + lessons + own instructions | Does the second kind of learning help more? |

**Measure:** safe fixes found, fixed on the first try, average tries, seconds, and care services broken.

**Report the real numbers, even if they are bad.** If learning does not help, say so and explain why.

> **The hardest judge question: "Why use AI if math can find the fix?"**
> On small networks, math alone may win. That is why we test version 2. AI's job is to read messy human notes, suggest fixes people can understand, and learn. Math's job is to never let a bad fix through. If the results do not support this, change the answer.

---

## 8. Schedule

| Day | Atharv | Pranav | Finished by night |
|---|---|---|---|
| **Thu 24** | A1 | P1 | Date confirmed, section 5 agreed, website link live |
| **Fri 25** | A2, start A3 | P4, start P2 | Checker gives the 4 right results. Practice hospitals ready |
| **Sat 26** | Finish A3, A4, A6 | Finish P2, P3 | One real run plays on the website. Learning runs overnight |
| **Sun 27** | A5, A7 | P5, P6, P7 | Final exam by 2 PM. Video by 6 PM. Paper to Team Leader by 9 PM |
| **Mon 28** | Fix small mistakes | Test every link | **Uploaded by noon** |

**No new features after 2 PM Sunday.** Write paper notes every day, not all on Sunday.

**If you fall behind, cut in this order:**

1. P5, the notes reader. Type the must-work list by hand
2. A5, rewriting its own instructions
3. Checkup mode in the demo
4. The results page. Put the chart in the paper only

**Never cut:** the checker, the retry loop, lessons with the gate, the final exam, or the map replay.

---

## 9. The paper

One PDF. A title page plus **10 pages at most**. Text **12-point or larger**. Under **30 MB**.

| Section | Pages | Writer |
|---|---|---|
| Title page: project name, names, schools, grades, Team Leader's school, video link | - | Pranav |
| Summary | 1 | Both |
| Objective | 1 | Pranav |
| Solution | 2.5 | Atharv |
| Safety | 1 | Atharv |
| Research supporting the novel approach | 1.5 | Pranav |
| Learning achievements | 1.5 | Each writes their own part |
| Next steps | 0.5 | Pranav |
| References and thanks | 1 | Atharv |

**Must include**

- **Every AI tool used**, including Claude Code and Codex. Not telling them can get the team disqualified [1].
- How the Team Leader helped. He needs to have really helped, so ask him to watch the demo and give feedback. That also gives you one real tester.
- How you checked the AI's answers, and how accurate they were.
- What you each learned, in your own words.

**Safety section points:** made-up data only, the AI runs on our own computer, a person approves risky fixes, undo, the AI cannot change its own checker, and the math only covers our model.

---

## 10. The video

**4:00 at most.** Judges stop watching there. Under 300 MB, filmed sideways, link opens with no password. Aim for 3:45.

| Time | What | Who |
|---|---|---|
| 0:00-0:25 | A hacker is in the hospital. Unplug everything and nurses lose the charts | Pranav |
| 0:25-0:50 | The problem across the country, with one strong number | Pranav |
| 0:50-1:50 | Live map: try 1 fails, try 2 breaks care, try 3 passes | Pranav |
| 1:50-2:40 | How the AI and the math check work together | Atharv |
| 2:40-3:15 | How it learns, with the real results chart | Atharv |
| 3:15-3:35 | Safety, and what it cannot do | Atharv |
| 3:35-3:45 | Closing line | Both |

The guidebook also asks for something that is not in the paper. Show a funny or surprising AI failure from building it.

**Do not edit the video, paper, or website after the deadline.** The FAQ says changing parts after the deadline can disqualify a team [1].

---

## 11. Sources to start with

Open and read each one before citing it.

1. Official FAQ: https://orise.orau.gov/si-challenge/resources/faq.html
2. Neprash, McGlave, Nikpay (2026), hospital ransomware and deaths: https://www.aeaweb.org/doi/10.1257/pol.20240594
3. CloudFix: https://arxiv.org/abs/2512.09957
4. PACE: https://web.njit.edu/~zy8/assets/pdf/SamDaliri2025.pdf
5. Agentic network repair: https://arxiv.org/abs/2606.06212
6. Example of hospital isolation products: https://www.elisity.com/blog/preventing-ransomware-through-microsegmentation-2025-guide-to-zero-trust-network-defense
7. AI models for 64 GB Macs: https://opensourcemac.org/local-ai/best-ollama-models/
8. 410 healthcare ransomware attacks worldwide in early 2026: https://www.comparitech.com/news/healthcare-ransomware-roundup-h1-2026-stats-on-attacks-ransoms-and-data-breaches/
9. 65 cyberattacks that disrupted U.S. patient care since 2022: https://healthexec.com/topics/health-it/cybersecurity/cyberattacks-hospitals-have-disrupted-patient-care-65-times-2022-report-reveals

**Also search for in P7:** AutoCedar, RAISE, Restricter, Sentinel-Mesh, "attack containment SMT," "verified incident response," and "self-improving security agent."

---

## 12. Biggest risks

| Risk | Plan |
|---|---|
| The Dec 28 date is wrong for us | Team Leader checks the portal today |
| Team Leader is busy on Dec 28 | Ask today. Send a finished version Sunday night |
| The free AI is too weak | Try the backup model. Then make hospitals smaller, 6 to 10 zones |
| Tests take too long | Time 5 on Thursday. If needed, use fewer hospitals and say so |
| 3D takes all of Pranav's time | Get a plain map working with real data first, then make it look cool |
| Someone already built this | P7 looks early. Change the claim, not the whole project |

---

## 13. First prompts to paste

**Atharv, into Codex:**

> Read `.plans/autopatch-spec.md`. Do job A2 only. In `/engine`, build a Python checker that uses Z3 and the file format in section 5. Write tests first for the four results in section 5. Then build the simple second checker (E8) without using Z3 or sharing code with the first one. Compare them on 200 random small networks. Do not build the AI part. Explain each file to me in simple words.

**Pranav, into Claude Code:**

> Read `.plans/autopatch-spec.md`. Do job P1, then make a plain first version of P2. In `/web`, set up Next.js with TypeScript and the dark theme in section 3. Load `/data/sample.json` and draw its zones and connections as a simple Three.js map. Use real data from the file, not made-up shapes. Do not add effects yet. Show me a preview, then stop and ask what to change.

---

## 14. Final checklist

- [ ] Date confirmed by the Team Leader
- [ ] Trailblazer Track chosen in the portal
- [ ] PDF: 11 pages or fewer in total, 12-point text, under 30 MB
- [ ] Video: under 4:00, opens in a private window on 3 devices
- [ ] Website works with Atharv's Mac turned off
- [ ] Every number in the paper matches the results file
- [ ] Every source opened and read
- [ ] All AI tools listed
- [ ] Nothing from the "do not say" list
- [ ] Both people can explain the whole project
- [ ] Team Leader sends a screenshot of the finished upload
