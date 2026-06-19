from __future__ import annotations

import argparse
import json
import random
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

TRANSACTION_TYPES = ["RENT", "SALE"]
PROPERTY_TYPES = ["APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL"]
GOUVERNORATES = [
    "ARIANA",
    "TUNIS",
    "BEN_AROUS",
    "MANOUBA",
    "NABEUL",
    "BIZERTE",
    "SOUSSE",
    "MONASTIR",
    "MAHDIA",
    "SFAX",
    "KAIROUAN",
    "BEJA",
]

NEARBY = {
    "ARIANA": ["TUNIS", "MANOUBA", "BEN_AROUS", "BIZERTE"],
    "TUNIS": ["ARIANA", "BEN_AROUS", "MANOUBA", "NABEUL"],
    "BEN_AROUS": ["TUNIS", "ARIANA", "MANOUBA", "NABEUL"],
    "SOUSSE": ["MONASTIR", "MAHDIA", "KAIROUAN", "NABEUL"],
    "SFAX": ["MAHDIA", "KAIROUAN", "SIDI_BOUZID", "GABES"],
}

EN_LOCATION_LABEL = {
    "ARIANA": "Ariana",
    "TUNIS": "Tunis",
    "BEN_AROUS": "Ben Arous",
    "MANOUBA": "Manouba",
    "NABEUL": "Nabeul",
    "BIZERTE": "Bizerte",
    "SOUSSE": "Sousse",
    "MONASTIR": "Monastir",
    "MAHDIA": "Mahdia",
    "SFAX": "Sfax",
    "KAIROUAN": "Kairouan",
    "BEJA": "Beja",
}

AR_LOCATION_LABEL = {
    "ARIANA": "\u0627\u0631\u064a\u0627\u0646\u0629",
    "TUNIS": "\u062a\u0648\u0646\u0633",
    "BEN_AROUS": "\u0628\u0646 \u0639\u0631\u0648\u0633",
    "MANOUBA": "\u0645\u0646\u0648\u0628\u0629",
    "NABEUL": "\u0646\u0627\u0628\u0644",
    "BIZERTE": "\u0628\u0646\u0632\u0631\u062a",
    "SOUSSE": "\u0633\u0648\u0633\u0629",
    "MONASTIR": "\u0627\u0644\u0645\u0646\u0633\u062a\u064a\u0631",
    "MAHDIA": "\u0627\u0644\u0645\u0647\u062f\u064a\u0629",
    "SFAX": "\u0635\u0641\u0627\u0642\u0633",
    "KAIROUAN": "\u0627\u0644\u0642\u064a\u0631\u0648\u0627\u0646",
    "BEJA": "\u0628\u0627\u062c\u0629",
}

FEATURE_POOL = [
    "garage",
    "garden",
    "pool",
    "parking",
    "balcony",
    "terrace",
    "elevator",
    "furnished",
    "security",
]

EN_NOISY_VARIANTS: Dict[str, List[str]] = {
    "want": ["want", "wana", "wanna", "wanaa", "wnat"],
    "buy": ["buy", "by", "biy"],
    "rent": ["rent", "rnt", "rente"],
    "house": ["house", "hous", "home"],
    "apartment": ["apartment", "aprtment", "flat"],
    "villa": ["villa", "vila"],
    "budget": ["budget", "budjet", "badget", "bdgt"],
    "student": ["student", "studnt", "studiant"],
    "married": ["married", "maried"],
    "kids": ["kids", "kidz", "children"],
    "max": ["max", "mx"],
}


@dataclass
class Scenario:
    kind: str
    locale: str
    message: str
    history: List[Dict[str, str]]
    intent: Dict[str, Any]
    expected_mode: str
    expected_missing: List[str]
    expected_filters: Dict[str, Any]
    allow_personalization: bool = False
    require_nearby_expand: bool = False


# Handles iso at.
def iso_at(day_shift: int) -> str:
    dt = datetime(2026, 1, 1, tzinfo=timezone.utc) + timedelta(days=day_shift)
    return dt.isoformat().replace("+00:00", "Z")


# Handles clamp price.
def clamp_price(value: float, transaction_type: str) -> float:
    if transaction_type == "RENT":
        return max(300.0, min(value, 12000.0))
    return max(45_000.0, min(value, 6_000_000.0))


# Creates noise property.
def make_noise_property(rng: random.Random, idx: int) -> Dict[str, Any]:
    tx = rng.choice(TRANSACTION_TYPES)
    ptype = rng.choice(PROPERTY_TYPES)
    gov = rng.choice(GOUVERNORATES)
    base = rng.uniform(700, 3200) if tx == "RENT" else rng.uniform(110_000, 980_000)
    return {
        "id": f"noise_{idx}",
        "title": f"{ptype.title()} option {idx}",
        "description": f"General listing in {gov}",
        "transaction_type": tx,
        "type": ptype,
        "price": round(base, 2),
        "address": EN_LOCATION_LABEL.get(gov, gov),
        "gouvernorats": gov,
        "bathrooms": rng.randint(1, 4),
        "number_floors": rng.randint(0, 3),
        "surface": round(rng.uniform(55, 420), 1),
        "features": rng.sample(FEATURE_POOL, k=rng.randint(1, 4)),
        "created_at": iso_at(rng.randint(5, 105)),
    }


# Creates strong property.
def make_strong_property(
    idx: int,
    transaction_type: str,
    property_type: str,
    gouvernorate: str,
    budget_ref: Optional[float],
    must_haves: Optional[List[str]],
    recency: int,
) -> Dict[str, Any]:
    if budget_ref is None:
        budget_ref = 1300 if transaction_type == "RENT" else 260_000
    price = clamp_price(budget_ref * (0.94 + (idx * 0.03)), transaction_type)
    features = ["security", "parking"]
    for feature in must_haves or []:
        if feature not in features and len(features) < 5:
            features.append(feature)

    return {
        "id": f"target_{idx}_{gouvernorate.lower()}",
        "title": f"{property_type.title()} premium {idx}",
        "description": f"High relevance listing in {gouvernorate}",
        "transaction_type": transaction_type,
        "type": property_type,
        "price": round(price, 2),
        "address": EN_LOCATION_LABEL.get(gouvernorate, gouvernorate),
        "gouvernorats": gouvernorate,
        "bathrooms": 2 if transaction_type == "RENT" else 3,
        "number_floors": 1,
        "surface": 120 + (idx * 12),
        "features": features,
        "created_at": iso_at(recency),
    }


