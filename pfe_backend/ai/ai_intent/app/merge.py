# -*- coding: utf-8 -*-

from typing import Dict, Any


# Handles merge slots.
def merge_slots(old: Dict[str, Any], new: Dict[str, Any]) -> Dict[str, Any]:
    """
    Keeps old slot values unless the new extraction has a real value.
    """
    result = dict(old or {})

    for key, value in (new or {}).items():
        if value is not None and value != "":
            result[key] = value

    return result