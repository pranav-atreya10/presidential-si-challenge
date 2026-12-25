"""Check containment and care in a simulated first-match firewall policy."""

import argparse
from collections import defaultdict, deque
import json

from z3 import And, BoolVal, If, Int, SolverFor, sat, simplify, unsat

from engine.hospital import Assessment, load_hospital, require, validate_hospital, validate_rules


def check(hospital, new_rules=()):
    """Check rules placed ahead of the original policy without changing it."""
    validate_hospital(hospital)
    new_ids = validate_rules(new_rules, hospital["zones"], "new_rules")
    require(
        new_ids.isdisjoint(rule["id"] for rule in hospital["rules"]),
        "new_rules", "IDs that differ from the original rules",
    )
    groups = defaultdict(list)
    for rule in (*new_rules, *hospital["rules"]):
        groups[rule["from"], rule["to"]].append(rule)

    port = Int("port")
    solver = SolverFor("QF_LIA")
    solver.add(port >= 1, port <= 65535)
    allowed = {}
    neighbors = defaultdict(list)
    for pair, rules in sorted(groups.items()):
        accepts = BoolVal(False)
        for rule in reversed(rules):
            low, high = rule["ports"]
            accepts = If(And(port >= low, port <= high), rule["action"] == "allow", accepts)
        allowed[pair] = simplify(accepts)
        status = solver.check(allowed[pair])
        if status == sat:
            source, target = pair
            neighbors[source].append(target)
        elif status != unsat:
            raise RuntimeError(f"Z3 could not decide policy for {pair}: {solver.reason_unknown()}")

    start = hospital["infected"]
    paths = {start: (start,)}
    pending = deque([start])
    while pending:
        source = pending.popleft()
        for target in neighbors[source]:
            if target not in paths:
                paths[target] = (*paths[source], target)
                pending.append(target)

    broken = []
    for service in hospital["must_work"]:
        accepts = allowed.get((service["from"], service["to"]), BoolVal(False))
        status = solver.check(accepts, port == service["port"])
        if status == unsat:
            broken.append(service["name"])
        elif status != sat:
            raise RuntimeError(f"Z3 could not decide {service['name']}: {solver.reason_unknown()}")

    return Assessment(
        tuple(paths[zone] for zone in sorted(set(hospital["protect"])) if zone in paths),
        tuple(broken),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hospital")
    args = parser.parse_args()
    try:
        result = check(load_hospital(args.hospital))
    except (RuntimeError, ValueError) as error:
        parser.error(str(error))
    print(json.dumps(result.replay_fields(), indent=2))
    return 0 if result.passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