# Builds candidates for intent.
def build_candidates_for_intent(
    rng: random.Random,
    intent: Dict[str, Any],
    size: int,
    require_nearby_expand: bool,
) -> Tuple[List[Dict[str, Any]], List[str]]:
    transaction_type = intent.get("transaction_type") or "RENT"
    property_type = intent.get("property_type") or "HOUSE"
    selected = intent.get("gouvernorates") or ([intent.get("gouvernorate")] if intent.get("gouvernorate") else [])
    selected = [x for x in selected if x]
    primary = selected[0] if selected else rng.choice(GOUVERNORATES)
    budget = intent.get("max_budget")
    must_haves = intent.get("must_haves") or []

    candidates: List[Dict[str, Any]] = [make_noise_property(rng, i) for i in range(max(size - 4, 8))]
    targets: List[Dict[str, Any]] = [
        make_strong_property(1, transaction_type, property_type, primary, budget, must_haves, recency=2),
        make_strong_property(2, transaction_type, property_type, primary, budget, must_haves, recency=4),
    ]

    if len(selected) > 1:
        targets.append(make_strong_property(3, transaction_type, property_type, selected[1], budget, must_haves, recency=6))

    if require_nearby_expand:
        nearby = [g for g in NEARBY.get(primary, []) if g not in selected]
        if nearby:
            targets.append(make_strong_property(4, transaction_type, property_type, nearby[0], budget, must_haves, recency=3))

    for target in targets:
        candidates.append(target)

    rng.shuffle(candidates)
    top_ids = [target["id"] for target in targets[:3]]
    return candidates, top_ids


# Builds personalized signals.
def build_personalized_signals(top_id: str, intent: Dict[str, Any]) -> Dict[str, Any]:
    transaction_type = intent.get("transaction_type")
    property_type = intent.get("property_type")
    gouvernorate = intent.get("gouvernorate")
    return {
        "favorite_property_ids": [top_id],
        "booked_property_ids": [],
        "seen_property_ids": [],
        "preference_weights": {
            "transaction_type": {transaction_type: 5} if transaction_type else {},
            "property_type": {property_type: 4} if property_type else {},
            "gouvernorate": {gouvernorate: 6} if gouvernorate else {},
        },
        "query_tokens": ["family", "budget", "parking"],
    }


# Formats message.
def format_message(locale: str, transaction_type: str, property_type: str, gouvernorate: str, budget: int, children: int) -> str:
    loc_en = EN_LOCATION_LABEL[gouvernorate]
    loc_ar = AR_LOCATION_LABEL[gouvernorate]
    if locale == "fr":
        mode = "louer" if transaction_type == "RENT" else "acheter"
        property_label = {
            "HOUSE": "maison",
            "APARTMENT": "appartement",
            "VILLA": "villa",
            "LAND": "terrain",
            "COMMERCIAL": "local commercial",
        }.get(property_type, "maison")
        return f"Je veux {mode} une {property_label} a {loc_en} pour une famille avec {children} enfants, budget {budget} DT."
    if locale == "ar":
        mode = "\u0643\u0631\u0627\u0621" if transaction_type == "RENT" else "\u0634\u0631\u0627\u0621"
        property_label = {
            "HOUSE": "\u062f\u0627\u0631",
            "APARTMENT": "\u0634\u0642\u0629",
            "VILLA": "\u0641\u064a\u0644\u0627",
            "LAND": "\u0627\u0631\u0636",
            "COMMERCIAL": "\u0645\u062d\u0644 \u062a\u062c\u0627\u0631\u064a",
        }.get(property_type, "\u062f\u0627\u0631")
        return f"\u0646\u062d\u0628 {mode} {property_label} \u0641\u064a {loc_ar} \u0644\u0639\u0627\u0626\u0644\u0629 \u0641\u064a\u0647\u0627 {children} \u0627\u0637\u0641\u0627\u0644 \u0648 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 {budget} \u062f\u064a\u0646\u0627\u0631."
    mode = "rent" if transaction_type == "RENT" else "buy"
    property_label = property_type.lower()
    return f"I want to {mode} a {property_label} in {loc_en} for a family with {children} kids, budget {budget} DT."


# Formats message range.
def format_message_range(
    locale: str,
    transaction_type: str,
    property_type: str,
    gouvernorate: str,
    min_budget: int,
    max_budget: int,
) -> str:
    loc_en = EN_LOCATION_LABEL[gouvernorate]
    loc_ar = AR_LOCATION_LABEL[gouvernorate]
    if locale == "fr":
        mode = "louer" if transaction_type == "RENT" else "acheter"
        property_label = {
            "HOUSE": "maison",
            "APARTMENT": "appartement",
            "VILLA": "villa",
            "LAND": "terrain",
            "COMMERCIAL": "local commercial",
        }.get(property_type, "maison")
        return (
            f"Je veux {mode} une {property_label} a {loc_en}, "
            f"budget entre {min_budget} et {max_budget} DT."
        )
    if locale == "ar":
        mode = "\u0643\u0631\u0627\u0621" if transaction_type == "RENT" else "\u0634\u0631\u0627\u0621"
        property_label = {
            "HOUSE": "\u062f\u0627\u0631",
            "APARTMENT": "\u0634\u0642\u0629",
            "VILLA": "\u0641\u064a\u0644\u0627",
            "LAND": "\u0627\u0631\u0636",
            "COMMERCIAL": "\u0645\u062d\u0644 \u062a\u062c\u0627\u0631\u064a",
        }.get(property_type, "\u062f\u0627\u0631")
        return (
            f"\u0646\u062d\u0628 {mode} {property_label} \u0641\u064a {loc_ar} "
            f"\u0628\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0628\u064a\u0646 {min_budget} \u0648 {max_budget} \u062f\u064a\u0646\u0627\u0631."
        )
    mode = "rent" if transaction_type == "RENT" else "buy"
    property_label = property_type.lower()
    return f"I want to {mode} a {property_label} in {loc_en} with budget between {min_budget} and {max_budget} DT."


