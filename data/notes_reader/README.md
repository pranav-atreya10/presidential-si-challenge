# Notes reader (job P5, spec E9)

Hospital staff do not write network rules. They write notes like "nurses HAVE to get into the charts, port 443". The notes reader turns notes like that into a **must-work list**: the connections patient care needs.

It works in three steps:

1. **AI suggests.** A small AI model reads the notes and suggests items: a name, a "from" zone, a "to" zone, and a port.
2. **Code checks.** A strict validator, written in plain code (not AI), checks each item:
   - both zones must exist in the hospital file
   - the port must be a whole number from 1 to 65535
   - "from" and "to" must be different
   - no duplicates
   Bad items are moved to a "rejected" list, with the reason in plain words.
3. **A person confirms.** `confirm.py` shows each item and asks yes, no, or edit. Only then is a confirmed list saved.

It never writes into the hospital file by itself.

## Files

| File | What it does |
|---|---|
| `read_notes.py` | Asks the AI, runs the validator, saves a `.suggested.json` with `confirmed: false` |
| `confirm.py` | A person goes through each item: yes, no, or edit. Saves a `.confirmed.json` |
| `score.py` | Compares a suggested list with the right answer, to measure accuracy |
| `examples/sample-notes.txt` | Messy notes from a nurse manager for `data/sample.json` |
| `examples/sample-notes-tricky.txt` | Same, plus a "pharmacy robot" that is not a zone, and a repeated item |
| `examples/*.expected.json` | The right answer for each example. Used only for scoring |
| `examples/*.suggested.json` | **Real saved output** from `qwen2.5:1.5b` |
| `tests/` | 42 tests. They use a fake model, so they run without Ollama |

## How Atharv runs it on his Mac

You need Python 3 (no extra packages) and Ollama.

```bash
# 1. Start Ollama and get a model (once)
ollama serve                       # leave this running in its own window
ollama pull qwen2.5:1.5b           # or any model you already have

# 2. From the repo root, read the notes. Pick the model with --model,
#    or set it once with an env var:
export AUTOPATCH_NOTES_MODEL=qwen4:35b-a3b
python3 data/notes_reader/read_notes.py \
  --hospital data/sample.json \
  --notes data/notes_reader/examples/sample-notes.txt

# 3. See how close it got
python3 data/notes_reader/score.py \
  data/notes_reader/examples/sample-notes.suggested.json \
  data/notes_reader/examples/sample-notes.expected.json

# 4. A person confirms the list
python3 data/notes_reader/confirm.py data/notes_reader/examples/sample-notes.suggested.json

# Tests (no Ollama needed)
python3 -m unittest discover -s data/notes_reader/tests -v
```

The default model is `qwen2.5:1.5b` (about 1 GB). Ollama runs on your own computer at `http://localhost:11434`. Nothing goes to the internet or to a real network. Running it again saves over the `.suggested.json` file, so use `--out` to keep a copy.

## Real results (Dec 25, 2026, `qwen2.5:1.5b`, on a MacBook)

We report these as they came out, including the bad ones.

| Prompt | Example | Real items found | Extra wrong items | Validator caught |
|---|---|---|---|---|
| Version 1 | main | **0 of 2** (left out every port) | 0 | 2 items with no port |
| Version 1 | tricky | 2 of 2 | 0 | nothing; the model silently skipped the pharmacy robot |
| Version 2 (added one worked example) | main | **2 of 2** | 0 | nothing to catch |
| Version 2 | tricky | 2 of 2 | **1**: pharmacy robot as `chart_server -> med_pump :9100` | 1 duplicate |

What this shows:

- A small model can do the easy cases, but one prompt change moved it from 0 of 2 to 2 of 2. It is not reliable alone.
- On the tricky notes, the model did **not** write "pharmacy robot". It swapped in two real zones instead. Both zones exist, so the validator could not catch it. **Only the person-confirms step catches that kind of mistake.**
- Each run took 2 to 5 seconds. These are 2 small examples, not a real accuracy test. A bigger model on Atharv's Mac may do better. Run `score.py` and write down the real numbers.

## Why a person confirms

The must-work list decides what AutoPatch is never allowed to break. If the AI gets it wrong, AutoPatch could "prove" a fix is safe while it cuts off something patients need. The math check is only as good as this list.

So the AI only **suggests**. The validator throws out items that are clearly broken. A person who knows the hospital says yes, no, or edit to each item. The AI cannot mark its own list as confirmed, and it never edits the hospital file.

This is the "why use AI" answer from spec section 7: AI reads messy human notes. Code and a person make sure it did not get them wrong.
