# AutoPatch simulation engine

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