# Formats message with features.
def format_message_with_features(
    locale: str,
    transaction_type: str,
    property_type: str,
    gouvernorate: str,
    budget: int,
    must_haves: List[str],
) -> str:
    loc_en = EN_LOCATION_LABEL[gouvernorate]
    loc_ar = AR_LOCATION_LABEL[gouvernorate]
    must_haves = must_haves[:2]
    if locale == "fr":
        mode = "louer" if transaction_type == "RENT" else "acheter"
        property_label = {
            "HOUSE": "maison",
            "APARTMENT": "appartement",
            "VILLA": "villa",
            "LAND": "terrain",
            "COMMERCIAL": "local commercial",
        }.get(property_type, "maison")
        features = " et ".join(must_haves)
        return f"Je veux {mode} une {property_label} a {loc_en} avec {features}, budget {budget} DT."
    if locale == "ar":
        mode = "\u0643\u0631\u0627\u0621" if transaction_type == "RENT" else "\u0634\u0631\u0627\u0621"
        property_label = {
            "HOUSE": "\u062f\u0627\u0631",
            "APARTMENT": "\u0634\u0642\u0629",
            "VILLA": "\u0641\u064a\u0644\u0627",
            "LAND": "\u0627\u0631\u0636",
            "COMMERCIAL": "\u0645\u062d\u0644 \u062a\u062c\u0627\u0631\u064a",
        }.get(property_type, "\u062f\u0627\u0631")
        features = " \u0648 ".join(must_haves)
        return f"\u0646\u062d\u0628 {mode} {property_label} \u0641\u064a {loc_ar} \u0641\u064a\u0647\u0627 {features} \u0648 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 {budget}."
    mode = "rent" if transaction_type == "RENT" else "buy"
    property_label = property_type.lower()
    features = " and ".join(must_haves)
    return f"I want to {mode} a {property_label} in {loc_en} with {features}, budget {budget} DT."


# Handles noisy token.
def noisy_token(rng: random.Random, token: str) -> str:
    options = EN_NOISY_VARIANTS.get(token.lower())
    if not options:
        return token
    return rng.choice(options)


# Handles noisy property label.
def noisy_property_label(property_type: str) -> str:
    return {
        "HOUSE": "house",
        "APARTMENT": "apartment",
        "VILLA": "villa",
        "LAND": "land",
        "COMMERCIAL": "commercial",
    }.get(property_type, "house")


# Formats human noisy message.
def format_human_noisy_message(
    rng: random.Random,
    transaction_type: str,
    property_type: str,
    gouvernorate: str,
    budget: Optional[int],
    adults: int,
    children: int,
    low_budget_mode: bool,
    min_budget: Optional[int],
    max_budget: Optional[int],
) -> str:
    action = noisy_token(rng, "rent") if transaction_type == "RENT" else noisy_token(rng, "buy")
    property_word = noisy_token(rng, noisy_property_label(property_type))
    location = EN_LOCATION_LABEL[gouvernorate].lower()
    budget_word = noisy_token(rng, "budget")
    max_word = noisy_token(rng, "max")
    married_word = noisy_token(rng, "married")
    kids_word = noisy_token(rng, "kids")
    student_word = noisy_token(rng, "student")

    prefixes = [
        f"i {noisy_token(rng, 'want')} to {action}",
        f"pls help i {noisy_token(rng, 'want')} {action}",
        f"yo i {action}",
    ]
    family_fragments = [
        f"{married_word} with {children} {kids_word}" if children > 0 else f"{adults} persons",
        f"family {adults + children} persons",
        f"{adults} adults and {children} {kids_word}" if children > 0 else "",
    ]
    family_fragment = rng.choice([piece for piece in family_fragments if piece])

    if low_budget_mode and budget is None:
        suffixes = [
            f"in {location} lowest {budget_word} possible",
            f"in {location} {student_word} low {budget_word}",
            f"in {location} cheap option only",
        ]
        return f"{rng.choice(prefixes)} {property_word} {rng.choice(suffixes)} {family_fragment}".strip()

    if min_budget is not None and max_budget is not None:
        budget_fragment = f"{budget_word} between {min_budget} and {max_budget} dt"
    else:
        numeric_budget = budget if budget is not None else max_budget
        budget_fragment = f"{budget_word} {numeric_budget} dt {max_word}" if numeric_budget is not None else ""

    templates = [
        f"{rng.choice(prefixes)} {property_word} in {location} {budget_fragment} {family_fragment}",
        f"{action} {property_word} {location} {budget_fragment} {family_fragment}",
        f"need {property_word} to {action} in {location} {budget_fragment} {family_fragment}",
    ]
    return " ".join(templates[rng.randrange(len(templates))].split())


