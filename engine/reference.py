"""Independently check a validated simulation by testing ports one at a time."""

from engine.hospital import Assessment


def first_match(rules, port):
    for rule in rules:
        low, high = rule["ports"]
        if low <= port <= high:
            return rule["action"] == "allow"
    return False


def reference_check(hospital, new_rules=()):
    pairs = {}
    for rule in (*new_rules, *hospital["rules"]):
        pairs.setdefault((rule["from"], rule["to"]), []).append(rule)

    edges = set()
    for pair, rules in pairs.items():
        for rule in rules:
            if rule["action"] == "allow":
                low, high = rule["ports"]
                if any(first_match(rules, p) for p in range(low, high + 1)):
                    edges.add(pair)
                    break

    start = hospital["infected"]
    paths = {start: (start,)}
    frontier = [start]
    zones = sorted(hospital["zones"])
    while frontier:
        next_frontier = []
        for source in frontier:
            for target in zones:
                if target not in paths and (source, target) in edges:
                    paths[target] = paths[source] + (target,)
                    next_frontier.append(target)
        frontier = next_frontier

    broken = []
    for service in hospital["must_work"]:
        rules = pairs.get((service["from"], service["to"]), ())
        if not first_match(rules, service["port"]):
            broken.append(service["name"])

    return Assessment(
        tuple(paths[zone] for zone in sorted(set(hospital["protect"])) if zone in paths),
        tuple(broken),
    )
