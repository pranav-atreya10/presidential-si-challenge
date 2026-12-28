# AutoPatch simulation engine

AutoPatch checks containment and required service availability for simulated
networks. The hospital scenarios are the evaluated case study. A scenario
supplies its own zones, ordered rules, protected zones, and required services.
The existing `Hospital` and `must_work` names are retained for compatibility
with the browser and saved replays. The engine does not connect to live networks.

Run these commands from the repository root.

```sh
python3 -m venv engine/.venv
engine/.venv/bin/python -m pip install -r engine/requirements.txt
engine/.venv/bin/python -m unittest discover -s engine/tests -v
engine/.venv/bin/python -m engine.checker engine/tests/sample.json
```

The sample starts uncontained, so the last command prints the findings and exits
with status 1. The engine reads local JSON files and evaluates rules in memory.

- `hospital.py` validates the shared JSON and defines the result fields.
- `checker.py` uses Z3 to check whether each link allows any port and whether
  each required care connection allows its specific port. The checker reports
  a shortest path from the infected zone to each reachable protected zone.
- `reference.py` checks ports individually and computes the same findings
  independently.
- `tests/` covers the four demo outcomes and compares both implementations
  on 200 deterministic random networks.

Rules are directional. A new rule goes before the original rules, and the first
matching rule wins. Unlisted traffic is blocked. Both `deny` and the generator's
`block` mean the same thing. A must-work item is a direct connection. A simulated
compromise can cross several zones and can use a different port on each hop.

## Generate a replay with local Ollama

With Ollama running and a model already installed, run:

```sh
engine/.venv/bin/python -m engine.fixer engine/tests/sample.json \
  --model qwen3:4b --output runs/demo.json --max-tries 5
```

The fixer sends only a simulation and its findings to the local model, then
checks each proposal. The saved replay includes failed attempts and the
approval decision. A passing proposal that touches a care endpoint requires
human approval. The engine evaluates overlays in memory and leaves the
original hospital file available for simulation undo.

## Gate a lesson from a practice replay

```sh
engine/.venv/bin/python -m engine.learning runs/practice-01.json \
  --gate data/gate --model qwen3:4b --output runs/lessons.json
```

The log records scores before and after each candidate. Only a strict increase
keeps a lesson. The command defaults to one model attempt per hospital per
evaluation. Each evaluation runs all 20 gate cases.

## Test three revisions of the model guidance

```sh
engine/.venv/bin/python -m engine.guidance runs/lessons.json \
  --gate data/gate --output runs/guidance.json
```

This tests the starting guidance and three revisions on the same gate. It
saves each version and score. Only a strict improvement becomes the active
guidance. The model's text cannot edit the mandatory checker or approval rule.

## Run the evaluation

The practice benchmark defaults to the two local, model-free baselines.

```sh
engine/.venv/bin/python -m engine.evaluate data/practice --output runs/practice-baselines.json
```

On Pranav's computer, the team can run the five-way final benchmark once,
after preparing and freezing the lesson and guidance files.

```sh
engine/.venv/bin/python -m engine.evaluate data/final --suite final \
  --model qwen3:4b --lessons runs/lessons.json --guidance runs/guidance.json \
  --max-tries 5 --output runs/final-results.json
```

The report counts verified safe fixes and first-try successes, averages the
number of tries, sums elapsed seconds, and counts care services broken across
all checked proposals. A passing proposal that needs human approval still
counts as a safe fix in the simulation. Follow the team's rules for handling
the held-out cases and their results.