# Handles scenario human noisy.
def scenario_human_noisy(rng: random.Random) -> Scenario:
    transaction_type = "RENT" if rng.random() < 0.72 else "SALE"
    property_type = rng.choice(["HOUSE", "APARTMENT", "VILLA"])
    gouvernorate = rng.choice(GOUVERNORATES)

    adults = rng.randint(1, 2)
    children = rng.randint(0, 4)
    low_budget_mode = rng.random() < 0.16
    range_budget = (not low_budget_mode) and (rng.random() < 0.13)

    if transaction_type == "RENT":
        budget = rng.randint(550, 3000)
        range_low = max(450, budget - rng.randint(120, 360))
        range_high = budget + rng.randint(140, 420)
    else:
        budget = rng.randint(130_000, 700_000)
        range_low = max(90_000, budget - rng.randint(20_000, 70_000))
        range_high = budget + rng.randint(20_000, 90_000)

    min_budget: Optional[float]
    max_budget: Optional[float]
    budget_value: Optional[int]
    if low_budget_mode:
        min_budget = None
        max_budget = None
        budget_value = None
    elif range_budget:
        min_budget = float(range_low)
        max_budget = float(range_high)
        budget_value = None
    else:
        min_budget = None
        max_budget = float(budget)
        budget_value = budget

    message = format_human_noisy_message(
        rng=rng,
        transaction_type=transaction_type,
        property_type=property_type,
        gouvernorate=gouvernorate,
        budget=budget_value,
        adults=adults,
        children=children,
        low_budget_mode=low_budget_mode,
        min_budget=int(min_budget) if min_budget is not None else None,
        max_budget=int(max_budget) if max_budget is not None else None,
    )

    expected_filters: Dict[str, Any] = {
        "transaction_type": transaction_type,
        "gouvernorate": gouvernorate,
    }
    if min_budget is not None:
        expected_filters["min_budget"] = min_budget
    if max_budget is not None:
        expected_filters["max_budget"] = max_budget
    if low_budget_mode:
        expected_filters["low_budget_mode"] = True
        expected_filters["max_budget"] = None

    return Scenario(
        kind="human_noisy",
        locale="en",
        message=message,
        history=[],
        intent={
            "transaction_type": transaction_type,
            "property_type": property_type,
            "gouvernorate": gouvernorate,
            "gouvernorates": [gouvernorate],
            "min_budget": min_budget,
            "max_budget": max_budget,
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters=expected_filters,
    )


# Handles scenario full.
def scenario_full(rng: random.Random, locale: str) -> Scenario:
    tx = rng.choice(TRANSACTION_TYPES)
    ptype = rng.choice(["HOUSE", "APARTMENT", "VILLA"])
    gov = rng.choice(GOUVERNORATES)
    budget = rng.randint(850, 2600) if tx == "RENT" else rng.randint(165_000, 520_000)
    children = rng.randint(0, 4)
    message = format_message(locale, tx, ptype, gov, budget, children)
    intent = {
        "transaction_type": tx,
        "property_type": ptype,
        "gouvernorate": gov,
        "gouvernorates": [gov],
        "min_budget": None,
        "max_budget": float(budget),
        "must_haves": [],
    }
    return Scenario(
        kind="full",
        locale=locale,
        message=message,
        history=[],
        intent=intent,
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={
            "transaction_type": tx,
            "gouvernorate": gov,
            "max_budget": float(budget),
        },
    )


# Handles scenario typo en.
def scenario_typo_en(rng: random.Random) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    budget = rng.randint(140_000, 520_000)
    message = f"i wanaa by a hous in {EN_LOCATION_LABEL[gov].lower()} budjet {budget}"
    intent = {
        "transaction_type": "SALE",
        "property_type": "HOUSE",
        "gouvernorate": gov,
        "gouvernorates": [gov],
        "min_budget": None,
        "max_budget": float(budget),
        "must_haves": [],
    }
    return Scenario(
        kind="typo",
        locale="en",
        message=message,
        history=[],
        intent=intent,
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "SALE", "gouvernorate": gov},
    )


# Handles scenario missing fields.
def scenario_missing_fields(rng: random.Random, locale: str) -> Scenario:
    if locale == "fr":
        message = "Je suis marie avec deux enfants."
    elif locale == "ar":
        message = "\u0627\u0646\u0627 \u0645\u062a\u0632\u0648\u062c \u0648 \u0639\u0646\u062f\u064a \u0637\u0641\u0644\u064a\u0646."
    else:
        message = "I am married and I have two kids."
    return Scenario(
        kind="missing_fields",
        locale=locale,
        message=message,
        history=[],
        intent={},
        expected_mode="clarification",
        expected_missing=["transaction_type", "max_budget", "gouvernorate"],
        expected_filters={},
    )


# Handles scenario followup budget.
def scenario_followup_budget(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    budget = rng.choice([900, 1000, 1200, 1400, 1600])
    if locale == "fr":
        previous_user = f"Je veux louer une maison a {EN_LOCATION_LABEL[gov]} pour une famille."
        assistant = "Avant de recommander les meilleurs biens, merci de confirmer: budget maximum en DT."
    elif locale == "ar":
        previous_user = f"\u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u062f\u0627\u0631 \u0641\u064a {AR_LOCATION_LABEL[gov]} \u0644\u0644\u0639\u0627\u0626\u0644\u0629."
        assistant = "\u0642\u0628\u0644 \u0623\u0646 \u0623\u0642\u062a\u0631\u062d \u0623\u0641\u0636\u0644 \u0627\u0644\u0639\u0642\u0627\u0631\u0627\u062a\u060c \u064a\u0631\u062c\u0649 \u062a\u0623\u0643\u064a\u062f: \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0627\u0644\u0642\u0635\u0648\u0649 \u0628\u0627\u0644\u062f\u064a\u0646\u0627\u0631."
    else:
        previous_user = f"I want to rent a house in {EN_LOCATION_LABEL[gov]} for my family."
        assistant = "Before I recommend the best properties, please confirm: maximum budget in DT."

    history = [
        {"role": "user", "content": previous_user},
        {"role": "assistant", "content": assistant},
    ]
    return Scenario(
        kind="followup_budget",
        locale=locale,
        message=str(budget),
        history=history,
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": float(budget),
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(budget)},
    )


