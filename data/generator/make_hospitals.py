"""Make the made-up test hospitals for AutoPatch (job P4, spec section 7).

Usage (from the repo root):
    python3 data/generator/make_hospitals.py practice   # 30 files -> data/practice/
    python3 data/generator/make_hospitals.py gate       # 20 files -> data/gate/
    python3 data/generator/make_hospitals.py final      # 30 files -> data/final/ (git ignores it)

Every file uses the hospital format in spec section 5. Each set folder also
gets an answers.json file: for each hospital, does a safe fix exist?
About 1 in 5 hospitals has no safe fix. There the right answer is
"stop and ask a person".

Practice and gate use fixed seeds, so anyone can make the same files again.
The final exam uses a random seed, and the files go only to data/final/,
which git ignores. Never commit or share the final exam before the final run.
"""

from __future__ import annotations

import argparse
import json
import random
import secrets
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import network  # noqa: E402

DATA = Path(__file__).resolve().parent.parent

SETS = {
    #         count  no-fix  seed (None = random, secret)
    "practice": (30, 6, 1001),
    "gate": (20, 4, 2002),
    "final": (30, 6, None),
}

MIN_ZONES, MAX_ZONES = 6, 10

# Zones that hold patient data or run patient care. The hacker must not reach them.
PROTECTED = {
    "chart_server", "med_pump", "backup", "pharmacy_db",
    "imaging_server", "lab_results_db", "icu_monitors",
}
# Zones with no patient data. A hacker usually gets in here first.
ORDINARY = [
    "front_desk", "billing", "hr_office", "printer_room",
    "email_server", "it_admin", "badge_system", "cafeteria_kiosk",
]
# Ways in from outside, used for checkup mode.
OUTSIDE = ["guest_wifi", "vendor_vpn"]

# Must-work services: (from, to, port, plain-English name).
SERVICES = [
    ("nurse_station", "chart_server", 443, "Nurses open patient charts"),
    ("nurse_station", "med_pump", 8443, "Nurses control medicine pumps"),
    ("nurse_station", "pharmacy_db", 1433, "Nurses check prescriptions"),
    ("er_desk", "chart_server", 443, "ER staff open patient charts"),
    ("lab", "lab_results_db", 5432, "Lab saves test results"),
    ("lab", "chart_server", 443, "Lab sends results to patient charts"),
    ("radiology", "imaging_server", 104, "Radiology saves scans"),
    ("pharmacy", "pharmacy_db", 1433, "Pharmacy checks prescriptions"),
    ("icu_station", "icu_monitors", 2575, "ICU staff watch patient monitors"),
    ("surgery_suite", "imaging_server", 104, "Surgeons view scans"),
    ("chart_server", "backup", 873, "Patient charts copy to backup"),
]

# Ports that show up in decoy rules, so rules look like a real network.
COMMON_PORTS = [22, 25, 53, 80, 104, 443, 445, 873, 1433, 2575, 3389, 5432, 8080, 8443]


def port_range(rng: random.Random, must_include: int | None = None) -> list[int]:
    """A port range. Sometimes exact, sometimes wide, like real messy rules."""
    kind = rng.random()
    if must_include is not None:
        if kind < 0.5:
            return [must_include, must_include]
        if kind < 0.8:
            lo = max(1, must_include - rng.randint(0, 400))
            return [lo, min(65535, must_include + rng.randint(0, 400))]
        return [1, 65535]
    if kind < 0.35:
        p = rng.choice(COMMON_PORTS)
        return [p, p]
    if kind < 0.7:
        lo = rng.choice(COMMON_PORTS)
        return [lo, min(65535, lo + rng.randint(1, 3000))]
    return [1, 65535]


