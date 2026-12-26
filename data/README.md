# /data: made-up hospitals (owner: Pranav)

All hospitals here are made up. None is a real hospital or real patient data.

| File or folder | What it is |
|---|---|
| `sample.json` | The demo hospital from spec section 5 |
| `practice/` | 30 hospitals. Use them to make mistakes and write lessons |
| `gate/` | 20 hospitals. Use them to decide whether to keep a lesson |
| `final/` | 30 final-exam hospitals. **Git ignores this folder. It stays on Pranav's laptop until the final run** |
| `*/answers.json` | For each hospital: does a safe fix exist? |
| `generator/` | The program that makes them |

Every hospital uses the format in spec section 5. Each one has 6 to 10 zones.
At the start, patient care works and the hacker can reach patient data.

About 1 in 5 hospitals has **no safe fix**. In those, the hacker is inside a
zone that patient care needs, such as the nurse station. The right answer is
to stop and ask a person.

## Make them again

From the repo root:

```
python3 data/generator/make_hospitals.py practice
python3 data/generator/make_hospitals.py gate
python3 data/generator/make_hospitals.py final   # Pranav only, once
python3 -m unittest discover -s data/generator/tests -v
```

Practice and gate use fixed seeds, so they come out the same every time.
The final exam uses a random secret seed. The program refuses to make it if
git does not ignore `data/final/`, or if a final exam already exists.

## How the program knows if a safe fix exists

The smallest network that keeps care working allows only the must-work
connections and blocks everything else. If the hacker still reaches patient
data through those connections, no fix can work. If not, that network is a
safe fix. This is a quick label for the test sets. It is not the real checker.
Atharv's Z3 checker (job A2) is the real checker.