# Handles scenario adjust budget followup.
def scenario_adjust_budget_followup(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    previous_budget = rng.choice([800, 900, 1000, 1200, 1400])
    new_budget = int(previous_budget * rng.choice([2.3, 2.6, 3.0]))

    if locale == "fr":
        previous_user = (
            f"Je veux louer une maison a {EN_LOCATION_LABEL[gov]} pour une famille, budget {previous_budget} DT."
        )
        assistant = (
            f"Je ne trouve pas de bonne correspondance a {EN_LOCATION_LABEL[gov]} avec ces criteres. "
            f"Le prix le plus bas est environ {new_budget} DT. Je peux elargir la zone ou vous pouvez envoyer un nouveau budget max."
        )
        if rng.random() < 0.55:
            message = "ajuster le budget"
            expected_mode = "clarification"
            expected_missing = ["max_budget"]
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov}
            intent_max_budget = None
        else:
            message = f"ajuster le budget a {new_budget}"
            expected_mode = "recommendations"
            expected_missing = []
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(new_budget)}
            intent_max_budget = float(new_budget)
    elif locale == "ar":
        previous_user = (
            f"\u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u062f\u0627\u0631 \u0641\u064a {AR_LOCATION_LABEL[gov]} "
            f"\u0644\u0639\u0627\u0626\u0644\u0629 \u0648 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 {previous_budget}."
        )
        assistant = (
            f"\u0645\u0644\u0642\u064a\u062a\u0634 \u062a\u0637\u0627\u0628\u0642 \u0642\u0648\u064a \u0641\u064a {AR_LOCATION_LABEL[gov]} "
            f"\u0628\u0647\u0627\u0644\u0634\u0631\u0648\u0637. \u0623\u0642\u0644 \u0633\u0639\u0631 \u062d\u0648\u0627\u0644\u064a {new_budget} \u062f\u064a\u0646\u0627\u0631. "
            f"\u0646\u0642\u062f\u0631 \u0646\u0648\u0633\u0639\u0648 \u0627\u0644\u0628\u062d\u062b \u0623\u0648 \u062a\u0639\u0637\u064a\u0646\u064a \u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u062c\u062f\u064a\u062f\u0629."
        )
        if rng.random() < 0.55:
            message = "\u0639\u062f\u0644 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629"
            expected_mode = "clarification"
            expected_missing = ["max_budget"]
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov}
            intent_max_budget = None
        else:
            message = f"\u0639\u062f\u0644 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0644 {new_budget}"
            expected_mode = "recommendations"
            expected_missing = []
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(new_budget)}
            intent_max_budget = float(new_budget)
    else:
        previous_user = f"i wanna rent a house in {EN_LOCATION_LABEL[gov].lower()} for my family, budget {previous_budget}"
        assistant = (
            f"I could not find a strong match in {EN_LOCATION_LABEL[gov]} with your current filters. "
            f"The lowest available option is around {new_budget} DT. I can expand nearby areas, or you can send a new max budget."
        )
        if rng.random() < 0.55:
            message = rng.choice(["adjust budget", "adjust the badget", "change budget"])
            expected_mode = "clarification"
            expected_missing = ["max_budget"]
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov}
            intent_max_budget = None
        else:
            message = rng.choice(
                [
                    f"make the budget {new_budget}",
                    f"adjust budget to {new_budget}",
                    f"increase budget {new_budget}",
                ]
            )
            expected_mode = "recommendations"
            expected_missing = []
            expected_filters = {"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(new_budget)}
            intent_max_budget = float(new_budget)

    history = [
        {"role": "user", "content": previous_user},
        {"role": "assistant", "content": assistant},
    ]
    return Scenario(
        kind="adjust_budget_followup",
        locale=locale,
        message=message,
        history=history,
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": intent_max_budget,
            "must_haves": [],
        },
        expected_mode=expected_mode,
        expected_missing=expected_missing,
        expected_filters=expected_filters,
    )


# Handles scenario expand area explicit.
def scenario_expand_area_explicit(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    if locale == "fr":
        previous_user = f"Je veux louer a {EN_LOCATION_LABEL[gov]} avec petit budget."
        assistant = (
            f"Je ne trouve pas de bonne correspondance a {EN_LOCATION_LABEL[gov]}. "
            "Je peux elargir vers des zones proches, ou vous pouvez m'envoyer un nouveau budget max."
        )
        message = rng.choice(["elargir la zone", "cherche zones proches", "ok elargir zone"])
    elif locale == "ar":
        previous_user = f"\u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u0641\u064a {AR_LOCATION_LABEL[gov]} \u0628\u0623\u0642\u0644 \u0633\u0639\u0631."
        assistant = (
            f"\u0645\u0644\u0642\u064a\u062a\u0634 \u062a\u0637\u0627\u0628\u0642 \u0642\u0648\u064a \u0641\u064a {AR_LOCATION_LABEL[gov]}. "
            "\u0646\u0642\u062f\u0631 \u0646\u0648\u0633\u0639\u0648 \u0627\u0644\u0628\u062d\u062b \u0644\u0645\u0646\u0627\u0637\u0642 \u0642\u0631\u064a\u0628\u0629."
        )
        message = rng.choice(
            [
                "\u0648\u0633\u0639 \u0627\u0644\u0645\u0646\u0637\u0642\u0629",
                "\u0627\u0628\u062d\u062b \u0641\u064a \u0645\u0646\u0627\u0637\u0642 \u0642\u0631\u064a\u0628\u0629",
                "\u0627\u064a \u0648\u0633\u0639 \u0627\u0644\u0628\u062d\u062b",
            ]
        )
    else:
        previous_user = f"i need low budget rent in {EN_LOCATION_LABEL[gov].lower()}"
        assistant = (
            f"I could not find a strong match in {EN_LOCATION_LABEL[gov]} with your current filters. "
            "I can expand to nearby areas, or you can send a new max budget."
        )
        message = rng.choice(["expand nearby areas", "search near areas please", "expand the area"])

    return Scenario(
        kind="expand_area_explicit",
        locale=locale,
        message=message,
        history=[
            {"role": "user", "content": previous_user},
            {"role": "assistant", "content": assistant},
        ],
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": None,
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "RENT", "gouvernorate": gov},
        require_nearby_expand=True,
    )


# Handles scenario partial followup.
def scenario_partial_followup(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "NABEUL"])
    if locale == "fr":
        previous_user = "Je suis marie avec 2 enfants."
        assistant = "Pour affiner, il me faut encore: achat ou location, budget maximum en DT, gouvernorat prefere."
        message = f"location a {EN_LOCATION_LABEL[gov]}"
    elif locale == "ar":
        previous_user = "\u0627\u0646\u0627 \u0645\u062a\u0632\u0648\u062c \u0648 \u0639\u0646\u062f\u064a \u0637\u0641\u0644\u064a\u0646."
        assistant = (
            "\u0628\u0627\u0634 \u0646\u062f\u0642\u0642 \u0627\u0644\u0628\u062d\u062b \u0623\u0643\u062b\u0631\u060c "
            "\u0646\u062d\u062a\u0627\u062c: \u0634\u0631\u0627\u0621 \u0623\u0645 \u0643\u0631\u0627\u0621\u060c "
            "\u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0627\u0644\u0642\u0635\u0648\u0649\u060c \u0627\u0644\u0648\u0644\u0627\u064a\u0629."
        )
        message = f"\u0643\u0631\u0627\u0621 \u0641\u064a {AR_LOCATION_LABEL[gov]}"
    else:
        previous_user = "I am married with 2 kids."
        assistant = "To refine the search, I still need: buy or rent, maximum budget in DT, preferred governorate."
        message = f"rent in {EN_LOCATION_LABEL[gov].lower()}"

    return Scenario(
        kind="partial_followup",
        locale=locale,
        message=message,
        history=[
            {"role": "user", "content": previous_user},
            {"role": "assistant", "content": assistant},
        ],
        intent={
            "transaction_type": "RENT",
            "property_type": None,
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": None,
            "must_haves": [],
        },
        expected_mode="clarification",
        expected_missing=["max_budget"],
        expected_filters={},
    )