def build_one(rng: random.Random, want_fix: bool) -> dict | None:
    """Try to make one hospital. Return None if this try did not work out."""
    n_zones = rng.randint(MIN_ZONES, MAX_ZONES)
    checkup = want_fix and rng.random() < 0.15

    services = rng.sample(SERVICES, rng.randint(2, 4))
    zones: list[str] = []
    for frm, to, _, _ in services:
        for z in (frm, to):
            if z not in zones:
                zones.append(z)

    if want_fix:
        infected = rng.choice(OUTSIDE if checkup else ORDINARY)
    else:
        # No safe fix: the hacker is inside a zone that patient care needs.
        # It still must reach patient data to give care, so it cannot be trapped.
        sources = [frm for frm, to, _, _ in services if to in PROTECTED]
        if not sources:
            return None
        infected = rng.choice(sources)

    if infected not in zones:
        zones.append(infected)
    filler = [z for z in ORDINARY + OUTSIDE if z not in zones]
    rng.shuffle(filler)
    while len(zones) < n_zones and filler:
        zones.append(filler.pop())
    if len(zones) > MAX_ZONES or len(zones) < MIN_ZONES:
        return None
    rng.shuffle(zones)

    protect = [z for z in zones if z in PROTECTED]
    if not protect:
        return None

    rules: list[dict] = []

    def add(frm: str, to: str, ports: list[int], action: str = "allow") -> None:
        rules.append({"from": frm, "to": to, "ports": ports, "action": action})

    # 1. Rules that let patient care work.
    for frm, to, port, _ in services:
        add(frm, to, port_range(rng, port))

    # 2. A path for the hacker: hacked zone -> 0 to 2 middle zones -> patient data.
    middles = [z for z in zones if z not in (infected,) and z not in PROTECTED]
    rng.shuffle(middles)
    path = [infected] + middles[: rng.randint(0, 2)] + [rng.choice(protect)]
    for a, b in zip(path, path[1:]):
        add(a, b, port_range(rng))

    # 3. Extra allowed connections, like a real untidy network.
    for _ in range(rng.randint(len(zones) // 2, len(zones))):
        a, b = rng.sample(zones, 2)
        add(a, b, port_range(rng))

    # 4. A few block rules in front, so "first match wins" matters.
    for _ in range(rng.randint(0, 2)):
        a, b = rng.sample(zones, 2)
        p = rng.choice(COMMON_PORTS)
        rules.insert(rng.randint(0, len(rules)), {"from": a, "to": b, "ports": [p, p], "action": "block"})

    # Remove exact duplicates, keep the first one.
    seen: set[tuple] = set()
    unique = []
    for r in rules:
        key = (r["from"], r["to"], tuple(r["ports"]), r["action"])
        if key not in seen:
            seen.add(key)
            unique.append(r)

    hospital = {
        "id": "",
        "mode": "checkup" if checkup else "attack",
        "zones": zones,
        "rules": [{"id": f"r{i + 1}", **r} for i, r in enumerate(unique)],
        "must_work": [{"name": name, "from": f, "to": t, "port": p} for f, t, p, name in services],
        "infected": infected,
        "protect": protect,
    }

    # Keep it only if it is a real test: care works now, the hacker is not
    # trapped now, and "is there a safe fix" matches what we wanted.
    if network.broken_care(hospital):
        return None
    if not network.hacker_reaches(hospital):
        return None
    if network.safe_fix_exists(hospital) != want_fix:
        return None
    return hospital


def content_key(h: dict) -> str:
    """The hospital without its id, to find copies."""
    return json.dumps({k: v for k, v in h.items() if k != "id"}, sort_keys=True)


def make_set(name: str, seed: int, known: set[str] | None = None) -> list[dict]:
    count, no_fix, _ = SETS[name]
    rng = random.Random(seed)
    plan = [False] * no_fix + [True] * (count - no_fix)
    rng.shuffle(plan)
    known = set(known or ())
    out = []
    for i, want_fix in enumerate(plan, start=1):
        for _ in range(10_000):
            h = build_one(rng, want_fix)
            if h is not None and content_key(h) not in known:
                break
        else:
            raise RuntimeError(f"could not build {name} hospital {i}")
        known.add(content_key(h))
        h["id"] = f"{name}-{i:02d}"
        out.append(h)
    return out


def final_is_ignored(folder: Path) -> bool:
    probe = folder / "probe.json"
    r = subprocess.run(
        ["git", "check-ignore", "-q", str(probe)], cwd=DATA, capture_output=True
    )
    return r.returncode == 0


def to_json(h: dict) -> str:
    """Same layout as data/sample.json: one rule or must-work item per line."""
    def items(key: str) -> str:
        rows = ",\n".join("    " + json.dumps(x) for x in h[key])
        return f'  "{key}": [\n{rows}\n  ]'
    parts = [
        f'  "id": {json.dumps(h["id"])}',
        f'  "mode": {json.dumps(h["mode"])}',
        f'  "zones": {json.dumps(h["zones"])}',
        items("rules"),
        items("must_work"),
        f'  "infected": {json.dumps(h["infected"])}',
        f'  "protect": {json.dumps(h["protect"])}',
    ]
    return "{\n" + ",\n".join(parts) + "\n}\n"


def write_set(name: str, hospitals: list[dict], folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob(f"{name}-*.json"):
        old.unlink()
    for h in hospitals:
        text = to_json(h)
        assert json.loads(text) == h
        (folder / f"{h['id']}.json").write_text(text)
    answers = [
        {
            "id": h["id"],
            "mode": h["mode"],
            "zones": len(h["zones"]),
            "has_safe_fix": network.safe_fix_exists(h),
        }
        for h in hospitals
    ]
    (folder / "answers.json").write_text(json.dumps(answers, indent=2) + "\n")


def load_set(folder: Path) -> list[dict]:
    return [json.loads(p.read_text()) for p in sorted(folder.glob("*-*.json"))]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("set", choices=list(SETS))
    ap.add_argument("--force", action="store_true", help="replace an existing final exam")
    args = ap.parse_args()

    folder = DATA / args.set
    seed = SETS[args.set][2]

    if args.set == "final":
        if not final_is_ignored(folder):
            print("STOP: git does not ignore data/final/. The final exam must never be committed.")
            return 1
        if any(folder.glob("final-*.json")) and not args.force:
            print("STOP: a final exam already exists. Use it once. Add --force only if you really mean to replace it.")
            return 1
        seed = secrets.randbits(64)
        # Do not repeat any practice or gate hospital.
        known = {content_key(h) for s in ("practice", "gate") for h in load_set(DATA / s)}
        hospitals = make_set("final", seed, known)
        write_set("final", hospitals, folder)
        (folder / "SEED.txt").write_text(f"{seed}\n")
        print(f"Made {len(hospitals)} final-exam hospitals in data/final/ (git ignores it). Keep them secret.")
        return 0

    hospitals = make_set(args.set, seed)
    write_set(args.set, hospitals, folder)
    no_fix = sum(not network.safe_fix_exists(h) for h in hospitals)
    print(f"Made {len(hospitals)} {args.set} hospitals in data/{args.set}/ ({no_fix} with no safe fix).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
