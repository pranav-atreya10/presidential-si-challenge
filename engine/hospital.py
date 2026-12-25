"""Read and validate the shared hospital JSON format."""

from dataclasses import dataclass
import json
from pathlib import Path


@dataclass(frozen=True)
class Assessment:
    hacker_paths: tuple[tuple[str, ...], ...]
    broken_care: tuple[str, ...]

    @property
    def trapped(self):
        return not self.hacker_paths

    @property
    def care_ok(self):
        return not self.broken_care

    @property
    def passed(self):
        return self.trapped and self.care_ok

    def replay_fields(self):
        return {
            "trapped": self.trapped,
            "care_ok": self.care_ok,
            "hacker_paths": [list(path) for path in self.hacker_paths],
            "broken_care": list(self.broken_care),
        }


def require(condition, field, expected):
    if not condition:
        raise ValueError(f"{field}: expected {expected}")


def is_name(value):
    return isinstance(value, str) and bool(value.strip())


def is_port(value):
    return type(value) is int and 1 <= value <= 65535


def validate_connections(rows, zones, field):
    require(isinstance(rows, (list, tuple)), field, "an array")
    for index, row in enumerate(rows):
        label = f"{field}[{index}]"
        require(isinstance(row, dict), label, "an object")
        for endpoint in ("from", "to"):
            require(row.get(endpoint) in zones, f"{label}.{endpoint}", "a known zone")
        yield row, label


def validate_rules(rules, zones, field="rules"):
    seen = set()
    for rule, label in validate_connections(rules, zones, field):
        name = rule.get("id")
        require(is_name(name) and name not in seen, f"{label}.id", "a unique nonempty string")
        seen.add(name)
        ports = rule.get("ports")
        require(
            isinstance(ports, list) and len(ports) == 2
            and all(is_port(port) for port in ports) and ports[0] <= ports[1],
            f"{label}.ports", "an inclusive port range [low, high] within 1–65535",
        )
        require(rule.get("action") in ("allow", "deny", "block"), f"{label}.action", "allow, deny, or block")
    return seen


def validate_hospital(hospital):
    require(isinstance(hospital, dict), "hospital", "an object")
    require(is_name(hospital.get("id")), "id", "a nonempty string")
    require(hospital.get("mode") in ("attack", "checkup"), "mode", "attack or checkup")
    zones = hospital.get("zones")
    require(isinstance(zones, list) and zones and all(map(is_name, zones)), "zones", "a nonempty array of names")
    require(len(zones) == len(set(zones)), "zones", "unique zone names")
    require(hospital.get("infected") in zones, "infected", "a known zone")
    protect = hospital.get("protect")
    require(isinstance(protect, list) and all(zone in zones for zone in protect), "protect", "an array of known zones")
    validate_rules(hospital.get("rules"), zones)
    for service, label in validate_connections(hospital.get("must_work"), zones, "must_work"):
        require(is_name(service.get("name")), f"{label}.name", "a nonempty string")
        require(is_port(service.get("port")), f"{label}.port", "an integer from 1 to 65535")
    return hospital


def load_hospital(path):
    try:
        hospital = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise ValueError(f"Could not read hospital JSON {path}: {error}") from error
    try:
        return validate_hospital(hospital)
    except ValueError as error:
        raise ValueError(f"{path}: {error}") from error