# Handles scenario code switch.
def scenario_code_switch(rng: random.Random) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    budget = rng.randint(850, 1800)
    message = rng.choice(
        [
            f"i need karah rent dar fi {EN_LOCATION_LABEL[gov].lower()} budget {budget}",
            f"salam i want location house fi {EN_LOCATION_LABEL[gov].lower()} max {budget}",
            f"nheb rent maison in {EN_LOCATION_LABEL[gov].lower()} budget {budget}",
        ]
    )
    return Scenario(
        kind="code_switch",
        locale="en",
        message=message,
        history=[],
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": float(budget),
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(budget)},
    )


# Handles scenario multi location.
def scenario_multi_location(rng: random.Random, locale: str) -> Scenario:
    first, second = rng.sample(["ARIANA", "TUNIS", "SOUSSE", "NABEUL", "MANOUBA"], 2)
    budget_points = sorted(rng.sample([900, 1100, 1300, 1500, 1700], 3))
    if locale == "fr":
        message = f"Location maison a {EN_LOCATION_LABEL[first]} {EN_LOCATION_LABEL[second]} budget {budget_points[0]} {budget_points[1]} {budget_points[2]}"
    elif locale == "ar":
        message = f"\u0643\u0631\u0627\u0621 \u062f\u0627\u0631 \u0641\u064a {AR_LOCATION_LABEL[first]} {AR_LOCATION_LABEL[second]} \u0628\u0645\u064a\u0632\u0627\u0646\u064a\u0629 {budget_points[0]} {budget_points[1]} {budget_points[2]}"
    else:
        message = f"rent house in {EN_LOCATION_LABEL[first].lower()} {EN_LOCATION_LABEL[second].lower()} budget {budget_points[0]} {budget_points[1]} {budget_points[2]}"
    return Scenario(
        kind="multi_location",
        locale=locale,
        message=message,
        history=[],
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": first,
            "gouvernorates": [first, second],
            "min_budget": float(budget_points[0]),
            "max_budget": float(budget_points[-1]),
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={
            "transaction_type": "RENT",
            "gouvernorate": first,
            "gouvernorates": [first, second],
            "max_budget": float(budget_points[-1]),
        },
    )


