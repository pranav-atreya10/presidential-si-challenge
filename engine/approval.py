"""Decide whether a checked rule overlay can be used automatically."""


def approval_for(hospital, assessment, new_rules):
    """Use the endpoints on the must-work list as patient-care zones."""
    if not assessment.passed:
        return "needs_person"
    care_zones = {
        service[endpoint]
        for service in hospital["must_work"]
        for endpoint in ("from", "to")
    }
    touches_care = any(
        rule[endpoint] in care_zones
        for rule in new_rules
        for endpoint in ("from", "to")
    )
    return "needs_person" if touches_care else "auto"