# Handles scenario low budget expand.
def scenario_low_budget_expand(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE"])
    if locale == "fr":
        previous_user = f"Je suis etudiant et je veux louer avec petit budget a {EN_LOCATION_LABEL[gov]}."
        assistant = f"Je ne trouve pas de correspondance solide dans {EN_LOCATION_LABEL[gov]}. Voulez-vous elargir la zone ?"
        message = "oui"
    elif locale == "ar":
        previous_user = f"\u0627\u0646\u0627 \u0637\u0627\u0644\u0628 \u0648 \u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u0628\u0623\u0642\u0644 \u0633\u0639\u0631 \u0641\u064a {AR_LOCATION_LABEL[gov]}."
        assistant = f"\u0644\u0645 \u0623\u062c\u062f \u062a\u0637\u0627\u0628\u0642\u0627 \u0642\u0648\u064a\u0627 \u0641\u064a {AR_LOCATION_LABEL[gov]}. \u0647\u0644 \u062a\u0631\u064a\u062f \u062a\u0648\u0633\u064a\u0639 \u0627\u0644\u0645\u0646\u0637\u0642\u0629\u061f"
        message = "\u0646\u0639\u0645"
    else:
        previous_user = f"I am a student and I need low budget rent in {EN_LOCATION_LABEL[gov]}."
        assistant = f"I could not find strong matches in {EN_LOCATION_LABEL[gov]}. Should I expand nearby areas?"
        message = "yes please"

    return Scenario(
        kind="expand_area",
        locale=locale,
        message=message,
        history=[
            {"role": "user", "content": previous_user},
            {"role": "assistant", "content": assistant},
        ],
        intent={
            "transaction_type": "RENT",
            "property_type": "HOUSE",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": None,
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "RENT", "gouvernorate": gov},
        require_nearby_expand=True,
    )


# Handles scenario personalized.
def scenario_personalized(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["TUNIS", "ARIANA", "SOUSSE"])
    budget = rng.randint(950, 1700)
    message = format_message(locale, "RENT", "APARTMENT", gov, budget, children=rng.randint(0, 2))
    return Scenario(
        kind="personalized",
        locale=locale,
        message=message,
        history=[],
        intent={
            "transaction_type": "RENT",
            "property_type": "APARTMENT",
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": float(budget),
            "must_haves": ["parking"],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={"transaction_type": "RENT", "gouvernorate": gov, "max_budget": float(budget)},
        allow_personalization=True,
    )


# Handles scenario budget range.
def scenario_budget_range(rng: random.Random, locale: str) -> Scenario:
    tx = rng.choice(TRANSACTION_TYPES)
    ptype = rng.choice(["HOUSE", "APARTMENT", "VILLA"])
    gov = rng.choice(GOUVERNORATES)
    if tx == "RENT":
        low = rng.randint(700, 1900)
        high = low + rng.randint(200, 900)
    else:
        low = rng.randint(120_000, 340_000)
        high = low + rng.randint(40_000, 220_000)
    message = format_message_range(locale, tx, ptype, gov, low, high)
    return Scenario(
        kind="budget_range",
        locale=locale,
        message=message,
        history=[],
        intent={
            "transaction_type": tx,
            "property_type": ptype,
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": float(low),
            "max_budget": float(high),
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={
            "transaction_type": tx,
            "gouvernorate": gov,
            "min_budget": float(low),
            "max_budget": float(high),
        },
    )


# Handles scenario must haves.
def scenario_must_haves(rng: random.Random, locale: str) -> Scenario:
    tx = "RENT"
    ptype = rng.choice(["HOUSE", "APARTMENT", "VILLA"])
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE", "NABEUL", "MONASTIR"])
    budget = rng.randint(900, 2600)
    must_haves = rng.sample(["garage", "pool", "garden", "parking", "furnished", "security"], k=2)
    message = format_message_with_features(locale, tx, ptype, gov, budget, must_haves)
    return Scenario(
        kind="must_haves",
        locale=locale,
        message=message,
        history=[],
        intent={
            "transaction_type": tx,
            "property_type": ptype,
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": float(budget),
            "must_haves": must_haves,
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={
            "transaction_type": tx,
            "gouvernorate": gov,
            "max_budget": float(budget),
        },
    )


# Handles scenario low budget no number.
def scenario_low_budget_no_number(rng: random.Random, locale: str) -> Scenario:
    gov = rng.choice(["ARIANA", "TUNIS", "SOUSSE", "MANOUBA"])
    if locale == "fr":
        message = f"Je suis etudiant, je veux louer a {EN_LOCATION_LABEL[gov]} avec le plus petit budget possible."
    elif locale == "ar":
        message = f"\u0627\u0646\u0627 \u0637\u0627\u0644\u0628 \u0648 \u0646\u062d\u0628 \u0643\u0631\u0627\u0621 \u0641\u064a {AR_LOCATION_LABEL[gov]} \u0628\u0627\u0642\u0644 \u0633\u0639\u0631 \u0645\u0645\u0643\u0646."
    else:
        message = f"i am student and i want rent in {EN_LOCATION_LABEL[gov].lower()} with the lowest badget possible"

    return Scenario(
        kind="low_budget_no_number",
        locale=locale,
        message=message,
        history=[],
        intent={
            "transaction_type": "RENT",
            "property_type": None,
            "gouvernorate": gov,
            "gouvernorates": [gov],
            "min_budget": None,
            "max_budget": None,
            "must_haves": [],
        },
        expected_mode="recommendations",
        expected_missing=[],
        expected_filters={
            "transaction_type": "RENT",
            "gouvernorate": gov,
            "max_budget": None,
            "low_budget_mode": True,
        },
    )


# Chooses scenario.
def choose_scenario(rng: random.Random) -> Scenario:
    locale = rng.choice(["en", "fr", "ar"])
    choice = rng.random()
    if choice < 0.14:
        return scenario_full(rng, locale)
    if choice < 0.25:
        return scenario_followup_budget(rng, locale)
    if choice < 0.33:
        return scenario_adjust_budget_followup(rng, locale)
    if choice < 0.39:
        return scenario_expand_area_explicit(rng, locale)
    if choice < 0.46:
        return scenario_partial_followup(rng, locale)
    if choice < 0.54:
        return scenario_multi_location(rng, locale)
    if choice < 0.61:
        return scenario_budget_range(rng, locale)
    if choice < 0.69:
        return scenario_must_haves(rng, locale)
    if choice < 0.75:
        return scenario_missing_fields(rng, locale)
    if choice < 0.82:
        return scenario_low_budget_expand(rng, locale)
    if choice < 0.88:
        return scenario_low_budget_no_number(rng, locale)
    if choice < 0.93:
        return scenario_personalized(rng, locale)
    if choice < 0.965:
        return scenario_code_switch(rng)
    if choice < 0.99:
        return scenario_human_noisy(rng)
    return scenario_typo_en(rng)


# Builds case.
def build_case(case_id: str, split: str, rng: random.Random) -> Dict[str, Any]:
    scenario = choose_scenario(rng)
    candidates, top_ids = build_candidates_for_intent(
        rng=rng,
        intent=scenario.intent,
        size=58 if split == "train" else 70,
        require_nearby_expand=scenario.require_nearby_expand,
    )

    client_signals = {
        "favorite_property_ids": [],
        "booked_property_ids": [],
        "seen_property_ids": [],
        "preference_weights": {"transaction_type": {}, "property_type": {}, "gouvernorate": {}},
        "query_tokens": [],
    }

    if scenario.allow_personalization and top_ids:
        client_signals = build_personalized_signals(top_ids[0], scenario.intent)

    expected: Dict[str, Any] = {"mode": scenario.expected_mode}
    if scenario.expected_mode == "clarification":
        expected["required_missing_fields"] = scenario.expected_missing
    else:
        expected["filters"] = scenario.expected_filters
        expected["top_property_ids"] = top_ids
        expected["min_recommendations"] = 2

    payload = {
        "message": scenario.message,
        "history": scenario.history,
        "locale": scenario.locale,
        "client_id": "client-dataset" if scenario.allow_personalization else None,
        "candidates": candidates,
        "client_signals": client_signals,
    }

    return {
        "id": case_id,
        "split": split,
        "scenario_kind": scenario.kind,
        "payload": payload,
        "expected": expected,
    }


# Builds human noisy case.
def build_human_noisy_case(case_id: str, split: str, rng: random.Random) -> Dict[str, Any]:
    scenario = scenario_human_noisy(rng)
    candidates, top_ids = build_candidates_for_intent(
        rng=rng,
        intent=scenario.intent,
        size=58 if split == "train" else 70,
        require_nearby_expand=False,
    )
    expected: Dict[str, Any] = {
        "mode": "recommendations",
        "filters": scenario.expected_filters,
        "top_property_ids": top_ids,
        "min_recommendations": 2,
    }
    payload = {
        "message": scenario.message,
        "history": [],
        "locale": "en",
        "client_id": None,
        "candidates": candidates,
        "client_signals": {
            "favorite_property_ids": [],
            "booked_property_ids": [],
            "seen_property_ids": [],
            "preference_weights": {"transaction_type": {}, "property_type": {}, "gouvernorate": {}},
            "query_tokens": [],
        },
    }
    return {
        "id": case_id,
        "split": split,
        "scenario_kind": "human_noisy",
        "payload": payload,
        "expected": expected,
    }


# Loads jsonl.
def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    if not path.exists():
        return rows
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            content = line.strip()
            if not content:
                continue
            rows.append(json.loads(content))
    return rows


# Handles write jsonl.
def write_jsonl(path: Path, rows: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")


# Builds message type catalog.
def build_message_type_catalog(count: int, rng: random.Random) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    seen: Set[str] = set()
    attempts = 0
    max_attempts = max(2500, count * 80)

    while len(rows) < count and attempts < max_attempts:
        attempts += 1
        scenario = choose_scenario(rng)
        signature = json.dumps(
            {
                "locale": scenario.locale,
                "message": scenario.message,
                "history": scenario.history,
            },
            ensure_ascii=False,
            sort_keys=True,
        )
        if signature in seen:
            continue
        seen.add(signature)

        rows.append(
            {
                "id": f"msg_type_{len(rows) + 1:03d}",
                "scenario_kind": scenario.kind,
                "locale": scenario.locale,
                "message": scenario.message,
                "history": scenario.history,
                "expected_mode": scenario.expected_mode,
                "expected_missing": scenario.expected_missing,
                "expected_filters": scenario.expected_filters,
            }
        )

    if len(rows) < count:
        raise ValueError(f"Could only generate {len(rows)} unique message types (requested {count}).")
    return rows


# Handles main.
def main() -> None:
    parser = argparse.ArgumentParser(description="Generate multilingual train/test datasets for AI recommender.")
    parser.add_argument("--output-dir", default="ai/ai_recommender/data", help="Output directory for JSONL datasets.")
    parser.add_argument("--train-size", type=int, default=1200, help="Number of train samples.")
    parser.add_argument("--test-size", type=int, default=300, help="Number of test samples.")
    parser.add_argument(
        "--message-type-count",
        type=int,
        default=100,
        help="Number of unique message types to export for review/training prompts.",
    )
    parser.add_argument(
        "--message-types-output",
        default="ai/ai_recommender/data/recommender_message_types_100.json",
        help="Output file for unique message type catalog.",
    )
    parser.add_argument(
        "--append-to-existing",
        action="store_true",
        help="Append newly generated rows to existing train/test files when present.",
    )
    parser.add_argument(
        "--append-train-count",
        type=int,
        default=0,
        help="When --append-to-existing is used, append this many new general train samples.",
    )
    parser.add_argument(
        "--append-test-count",
        type=int,
        default=0,
        help="When --append-to-existing is used, append this many new general test samples.",
    )
    parser.add_argument(
        "--append-human-noisy-count",
        type=int,
        default=0,
        help="Number of additional human-like noisy English samples to append.",
    )
    parser.add_argument(
        "--append-human-noisy-train-ratio",
        type=float,
        default=0.8,
        help="Share of appended human-noisy samples routed to train split.",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducible datasets.")
    args = parser.parse_args()

    rng = random.Random(args.seed)
    output_dir = Path(args.output_dir)
    train_path = output_dir / "recommender_train.jsonl"
    test_path = output_dir / "recommender_test.jsonl"

    if args.append_to_existing:
        train_rows = load_jsonl(train_path)
        test_rows = load_jsonl(test_path)
        if not train_rows and args.train_size > 0:
            train_rows = [build_case(f"train_{index:05d}", "train", rng) for index in range(args.train_size)]
        if not test_rows and args.test_size > 0:
            test_rows = [build_case(f"test_{index:05d}", "test", rng) for index in range(args.test_size)]

        append_train_count = max(0, int(args.append_train_count))
        append_test_count = max(0, int(args.append_test_count))

        train_base_len = len(train_rows)
        for index in range(append_train_count):
            case_id = f"append_train_{train_base_len + index:05d}"
            train_rows.append(build_case(case_id, "train", rng))

        test_base_len = len(test_rows)
        for index in range(append_test_count):
            case_id = f"append_test_{test_base_len + index:05d}"
            test_rows.append(build_case(case_id, "test", rng))
    else:
        train_rows = [build_case(f"train_{index:05d}", "train", rng) for index in range(args.train_size)]
        test_rows = [build_case(f"test_{index:05d}", "test", rng) for index in range(args.test_size)]
        append_train_count = 0
        append_test_count = 0

    append_count = max(0, int(args.append_human_noisy_count))
    train_ratio = min(0.98, max(0.02, float(args.append_human_noisy_train_ratio)))
    train_append_count = int(round(append_count * train_ratio))
    test_append_count = append_count - train_append_count

    train_base_len = len(train_rows)
    for index in range(train_append_count):
        case_id = f"human_train_{train_base_len + index:05d}"
        train_rows.append(build_human_noisy_case(case_id, "train", rng))
    test_base_len = len(test_rows)
    for index in range(test_append_count):
        case_id = f"human_test_{test_base_len + index:05d}"
        test_rows.append(build_human_noisy_case(case_id, "test", rng))

    write_jsonl(train_path, train_rows)
    write_jsonl(test_path, test_rows)

    message_types = build_message_type_catalog(max(1, int(args.message_type_count)), rng)
    message_types_path = Path(args.message_types_output)
    if not message_types_path.is_absolute():
        message_types_path = Path(message_types_path)
    message_types_path.parent.mkdir(parents=True, exist_ok=True)
    message_types_path.write_text(json.dumps(message_types, indent=2, ensure_ascii=False), encoding="utf-8")

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "seed": args.seed,
        "append_to_existing": bool(args.append_to_existing),
        "appended_general_train_count": append_train_count,
        "appended_general_test_count": append_test_count,
        "appended_human_noisy_count": append_count,
        "appended_human_noisy_train": train_append_count,
        "appended_human_noisy_test": test_append_count,
        "train_size": len(train_rows),
        "test_size": len(test_rows),
        "message_type_count": len(message_types),
        "train_path": str(train_path),
        "test_path": str(test_path),
        "message_types_path": str(message_types_path),
    }
    summary_path = output_dir / "dataset_summary.json"
    summary_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
