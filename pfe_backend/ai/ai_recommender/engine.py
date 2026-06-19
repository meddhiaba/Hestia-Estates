from __future__ import annotations

import json
import math
import os
import re
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

GOUVERNORATE_ALIASES: Dict[str, List[str]] = {
    "ARIANA": ["ariana", "ennasr", "ennasser", "\u0627\u0631\u064a\u0627\u0646\u0629"],
    "BEJA": ["beja", "\u0628\u0627\u062c\u0629"],
    "BEN_AROUS": ["ben arous", "benarous", "\u0628\u0646 \u0639\u0631\u0648\u0633"],
    "BIZERTE": ["bizerte", "\u0628\u0646\u0632\u0631\u062a"],
    "GABES": ["gabes", "\u0642\u0627\u0628\u0633"],
    "GAFSA": ["gafsa", "\u0642\u0641\u0635\u0629"],
    "JENDOUBA": ["jendouba", "jandouba", "\u062c\u0646\u062f\u0648\u0628\u0629"],
    "KAIROUAN": ["kairouan", "\u0627\u0644\u0642\u064a\u0631\u0648\u0627\u0646"],
    "KASSERINE": ["kasserine", "\u0627\u0644\u0642\u0635\u0631\u064a\u0646"],
    "KEBILI": ["kebili", "kbili", "\u0642\u0628\u0644\u064a"],
    "KEF": ["kef", "le kef", "\u0627\u0644\u0643\u0627\u0641"],
    "MAHDIA": ["mahdia", "\u0627\u0644\u0645\u0647\u062f\u064a\u0629"],
    "MANOUBA": ["manouba", "\u0645\u0646\u0648\u0628\u0629"],
    "MEDENINE": ["medenine", "\u0645\u062f\u0646\u064a\u0646"],
    "MONASTIR": ["monastir", "\u0627\u0644\u0645\u0646\u0633\u062a\u064a\u0631"],
    "NABEUL": ["nabeul", "hammamet", "kelibia", "k\u00e9libia", "\u0646\u0627\u0628\u0644", "\u062d\u0645\u0627\u0645\u0627\u062a", "\u0642\u0644\u064a\u0628\u064a\u0629"],
    "SFAX": ["sfax", "\u0635\u0641\u0627\u0642\u0633"],
    "SIDI_BOUZID": ["sidi bouzid", "sidibouzid", "\u0633\u064a\u062f\u064a \u0628\u0648\u0632\u064a\u062f"],
    "SILIANA": ["siliana", "\u0633\u0644\u064a\u0627\u0646\u0629"],
    "SOUSSE": ["sousse", "sousa", "\u0633\u0648\u0633\u0629"],
    "TATAOUINE": ["tataouine", "\u062a\u0637\u0627\u0648\u064a\u0646"],
    "TOZEUR": ["tozeur", "\u062a\u0648\u0632\u0631"],
    "TUNIS": ["tunis", "la marsa", "marsa", "carthage", "\u062a\u0648\u0646\u0633", "\u0627\u0644\u0645\u0631\u0633\u0649"],
    "ZAGHOUAN": ["zaghouan", "\u0632\u063a\u0648\u0627\u0646"],
}

NEARBY_GOUVERNORATES: Dict[str, List[str]] = {
    "ARIANA": ["TUNIS", "MANOUBA", "BEN_AROUS", "BIZERTE", "NABEUL"],
    "TUNIS": ["ARIANA", "BEN_AROUS", "MANOUBA", "NABEUL", "BIZERTE"],
    "BEN_AROUS": ["TUNIS", "ARIANA", "MANOUBA", "NABEUL", "ZAGHOUAN"],
    "MANOUBA": ["TUNIS", "ARIANA", "BEN_AROUS", "BEJA", "ZAGHOUAN"],
    "NABEUL": ["BEN_AROUS", "TUNIS", "SOUSSE", "ZAGHOUAN", "ARIANA"],
    "BIZERTE": ["ARIANA", "TUNIS", "BEJA", "JENDOUBA"],
    "SOUSSE": ["MONASTIR", "MAHDIA", "KAIROUAN", "NABEUL", "SIDI_BOUZID"],
    "MONASTIR": ["SOUSSE", "MAHDIA", "KAIROUAN"],
    "MAHDIA": ["MONASTIR", "SFAX", "SIDI_BOUZID", "KAIROUAN"],
    "SFAX": ["MAHDIA", "SIDI_BOUZID", "GABES", "KAIROUAN"],
    "KAIROUAN": ["SILIANA", "SOUSSE", "MONASTIR", "MAHDIA", "SIDI_BOUZID", "KASSERINE"],
    "BEJA": ["JENDOUBA", "KEF", "SILIANA", "BIZERTE", "MANOUBA"],
}

STOPWORDS = {
    "en": {"the", "and", "for", "with", "that", "this", "from", "want", "need", "please"},
    "fr": {"les", "des", "pour", "avec", "dans", "une", "vous", "merci", "besoin", "voudrais"},
    "ar": {"\u0627\u0644", "\u0645\u0646", "\u0639\u0644\u0649", "\u0641\u064a", "\u0645\u0639", "\u0627\u0644\u0649"},
}

MUST_HAVE_KEYWORDS = {
    "garage",
    "garden",
    "jardin",
    "pool",
    "parking",
    "balcony",
    "terrace",
    "elevator",
    "furnished",
    "metro",
    "school",
    "security",
    "\u062d\u062f\u064a\u0642\u0629",
    "\u0645\u0631\u0622\u0628",
    "\u0645\u0633\u0628\u062d",
    "\u0645\u0635\u0639\u062f",
}

LOW_BUDGET_CUES = (
    "low budget",
    "lowest budget",
    "lowest budget possible",
    "lowest badget",
    "lowest badget possible",
    "lowest budjet",
    "lowest budjet possible",
    "cheap",
    "affordable",
    "not much money",
    "tight budget",
    "student budget",
    "low badget",
    "pas cher",
    "budget limite",
    "petit budget",
    "\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0636\u0639\u064a\u0641\u0629",
    "\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0642\u0644\u064a\u0644\u0629",
    "\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0635\u063a\u064a\u0631\u0629",
    "\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0645\u062d\u062f\u0648\u062f\u0629",
    "\u0627\u0642\u0644 \u0633\u0639\u0631",
    "\u0628\u0627\u0642\u0644 \u0633\u0639\u0631",
    "\u0639\u0644\u0649 \u0642\u062f \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
    "\u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0636\u0639\u064a\u0641\u0629",
    "\u0631\u062e\u064a\u0635",
    "\u0627\u0631\u062e\u0635",
)

POSITIVE_REPLIES = {
    "yes",
    "yeah",
    "yep",
    "sure",
    "oui",
    "daccord",
    "ok",
    "okay",
    "\u0646\u0639\u0645",
    "\u0627\u0648\u0643",
    "\u0627\u062c\u0644",
}

INTENT_SWITCH_CUES = (
    "no, i mean",
    "no i mean",
    "i mean",
    "actually",
    "instead",
    "rather",
    "non je veux",
    "mais je veux",
    "plutot",
    "\u0644\u0627 \u0642\u0635\u062f\u064a",
    "\u0628\u0644",
)

FAREWELL_CUES = {
    "bye",
    "goodbye",
    "see you",
    "thanks bye",
    "thank you bye",
    "thanks",
    "thank you",
    "thx",
    "merci",
    "au revoir",
    "\u0634\u0643\u0631\u0627",
    "\u0645\u0639 \u0627\u0644\u0633\u0644\u0627\u0645\u0629",
    "\u0628\u0627\u064a",
}

BUDGET_ADJUSTMENT_CUES = (
    "adjust budget",
    "increase budget",
    "raise budget",
    "change budget",
    "update budget",
    "new budget",
    "budget up",
    "budget higher",
    "adjust the budget",
    "make the budget",
    "set budget",
    "fix budget",
    "adjust badget",
    "adjust budjet",
    "change badget",
    "change budjet",
    "modifier le budget",
    "augmenter le budget",
    "changer le budget",
    "\u0646\u0639\u062f\u0644 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
    "\u0639\u062f\u0644 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
    "\u0632\u064a\u062f \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
    "\u063a\u064a\u0631 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
)

AREA_EXPANSION_CUES = (
    "expand nearby",
    "expand area",
    "expand the area",
    "nearby areas",
    "other areas",
    "near areas",
    "outside this area",
    "search nearby",
    "wider area",
    "elargir la zone",
    "zone proche",
    "zones proches",
    "regions proches",
    "\u062a\u0648\u0633\u064a\u0639 \u0627\u0644\u0645\u0646\u0637\u0642\u0629",
    "\u0645\u0646\u0627\u0637\u0642 \u0642\u0631\u064a\u0628\u0629",
    "\u0645\u0646\u0627\u0637\u0642 \u0627\u062e\u0631\u0649",
    "\u0648\u0633\u0639 \u0627\u0644\u0628\u062d\u062b",
)

NO_EXPANSION_CUES = (
    "no expansion",
    "no nearby",
    "not nearby",
    "without expansion",
    "no outside area",
    "do not expand",
    "dont expand",
    "pas d expansion",
    "pas de zone proche",
    "sans extension",
    "\u0645\u0627 \u062a\u0648\u0633\u0639\u0634",
    "\u0645\u0627 \u062a\u0648\u0633\u0639",
    "\u0628\u0644\u0627 \u062a\u0648\u0633\u064a\u0639",
)

STRICT_BUDGET_CUES = (
    "keep budget strict",
    "budget strict",
    "strict budget",
    "do not suggest above",
    "dont suggest above",
    "not above budget",
    "no more than",
    "max means max",
    "ne depasse pas",
    "budget strictement",
    "\u0645\u0627 \u062a\u062a\u0639\u062f\u0627\u0634 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629",
    "\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0635\u0627\u0631\u0645\u0629",
)

DIRECTIVE_ONLY_DATABASE_CUES = (
    "no demo",
    "no demo properties",
    "from your database",
    "database only",
    "real properties only",
)

DIRECTIVE_MEDIA_CUES = (
    "with images",
    "with photos",
    "photo only",
    "images only",
    "contains images",
)

DIRECTIVE_VERIFIED_CUES = (
    "verified only",
    "only verified",
    "verified properties",
)

MONEY_RE = re.compile(
    r"(?<!\d)(?:\d{1,3}(?:[ ,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?:\s*[kKmM]\b)?(?!\d)"
)
ARABIC_CHAR_TRANSLATION = str.maketrans(
    {
        "\u0623": "\u0627",
        "\u0625": "\u0627",
        "\u0622": "\u0627",
        "\u0671": "\u0627",
        "\u0624": "\u0648",
        "\u0626": "\u064a",
        "\u0649": "\u064a",
        "\u0629": "\u0647",
        "\u0640": "",
    }
)

DEFAULT_TYPO_TOKEN_MAP = {
    "wanaa": "wanna",
    "wana": "wanna",
    "wan": "want",
    "hous": "house",
    "houz": "house",
    "budjet": "budget",
    "badget": "budget",
    "studiant": "student",
    "maried": "married",
    "famly": "family",
}
DEFAULT_TYPO_PHRASE_MAP = {
    "wanaa by": "wanna buy",
    "wana by": "wanna buy",
    "i by a hous": "i buy a house",
}


# Loads typo lexicon.
def load_typo_lexicon() -> Tuple[Dict[str, str], List[Tuple[str, str]]]:
    token_map = dict(DEFAULT_TYPO_TOKEN_MAP)
    phrase_map = dict(DEFAULT_TYPO_PHRASE_MAP)
    lexicon_path = Path(__file__).resolve().parent / "data" / "typo_lexicon_en.json"
    if lexicon_path.exists():
        try:
            payload = json.loads(lexicon_path.read_text(encoding="utf-8"))
            if isinstance(payload, dict):
                raw_tokens = payload.get("token_map")
                raw_phrases = payload.get("phrase_map")
                if isinstance(raw_tokens, dict):
                    for source, target in raw_tokens.items():
                        src = str(source or "").strip().lower()
                        dst = str(target or "").strip().lower()
                        if src and dst:
                            token_map[src] = dst
                if isinstance(raw_phrases, dict):
                    for source, target in raw_phrases.items():
                        src = str(source or "").strip().lower()
                        dst = str(target or "").strip().lower()
                        if src and dst:
                            phrase_map[src] = dst
        except (OSError, ValueError, TypeError, json.JSONDecodeError):
            pass

    sorted_phrases = sorted(phrase_map.items(), key=lambda item: len(item[0]), reverse=True)
    return token_map, sorted_phrases


EN_TYPO_TOKEN_MAP, EN_TYPO_PHRASE_MAP = load_typo_lexicon()


# Applies english typo normalization.
def apply_english_typo_normalization(text: str) -> str:
    normalized = text
    for source, target in EN_TYPO_PHRASE_MAP:
        pattern = r"(?<!\w)" + re.escape(source) + r"(?!\w)"
        normalized = re.sub(pattern, target, normalized)

    if not EN_TYPO_TOKEN_MAP:
        return normalized

    return re.sub(
        r"[a-z]+",
        lambda match: EN_TYPO_TOKEN_MAP.get(match.group(0), match.group(0)),
        normalized,
    )

# Handles env float.
def env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return default
    return value if math.isfinite(value) else default

SCORING = {
    "transaction_match": env_float("AI_SCORE_TRANSACTION_MATCH", 41.0),
    "transaction_mismatch": env_float("AI_SCORE_TRANSACTION_MISMATCH", -44.0),
    "type_match": env_float("AI_SCORE_TYPE_MATCH", 19.0),
    "type_mismatch": env_float("AI_SCORE_TYPE_MISMATCH", -9.0),
    "location_match": env_float("AI_SCORE_LOCATION_MATCH", 30.0),
    "location_alt_match": env_float("AI_SCORE_LOCATION_ALT_MATCH", 22.0),
    "nearby_location": env_float("AI_SCORE_NEARBY_LOCATION", 12.0),
    "location_mismatch": env_float("AI_SCORE_LOCATION_MISMATCH", -5.0),
    "budget_fit": env_float("AI_SCORE_BUDGET_FIT", 28.0),
    "budget_near": env_float("AI_SCORE_BUDGET_NEAR", 18.0),
    "budget_stretch": env_float("AI_SCORE_BUDGET_STRETCH", 9.0),
    "budget_far_penalty_scale": env_float("AI_SCORE_BUDGET_FAR_PENALTY_SCALE", 36.0),
    "budget_candidate_close": env_float("AI_SCORE_BUDGET_CANDIDATE_CLOSE", 22.0),
    "family_surface": env_float("AI_SCORE_FAMILY_SURFACE", 8.0),
    "family_surface_penalty": env_float("AI_SCORE_FAMILY_SURFACE_PENALTY", -6.0),
    "family_bedrooms": env_float("AI_SCORE_FAMILY_BEDROOMS", 9.0),
    "family_bedrooms_partial": env_float("AI_SCORE_FAMILY_BEDROOMS_PARTIAL", 4.0),
    "family_bedrooms_penalty": env_float("AI_SCORE_FAMILY_BEDROOMS_PENALTY", -11.0),
    "family_bathrooms": env_float("AI_SCORE_FAMILY_BATHROOMS", 5.0),
    "family_bathrooms_penalty": env_float("AI_SCORE_FAMILY_BATHROOMS_PENALTY", -4.0),
    "must_have_match_per_item": env_float("AI_SCORE_MUST_HAVE_PER_ITEM", 3.5),
    "must_have_miss_penalty": env_float("AI_SCORE_MUST_HAVE_MISS_PENALTY", -4.0),
    "query_match_per_token": env_float("AI_SCORE_QUERY_PER_TOKEN", 1.35),
    "query_match_cap": env_float("AI_SCORE_QUERY_CAP", 8.0),
    "freshness_cap": env_float("AI_SCORE_FRESHNESS_CAP", 2.5),
}


@dataclass
class Intent:
    language: str = "en"
    transaction_type: Optional[str] = None
    property_type: Optional[str] = None
    gouvernorate: Optional[str] = None
    gouvernorates: Optional[List[str]] = None
    min_budget: Optional[float] = None
    max_budget: Optional[float] = None
    budget_band: Optional[str] = None
    budget_candidates: Optional[List[float]] = None
    budget_is_target: bool = False
    family: Optional[Dict[str, Any]] = None
    must_haves: Optional[List[str]] = None
    low_budget_mode: bool = False
    needs_clarification: bool = False
    missing_fields: Optional[List[str]] = None
    query_tokens: Optional[List[str]] = None
    micro_area_hints: Optional[List[str]] = None
    strict_budget_cap: bool = False
    strict_location_only: bool = False
    allow_nearby_expansion: bool = False
    requires_media: bool = False
    requires_verified: bool = False
    database_only: bool = False

    # Handles as profile.
    def as_profile(self) -> Dict[str, Any]:
        return asdict(self)


# Normalizes locale.
def normalize_locale(value: Any) -> str:
    raw = str(value or "").strip().lower()
    if raw.startswith("fr"):
        return "fr"
    if raw.startswith("ar"):
        return "ar"
    return "en"


# Normalizes digits.
def normalize_digits(text: str) -> str:
    if not text:
        return ""
    arabic_indic = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"
    eastern_arabic = "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9"
    translation = {ord(ch): str(idx) for idx, ch in enumerate(arabic_indic)}
    translation.update({ord(ch): str(idx) for idx, ch in enumerate(eastern_arabic)})
    output = text.translate(translation)
    return output.replace("\u066B", ".").replace("\u066C", ",")


# Normalizes text.
def normalize_text(text: str) -> str:
    normalized = normalize_digits(str(text or ""))
    normalized = normalized.translate(ARABIC_CHAR_TRANSLATION)
    normalized = normalized.lower().strip()
    return apply_english_typo_normalization(normalized)


# Handles contains arabic.
def contains_arabic(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text or ""))


# Detects language.
def detect_language(text: str, locale_hint: Optional[str]) -> str:
    if locale_hint in {"en", "fr", "ar"}:
        return locale_hint

    cleaned = normalize_text(text)
    if re.search(r"[\u0600-\u06FF]", cleaned):
        return "ar"

    fr_hints = ("bonjour", "salut", "appartement", "location", "achat", "maison", "famille")
    en_hints = ("hello", "house", "apartment", "rent", "buy", "family", "budget")
    fr_score = sum(1 for hint in fr_hints if hint in cleaned)
    en_score = sum(1 for hint in en_hints if hint in cleaned)
    if fr_score > en_score and fr_score > 0:
        return "fr"
    return "en"


# Handles tokenize.
def tokenize(text: str, language: str) -> List[str]:
    normalized = normalize_text(text)
    if not normalized:
        return []
    tokens = [token.strip() for token in re.split(r"[^\w\u0600-\u06FF]+", normalized) if token.strip()]
    stopwords = STOPWORDS.get(language, STOPWORDS["en"])
    cleaned = [token for token in tokens if len(token) >= 3 and token not in stopwords]
    seen: set[str] = set()
    unique: List[str] = []
    for token in cleaned:
        if token in seen:
            continue
        seen.add(token)
        unique.append(token)
    return unique[:40]


# Handles levenshtein distance.
def levenshtein_distance(a: str, b: str, max_distance: int = 2) -> int:
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    if abs(len(a) - len(b)) > max_distance:
        return max_distance + 1

    previous = list(range(len(b) + 1))
    for i, a_char in enumerate(a, start=1):
        current = [i]
        min_row = current[0]
        for j, b_char in enumerate(b, start=1):
            insertions = current[j - 1] + 1
            deletions = previous[j] + 1
            substitutions = previous[j - 1] + (0 if a_char == b_char else 1)
            best = min(insertions, deletions, substitutions)
            current.append(best)
            min_row = min(min_row, best)
        if min_row > max_distance:
            return max_distance + 1
        previous = current
    return previous[-1]


# Handles contains fuzzy keyword.
def contains_fuzzy_keyword(
    text: str,
    aliases: Sequence[str],
    max_distance: int = 1,
    fuzzy_min_len: int = 5,
) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False

    tokens = [token for token in re.split(r"[^\w\u0600-\u06FF]+", normalized) if token]
    for alias in aliases:
        normalized_alias = normalize_text(alias)
        if not normalized_alias:
            continue
        if normalized_alias in normalized:
            return True

        if " " in normalized_alias:
            continue

        alias_len = len(normalized_alias)
        if alias_len < fuzzy_min_len:
            continue

        alias_has_arabic = contains_arabic(normalized_alias)
        for token in tokens:
            if abs(len(token) - alias_len) > max_distance:
                continue
            if alias_has_arabic and token and normalized_alias and token[0] != normalized_alias[0]:
                # Reduce Arabic fuzzy collisions when first letters differ.
                continue
            if levenshtein_distance(token, normalized_alias, max_distance=max_distance) <= max_distance:
                return True
    return False


# Handles to number.
def to_number(value: Any) -> Optional[float]:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        number = float(value)
        return number if math.isfinite(number) else None

    raw = normalize_text(str(value))
    if not raw:
        return None

    compact = raw.replace(" ", "")
    if compact.count(",") > 0 and compact.count(".") == 0:
        compact = compact.replace(",", ".")
    compact = compact.replace(",", "")
    try:
        number = float(compact)
    except ValueError:
        return None
    return number if math.isfinite(number) else None


# Parses money candidates.
def parse_money_candidates(text: str) -> List[float]:
    normalized = normalize_text(text)
    if not normalized:
        return []

    candidates: List[float] = []
    for match in MONEY_RE.findall(normalized):
        token = match.strip().lower().replace(" ", "")
        multiplier = 1.0
        if token.endswith("k"):
            multiplier = 1000.0
            token = token[:-1]
        elif token.endswith("m"):
            multiplier = 1_000_000.0
            token = token[:-1]

        if token.count(",") > 0 and token.count(".") == 0:
            token = token.replace(",", ".")
        token = token.replace(",", "")
        try:
            value = float(token) * multiplier
        except ValueError:
            continue

        if 100 <= value <= 20_000_000:
            candidates.append(round(value, 2))
    return sorted(set(candidates))


# Parses budget.
def parse_budget(text: str) -> Tuple[Optional[float], Optional[float], List[float], bool]:
    normalized = normalize_text(text)
    if not normalized:
        return None, None, [], False
    candidates = parse_money_candidates(normalized)
    if not candidates:
        return None, None, [], False

    between_match = re.search(
        r"(?:between|entre|from|\u0628\u064a\u0646)\s+([\d.,kKmM\s]+)\s+(?:and|et|to|\u0627\u0644\u0649|\u0625\u0644\u0649|\u0648)\s+([\d.,kKmM\s]+)",
        normalized,
    )
    if between_match:
        low_values = parse_money_candidates(between_match.group(1))
        high_values = parse_money_candidates(between_match.group(2))
        if low_values and high_values:
            low = min(low_values[0], high_values[0])
            high = max(low_values[0], high_values[0])
            return low, high, candidates, False

    max_match = re.search(r"(?:max|maximum|under|less than|moins de|\u0627\u0642\u0644 \u0645\u0646)\s+([\d.,kKmM\s]+)", normalized)
    min_match = re.search(r"(?:min|minimum|above|at least|plus de|\u0627\u0643\u062b\u0631 \u0645\u0646)\s+([\d.,kKmM\s]+)", normalized)
    if max_match:
        max_values = parse_money_candidates(max_match.group(1))
        max_budget = max_values[0] if max_values else candidates[-1]
        min_budget = None
        if min_match:
            min_values = parse_money_candidates(min_match.group(1))
            min_budget = min_values[0] if min_values else None
        return min_budget, max_budget, candidates, False

    arabic_budget_cues = (
        "\u0645\u064a\u0632\u0627\u0646\u064a\u0629",  # ميزانية
        "\u0645\u064a\u0632\u0627\u0646\u064a\u0647",  # ميزانيه
        "\u062f\u064a\u0646\u0627\u0631",              # دينار
        "\u062f\u062a",                                # دت
    )
    budget_cue = bool(
        re.search(
            r"(budget|budjet|badget|max|prix|dt|tnd|dinar|loyer|rent|sale|\u062f\u064a\u0646\u0627\u0631|\u0645\u064a\u0632\u0627\u0646\u064a\u0647)",
            normalized,
        )
    ) or any(normalize_text(cue) in normalized for cue in arabic_budget_cues)
    if budget_cue:
        if len(candidates) == 1:
            return None, candidates[0], candidates, True
        return candidates[0], candidates[-1], candidates, False

    if re.fullmatch(r"\s*[\d.,kKmM\s]+\s*", normalized):
        return None, candidates[-1], candidates, True

    # Fallback: in noisy requests, users often provide only one amount without "budget/max".
    # Example: "wanaa by a hous 300k in tunis very cheep".
    if len(candidates) == 1 and re.search(
        r"(buy|purchase|sale|sell|rent|location|louer|house|hous|home|apartment|appartement|villa|land|property|dar|kra|lkra|krea|looking for|cherche)",
        normalized,
    ):
        return None, candidates[0], candidates, True

    return None, None, candidates, False

# Infers transaction type.
def infer_transaction_type(text: str) -> Optional[str]:
    value = normalize_text(text)
    if not value:
        return None

    # Direct Arabic cues (word-boundary regex can be fragile with mixed-script text).
    if any(
        cue in value
        for cue in (
            normalize_text("\u0643\u0631\u0627\u0621"),     # كراء
            normalize_text("\u0644\u0644\u0643\u0631\u0627\u0621"),  # للكراء
            normalize_text("\u0627\u064a\u062c\u0627\u0631"), # ايجار
            normalize_text("\u0625\u064a\u062c\u0627\u0631"), # إيجار
        )
    ):
        return "RENT"
    if any(
        cue in value
        for cue in (
            normalize_text("\u0634\u0631\u0627\u0621"),  # شراء
            normalize_text("\u0628\u064a\u0639"),        # بيع
            normalize_text("\u0644\u0644\u0628\u064a\u0639"), # للبيع
        )
    ):
        return "SALE"

    rent_keywords = (
        "rent", "rental", "lease", "location", "louer", "loc", "locat", "loyer",
        "كراء", "ايجار", "إيجار", "للكراء", "kra", "lkra", "krea", "kraa", "lkraa", "kre"
    )
    sale_keywords = (
        "buy", "purchase", "sale", "sell", "acheter", "achat", "vente", "vendre",
        "شراء", "بيع", "للبيع"
    )
    # Handles contains exact keyword.
    def contains_exact_keyword(keywords: Sequence[str]) -> bool:
        for keyword in keywords:
            keyword_norm = normalize_text(keyword)
            if not keyword_norm:
                continue
            pattern = r"(?<!\w)" + re.escape(keyword_norm) + r"(?!\w)"
            if re.search(pattern, value):
                return True
        return False

    if contains_exact_keyword(rent_keywords):
        return "RENT"
    if contains_exact_keyword(sale_keywords):
        return "SALE"
    if re.search(r"\bby\s+(?:a|an|the)?\s*(house|hous|home|villa|apartment|appartement|land|property)\b", value):
        return "SALE"
    return None

# Infers property type.
def infer_property_type(text: str) -> Optional[str]:
    value = normalize_text(text)
    if not value:
        return None

    mapping: Dict[str, Sequence[str]] = {
        "APARTMENT": ("apartment", "appartement", "appart", "flat", "apt", "appartment", "\u0634\u0642\u0629"),
        "HOUSE": ("house", "home", "hous", "maison", "dar", "homee", "\u062f\u0627\u0631"),
        "VILLA": ("villa", "vila"),
        "LAND": ("land", "terrain", "plot", "lot", "\u0627\u0631\u0636", "\u0623\u0631\u0636"),
        "COMMERCIAL": ("commercial", "office", "shop", "bureau", "local", "store"),
    }
    for property_type, aliases in mapping.items():
        # Keep fuzzy matching only on longer aliases to avoid false triggers
        # like "low" -> "lot" (LAND) in budget-related user messages.
        if contains_fuzzy_keyword(value, aliases, max_distance=1, fuzzy_min_len=5):
            return property_type
    return None


# Infers gouvernorates.
def infer_gouvernorates(text: str) -> List[str]:
    value = normalize_text(text)
    if not value:
        return []

    found: List[Tuple[int, str]] = []
    for gouvernorate, aliases in GOUVERNORATE_ALIASES.items():
        min_pos: Optional[int] = None
        for alias in aliases:
            alias_norm = normalize_text(alias)
            if not alias_norm:
                continue
            pattern = r"(?<!\w)" + re.escape(alias_norm) + r"(?!\w)"
            match = re.search(pattern, value)
            if match and (min_pos is None or match.start() < min_pos):
                min_pos = match.start()
        if min_pos is not None:
            found.append((min_pos, gouvernorate))

    found.sort(key=lambda item: item[0])
    ordered: List[str] = []
    for _, gouvernorate in found:
        if gouvernorate not in ordered:
            ordered.append(gouvernorate)

    if ordered:
        return ordered

    # Arabic substring fallback for mixed-script or punctuation-heavy messages.
    if contains_arabic(value):
        for gouvernorate, aliases in GOUVERNORATE_ALIASES.items():
            for alias in aliases:
                alias_norm = normalize_text(alias)
                if alias_norm and contains_arabic(alias_norm) and alias_norm in value:
                    if gouvernorate not in ordered:
                        ordered.append(gouvernorate)
                    break
        if ordered:
            return ordered

    # Fuzzy fallback for common typos (ex: "arianaa", "manoubaa", "tnuis")
    for gouvernorate, aliases in GOUVERNORATE_ALIASES.items():
        if contains_fuzzy_keyword(value, aliases, max_distance=1):
            ordered.append(gouvernorate)

    return ordered


# Infers micro area hints.
def infer_micro_area_hints(text: str) -> List[str]:
    normalized = normalize_text(text)
    if not normalized:
        return []

    hints: List[str] = []
    allow_single_word_micro = {
        "marsa",
        "lac",
        "ennasr",
        "ennasser",
        "carthage",
        "hammamet",
        "kelibia",
        "manzah",
        "bardo",
    }
    for gouvernorate, aliases in GOUVERNORATE_ALIASES.items():
        canonical = normalize_text(gouvernorate.replace("_", " "))
        for alias in aliases:
            alias_norm = normalize_text(alias)
            if not alias_norm or alias_norm == canonical:
                continue
            # Skip very short aliases to avoid false positives.
            if len(alias_norm) < 4:
                continue
            # Keep micro-area hints meaningful: avoid turning governorate names
            # (often single-word aliases) into over-strict neighborhood filters.
            if " " not in alias_norm and alias_norm not in allow_single_word_micro:
                continue
            pattern = r"(?<!\w)" + re.escape(alias_norm) + r"(?!\w)"
            if re.search(pattern, normalized) and alias_norm not in hints:
                hints.append(alias_norm)
    return hints[:6]


# Detects low budget mode.
def detect_low_budget_mode(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if any(normalize_text(cue) in normalized for cue in LOW_BUDGET_CUES):
        return True
    return bool(
        re.search(
            r"(?:low\s+b(?:u|a)d(?:g|j)e?t|very\s+cheap|student\s+budget|"
            r"\b(?:\u0628)?\u0627\u0642\u0644\s+\u0633\u0639\u0631\b|"
            r"\u0645\u064a\u0632\u0627\u0646\u064a\u0647\s+(?:\u0636\u0639\u064a\u0641\u0647|\u0642\u0644\u064a\u0644\u0647|\u0635\u063a\u064a\u0631\u0647|\u0645\u062d\u062f\u0648\u062f\u0647)|"
            r"\b\u0627\u0631\u062e\u0635\b)",
            normalized,
        )
    )


# Infers budget band.
def infer_budget_band(transaction_type: Optional[str], max_budget: Optional[float], low_budget_mode: bool) -> Optional[str]:
    if low_budget_mode and max_budget is None:
        return "low"
    if max_budget is None:
        return None

    if transaction_type == "SALE":
        if max_budget <= 200_000:
            return "low"
        if max_budget <= 500_000:
            return "medium"
        return "high"

    if transaction_type == "RENT":
        if max_budget <= 1_000:
            return "low"
        if max_budget <= 2_000:
            return "medium"
        return "high"

    if max_budget <= 1_500:
        return "low"
    if max_budget <= 3_500:
        return "medium"
    return "high"


# Handles default low budget cap.
def default_low_budget_cap(transaction_type: Optional[str]) -> float:
    # Safety cap used when user says "low budget" without giving an explicit number.
    # This avoids returning expensive outliers as "strong matches".
    if transaction_type == "SALE":
        return env_float("AI_LOW_BUDGET_DEFAULT_SALE_CAP", 250_000.0)
    if transaction_type == "RENT":
        return env_float("AI_LOW_BUDGET_DEFAULT_RENT_CAP", 1_500.0)
    return env_float("AI_LOW_BUDGET_DEFAULT_GENERIC_CAP", 2_000.0)


# Handles estimate required bedrooms.
def estimate_required_bedrooms(adults: int, children: int) -> Tuple[int, int]:
    safe_adults = max(1, int(adults))
    safe_children = max(0, int(children))

    # Adults can typically share one room per pair.
    adult_rooms = max(1, math.ceil(safe_adults / 2))

    # Minimum accepts 3 kids sharing one room, target is 2 kids per room.
    min_children_rooms = math.ceil(safe_children / 3) if safe_children > 0 else 0
    target_children_rooms = math.ceil(safe_children / 2) if safe_children > 0 else 0
    return adult_rooms + min_children_rooms, adult_rooms + target_children_rooms


# Handles estimate required bathrooms.
def estimate_required_bathrooms(household_size: int) -> int:
    if household_size <= 2:
        return 1
    if household_size <= 5:
        return 2
    return 3


# Infers family profile.
def infer_family_profile(text: str) -> Dict[str, Any]:
    value = normalize_text(text)
    married_markers = ("married", "couple", "wife", "husband", "famille", "mari", "marie", "\u0645\u062a\u0632\u0648\u062c", "\u0639\u0627\u0626\u0644\u0629")
    single_markers = ("single", "alone", "celibataire", "\u0627\u0639\u0632\u0628", "\u0645\u0646\u0641\u0631\u062f")
    student_markers = ("student", "studiant", "etudiant", "etudiante", "\u0637\u0627\u0644\u0628", "\u0637\u0627\u0644\u0628\u0629")
    is_student = any(marker in value for marker in student_markers)

    marital_status = "unknown"
    if any(marker in value for marker in married_markers):
        marital_status = "married"
    elif any(marker in value for marker in single_markers):
        marital_status = "single"
    elif is_student:
        marital_status = "single"

    adults = 2 if marital_status == "married" else 1
    adults_match = re.search(r"(\d{1,2})\s*(adults?|adultes?)", value)
    if adults_match:
        parsed = to_number(adults_match.group(1))
        if parsed and parsed >= 1:
            adults = int(parsed)

    children = 0
    children_match = re.search(r"(\d{1,2})\s*(kids?|children|child|enfants?|\u0627\u0637\u0641\u0627\u0644|\u0623\u0637\u0641\u0627\u0644|\u0637\u0641\u0644)", value)
    if children_match:
        parsed = to_number(children_match.group(1))
        if parsed and parsed >= 0:
            children = int(parsed)
    elif any(token in value for token in ["kids", "children", "enfants", "\u0627\u0637\u0641\u0627\u0644", "\u0623\u0637\u0641\u0627\u0644"]):
        children = 1

    total_people = None
    total_people_match = re.search(r"(\d{1,2})\s*(?:persons?|personnes|people|\u0627\u0634\u062e\u0627\u0635|\u0623\u0634\u062e\u0627\u0635)", value)
    if total_people_match:
        parsed_total = to_number(total_people_match.group(1))
        if parsed_total and parsed_total >= 1:
            total_people = int(parsed_total)
    if total_people is None:
        family_size_match = re.search(r"(?:family|famille|household)\s*(?:of)?\s*(\d{1,2})", value)
        if family_size_match:
            parsed_family = to_number(family_size_match.group(1))
            if parsed_family and parsed_family >= 1:
                total_people = int(parsed_family)

    if total_people is not None:
        if adults_match and not children_match:
            children = max(0, total_people - adults)
        elif children_match and not adults_match:
            default_adults = 2 if marital_status == "married" else 1
            adults = max(default_adults, total_people - children)
        elif not adults_match and not children_match:
            if marital_status == "married":
                adults = 2
            elif any(token in value for token in ("family", "famille", "household")) and total_people >= 2:
                adults = 2
            else:
                adults = 1
            children = max(0, total_people - adults)

    household_size = max(1, adults + children)
    required_bedrooms_min, required_bedrooms_target = estimate_required_bedrooms(adults, children)
    explicit_bedrooms_match = re.search(
        r"(?:at\s+least\s+|minimum\s+|min\s+)?(\d{1,2})\s*(?:\+)?\s*(?:bedrooms?|rooms?|br|chambres?)",
        value,
    )
    if explicit_bedrooms_match:
        parsed_bedrooms = to_number(explicit_bedrooms_match.group(1))
        if parsed_bedrooms and parsed_bedrooms >= 1:
            required_bedrooms_min = max(required_bedrooms_min, int(parsed_bedrooms))
            required_bedrooms_target = max(required_bedrooms_target, required_bedrooms_min)
    required_bathrooms_target = estimate_required_bathrooms(household_size)
    return {
        "marital_status": marital_status,
        "adults": adults,
        "children": children,
        "people_mentioned": total_people,
        "household_size": household_size,
        "is_student": is_student,
        "required_bedrooms_min": required_bedrooms_min,
        "required_bedrooms_target": required_bedrooms_target,
        "required_bathrooms_target": required_bathrooms_target,
    }


# Infers must haves.
def infer_must_haves(text: str, language: str) -> List[str]:
    normalized = normalize_text(text)
    if not normalized:
        return []

    detected: List[str] = []
    for keyword in MUST_HAVE_KEYWORDS:
        if normalize_text(keyword) in normalized:
            detected.append(keyword)

    for token in tokenize(normalized, language):
        if token in MUST_HAVE_KEYWORDS and token not in detected:
            detected.append(token)
    return detected[:8]


# Detects budget adjustment request.
def detect_budget_adjustment_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if any(cue in normalized for cue in BUDGET_ADJUSTMENT_CUES):
        return True
    return bool(
        re.search(
            r"(?:adjust|change|update|raise|increase|set|make)\s+(?:the\s+)?b(?:u|a)d(?:g|j)e?t",
            normalized,
        )
    )


# Detects area expansion request.
def detect_area_expansion_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if any(cue in normalized for cue in AREA_EXPANSION_CUES):
        return True
    return bool(
        re.search(
            r"(?:expand|search|look)\s+(?:to|in|for)?\s*(?:nearby|other|wider)\s+(?:area|areas|zones?)",
            normalized,
        )
    )


# Detects no expansion request.
def detect_no_expansion_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if any(cue in normalized for cue in NO_EXPANSION_CUES):
        return True
    return bool(
        re.search(
            r"(?:no|not|without|dont)\s+(?:nearby|expand|expansion|outside)",
            normalized,
        )
    )


# Detects strict budget request.
def detect_strict_budget_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if any(cue in normalized for cue in STRICT_BUDGET_CUES):
        return True
    return bool(
        re.search(
            r"(?:do\s*not|dont|never|no)\s+suggest\s+above|"
            r"(?:budget)\s+(?:strict|fixed)|"
            r"(?:max)\s+(?:is\s+)?max|"
            r"(?:under|less\s+than|at\s+most|no\s+more\s+than|moins\s+de|au\s+maximum|\u0627\u0642\u0644\s+\u0645\u0646)\s*\d",
            normalized,
        )
    )


# Detects database only request.
def detect_database_only_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    return any(cue in normalized for cue in DIRECTIVE_ONLY_DATABASE_CUES)


# Detects requires media request.
def detect_requires_media_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    return any(cue in normalized for cue in DIRECTIVE_MEDIA_CUES)


# Detects requires verified request.
def detect_requires_verified_request(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    return any(cue in normalized for cue in DIRECTIVE_VERIFIED_CUES)


# Handles is affirmative reply.
def is_affirmative_reply(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    tokens = set(tokenize(normalized, "en")) | set(tokenize(normalized, "fr")) | set(tokenize(normalized, "ar"))
    if tokens.intersection(POSITIVE_REPLIES):
        return True
    return normalized in POSITIVE_REPLIES


# Handles last assistant message.
def last_assistant_message(history: List[Dict[str, Any]]) -> str:
    for entry in reversed(history):
        if str(entry.get("role") or "") == "assistant":
            return str(entry.get("content") or "")
    return ""


# Infers last boolean signal from history.
def infer_last_boolean_signal_from_history(
    history: List[Dict[str, Any]],
    detector: Any,
    limit: int = 12,
) -> bool:
    for content in reversed(recent_user_messages(history, limit=limit)):
        try:
            if detector(content):
                return True
        except Exception:
            continue
    return False


# Returns nearby gouvernorates.
def get_nearby_gouvernorates(primary: List[str], max_count: int = 5) -> List[str]:
    result: List[str] = []
    for gouvernorate in primary:
        for nearby in NEARBY_GOUVERNORATES.get(gouvernorate, []):
            if nearby in primary or nearby in result:
                continue
            result.append(nearby)
            if len(result) >= max_count:
                return result
    return result


# Normalizes gouvernorate.
def normalize_gouvernorate(value: Any) -> Optional[str]:
    normalized = normalize_text(value)
    if not normalized:
        return None

    canonical = normalized.replace("-", " ").replace("_", " ").strip()
    for gouvernorate in GOUVERNORATE_ALIASES.keys():
        if canonical == normalize_text(gouvernorate.replace("_", " ")):
            return gouvernorate

    for gouvernorate, aliases in GOUVERNORATE_ALIASES.items():
        for alias in aliases:
            if canonical == normalize_text(alias):
                return gouvernorate
    return None


# Handles extract candidate bedrooms.
def extract_candidate_bedrooms(candidate: Dict[str, Any]) -> Optional[int]:
    features = candidate.get("features")
    bedrooms: Optional[float] = None

    if isinstance(features, dict):
        bedrooms = (
            to_number(features.get("bedrooms"))
            or to_number(features.get("rooms"))
            or to_number(features.get("nb_rooms"))
            or to_number(features.get("chambres"))
        )
    elif isinstance(features, str):
        normalized_features = normalize_text(features)
        match = re.search(r"(?:bedrooms?|rooms?|chambres?)\s*[:=-]?\s*(\d{1,2})", normalized_features)
        if not match:
            match = re.search(r"(\d{1,2})\s*(?:bedrooms?|rooms?|br|chambres?)", normalized_features)
        if match:
            bedrooms = to_number(match.group(1))

    if bedrooms is None:
        haystack = normalize_text(
            " ".join(
                [
                    str(candidate.get("title") or ""),
                    str(candidate.get("description") or ""),
                ]
            )
        )
        match = re.search(r"(\d{1,2})\s*(?:bedrooms?|rooms?|br|chambres?)", haystack)
        if match:
            bedrooms = to_number(match.group(1))

    if bedrooms is None:
        return None

    rounded = int(round(bedrooms))
    if rounded < 0:
        return None
    return rounded


# Handles selected intent locations.
def selected_intent_locations(intent: Intent) -> List[str]:
    selected = intent.gouvernorates or ([intent.gouvernorate] if intent.gouvernorate else [])
    cleaned: List[str] = []
    for location in selected:
        normalized = normalize_gouvernorate(location)
        if normalized and normalized not in cleaned:
            cleaned.append(normalized)
    return cleaned


# Handles micro hints only alias selected locations.
def micro_hints_only_alias_selected_locations(micro_hints: List[str], selected_locations: List[str]) -> bool:
    if not micro_hints or not selected_locations:
        return False

    normalized_hints = [normalize_text(h) for h in micro_hints if h]
    if not normalized_hints:
        return False

    selected_aliases: set[str] = set()
    for location in selected_locations:
        selected_aliases.add(normalize_text(location.replace("_", " ")))
        for alias in GOUVERNORATE_ALIASES.get(location, []):
            selected_aliases.add(normalize_text(alias))

    return all(hint in selected_aliases for hint in normalized_hints)


# Applies hard constraints.
def apply_hard_constraints(intent: Intent, candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    filtered = list(candidates)

    if intent.transaction_type:
        filtered = [
            candidate
            for candidate in filtered
            if str(candidate.get("transaction_type") or "") == intent.transaction_type
        ]

    if intent.property_type:
        filtered = [
            candidate
            for candidate in filtered
            if str(candidate.get("type") or "") == intent.property_type
        ]

    family = intent.family or {}
    household_size = int(family.get("household_size") or 1)
    is_single_student_low_budget = bool(intent.low_budget_mode and (family.get("is_student") or household_size <= 1))
    min_bedrooms = int(family.get("required_bedrooms_min") or 0)
    if min_bedrooms > 0:
        room_counts = {id(candidate): extract_candidate_bedrooms(candidate) for candidate in filtered}
        room_informed = [candidate for candidate in filtered if room_counts.get(id(candidate)) is not None]
        if room_informed:
            filtered = [
                candidate
                for candidate in filtered
                if (room_counts.get(id(candidate)) is None or room_counts.get(id(candidate), 0) >= min_bedrooms)
            ]

    if is_single_student_low_budget:
        # Student + low-budget guardrail: keep compact homes and avoid oversizing (3+ bedrooms).
        room_counts = {id(candidate): extract_candidate_bedrooms(candidate) for candidate in filtered}
        filtered = [
            candidate
            for candidate in filtered
            if room_counts.get(id(candidate)) is None or room_counts.get(id(candidate), 0) <= 2
        ]

    selected_locations = selected_intent_locations(intent)
    if selected_locations:
        allowed_locations = set(selected_locations)
        filtered = [
            candidate
            for candidate in filtered
            if normalize_gouvernorate(candidate.get("gouvernorats")) in allowed_locations
        ]

    if intent.max_budget is not None:
        # For target budgets (e.g. "budget 1000"), we previously used a symmetric +/-10%.
        # This was flawed as it filtered out cheaper options. Now we only cap the max.
        if intent.strict_budget_cap:
            min_allowed = None
            max_allowed = intent.max_budget
        elif intent.budget_is_target:
            min_allowed = None
            max_allowed = intent.max_budget * 1.10
        else:
            min_allowed = None
            max_allowed = intent.max_budget * (1.05 if intent.low_budget_mode else 1.10)

        budget_filtered: List[Dict[str, Any]] = []
        for candidate in filtered:
            price = to_number(candidate.get("price"))
            if price is None:
                continue
            if price <= max_allowed and (min_allowed is None or price >= min_allowed):
                budget_filtered.append(candidate)
        filtered = budget_filtered
    elif intent.low_budget_mode:
        default_cap = default_low_budget_cap(intent.transaction_type)
        budget_filtered: List[Dict[str, Any]] = []
        for candidate in filtered:
            price = to_number(candidate.get("price"))
            if price is None:
                continue
            if price <= default_cap:
                budget_filtered.append(candidate)
        filtered = budget_filtered

    if intent.min_budget is not None:
        min_allowed = intent.min_budget * 0.90
        min_filtered: List[Dict[str, Any]] = []
        for candidate in filtered:
            price = to_number(candidate.get("price"))
            if price is None:
                continue
            if price >= min_allowed:
                min_filtered.append(candidate)
        filtered = min_filtered

    return filtered


# Handles combine user context.
def combine_user_context(message: str, history: List[Dict[str, Any]]) -> str:
    return combine_recent_user_context(message, history, limit=8)


# Handles recent user messages.
def recent_user_messages(history: List[Dict[str, Any]], limit: int = 8) -> List[str]:
    messages: List[str] = []
    for entry in history:
        if str(entry.get("role") or "") != "user":
            continue
        content = str(entry.get("content") or "").strip()
        if content:
            messages.append(content)
    if limit <= 0:
        return messages
    return messages[-limit:]


# Handles combine recent user context.
def combine_recent_user_context(message: str, history: List[Dict[str, Any]], limit: int = 4) -> str:
    user_parts: List[str] = []
    user_parts.extend(recent_user_messages(history, limit=limit))
    user_parts.append(message)
    return " ".join(part for part in user_parts if part).strip()


# Handles has new search signal.
def has_new_search_signal(message: str) -> bool:
    normalized = normalize_text(message)
    if not normalized:
        return False
    if infer_transaction_type(message):
        return True
    if infer_property_type(message):
        return True
    if infer_gouvernorates(message):
        return True
    return bool(
        re.search(
            r"\b(i want|i need|looking for|cherche|je veux|nheb|n7eb|nheb|nحب)\b",
            normalized,
        )
    )


# Detects intent switch followup.
def detect_intent_switch_followup(message: str, history: List[Dict[str, Any]]) -> bool:
    if not history:
        return False

    normalized = normalize_text(message)
    if not normalized:
        return False

    new_tx = infer_transaction_type(message)
    if not new_tx:
        return False

    previous_tx = infer_last_transaction_type_from_history(history)
    if not previous_tx or previous_tx == new_tx:
        return False

    if infer_gouvernorates(message):
        return False

    parsed_min, parsed_max, _, _ = parse_budget(message)
    if parsed_min is not None or parsed_max is not None:
        return False

    compact_tokens = tokenize(normalized, "en")
    if len(compact_tokens) > 10:
        return False

    return any(cue in normalized for cue in INTENT_SWITCH_CUES)


# Handles is farewell message.
def is_farewell_message(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if normalized in FAREWELL_CUES:
        return True
    return any(cue in normalized for cue in FAREWELL_CUES)


# Infers last transaction type from history.
def infer_last_transaction_type_from_history(history: List[Dict[str, Any]]) -> Optional[str]:
    for content in reversed(recent_user_messages(history, limit=12)):
        tx = infer_transaction_type(content)
        if tx:
            return tx
    return None


# Infers last property type from history.
def infer_last_property_type_from_history(history: List[Dict[str, Any]]) -> Optional[str]:
    for content in reversed(recent_user_messages(history, limit=12)):
        property_type = infer_property_type(content)
        if property_type:
            return property_type
    return None


# Infers last gouvernorates from history.
def infer_last_gouvernorates_from_history(history: List[Dict[str, Any]]) -> List[str]:
    for content in reversed(recent_user_messages(history, limit=12)):
        gouvernorates = infer_gouvernorates(content)
        if gouvernorates:
            return gouvernorates
    return []


# Infers last budget from history.
def infer_last_budget_from_history(history: List[Dict[str, Any]]) -> Tuple[Optional[float], Optional[float], List[float], bool]:
    for content in reversed(recent_user_messages(history, limit=12)):
        min_budget, max_budget, budget_candidates, budget_is_target = parse_budget(content)
        if min_budget is not None or max_budget is not None:
            return min_budget, max_budget, budget_candidates, budget_is_target
    return None, None, [], False


# Infers last micro area hints from history.
def infer_last_micro_area_hints_from_history(history: List[Dict[str, Any]]) -> List[str]:
    for content in reversed(recent_user_messages(history, limit=12)):
        hints = infer_micro_area_hints(content)
        if hints:
            return hints
    return []


# Infers transaction type from budget.
def infer_transaction_type_from_budget(max_budget: Optional[float], property_type: Optional[str]) -> Optional[str]:
    if max_budget is None:
        return None
    if property_type == "LAND" and max_budget >= 20_000:
        return "SALE"
    if max_budget >= 50_000:
        return "SALE"
    if max_budget <= 15_000:
        return "RENT"
    return None


# Handles derive intent.
def derive_intent(payload: Dict[str, Any]) -> Intent:
    message = str(payload.get("message") or "").strip()
    history_raw = payload.get("history")
    history: List[Dict[str, Any]] = history_raw if isinstance(history_raw, list) else []
    has_budget_in_current_turn = bool(parse_money_candidates(message))
    wants_budget_adjustment = detect_budget_adjustment_request(message)
    wants_area_expansion = detect_area_expansion_request(message)
    blocks_area_expansion = detect_no_expansion_request(message)
    strict_budget_cap = detect_strict_budget_request(message)
    requires_verified = detect_requires_verified_request(message)
    requires_media = detect_requires_media_request(message)
    database_only = detect_database_only_request(message)
    has_fresh_search = has_new_search_signal(message)
    is_intent_switch = detect_intent_switch_followup(message, history)

    locale_hint = normalize_locale(payload.get("locale"))
    combined_user_text = (
        message
        if has_fresh_search and not is_intent_switch
        else combine_recent_user_context(message, history, limit=4)
    )
    language = detect_language(f"{combined_user_text} {message}".strip(), locale_hint)

    transaction_type = infer_transaction_type(message)
    if not transaction_type and (not has_fresh_search or is_intent_switch):
        transaction_type = infer_last_transaction_type_from_history(history)

    property_type = infer_property_type(message)
    if not property_type and (not has_fresh_search or is_intent_switch):
        property_type = infer_last_property_type_from_history(history)

    gouvernorates = infer_gouvernorates(message)
    if not gouvernorates and (not has_fresh_search or is_intent_switch):
        gouvernorates = infer_last_gouvernorates_from_history(history)

    min_budget, max_budget, budget_candidates, budget_is_target = parse_budget(message)
    should_inherit_budget_from_history = (
        max_budget is None
        and min_budget is None
        and not (wants_budget_adjustment and not has_budget_in_current_turn)
    )
    if should_inherit_budget_from_history:
        # Do not leak stale budgets into fresh searches.
        if not has_fresh_search or is_intent_switch:
            min_budget, max_budget, budget_candidates, budget_is_target = infer_last_budget_from_history(history)
    if wants_budget_adjustment and not has_budget_in_current_turn:
        min_budget, max_budget, budget_candidates, budget_is_target = None, None, [], False

    if transaction_type is None:
        transaction_type = infer_transaction_type_from_budget(max_budget, property_type)

    low_budget_mode = detect_low_budget_mode(message) or (
        detect_low_budget_mode(combined_user_text) if (not has_fresh_search or is_intent_switch) else False
    )
    budget_band = infer_budget_band(transaction_type, max_budget, low_budget_mode)
    family = infer_family_profile(combined_user_text if (not has_fresh_search or is_intent_switch) else message)
    must_haves = infer_must_haves(combined_user_text if (not has_fresh_search or is_intent_switch) else message, language)
    query_tokens = tokenize(combined_user_text if (not has_fresh_search or is_intent_switch) else message, language)
    micro_area_hints = infer_micro_area_hints(message)
    if not micro_area_hints and (not has_fresh_search or is_intent_switch):
        micro_area_hints = infer_last_micro_area_hints_from_history(history)

    if not strict_budget_cap and (not has_fresh_search or is_intent_switch):
        strict_budget_cap = infer_last_boolean_signal_from_history(history, detect_strict_budget_request)
    if not blocks_area_expansion and (not has_fresh_search or is_intent_switch):
        blocks_area_expansion = infer_last_boolean_signal_from_history(history, detect_no_expansion_request)
    if not requires_verified and (not has_fresh_search or is_intent_switch):
        requires_verified = infer_last_boolean_signal_from_history(history, detect_requires_verified_request)
    if not requires_media and (not has_fresh_search or is_intent_switch):
        requires_media = infer_last_boolean_signal_from_history(history, detect_requires_media_request)
    if not database_only and (not has_fresh_search or is_intent_switch):
        database_only = infer_last_boolean_signal_from_history(history, detect_database_only_request)

    should_expand_area = wants_area_expansion and not blocks_area_expansion
    if is_affirmative_reply(message):
        assistant_text = normalize_text(last_assistant_message(history))
        if not blocks_area_expansion and assistant_text and (
            "expand" in assistant_text
            or "nearby" in assistant_text
            or "\u062a\u0648\u0633\u064a\u0639" in assistant_text
            or "\u0642\u0631\u064a\u0628" in assistant_text
            or "\u00e9largir" in assistant_text
        ):
            should_expand_area = True

    if should_expand_area:
        nearby = get_nearby_gouvernorates(gouvernorates[:2], max_count=6)
        for location in nearby:
            if location not in gouvernorates:
                gouvernorates.append(location)

    gouvernorate = gouvernorates[0] if gouvernorates else None
    missing_fields: List[str] = []
    if not transaction_type:
        missing_fields.append("transaction_type")
    if not gouvernorate:
        missing_fields.append("gouvernorate")
    if max_budget is None and not low_budget_mode:
        missing_fields.append("max_budget")

    return Intent(
        language=language,
        transaction_type=transaction_type,
        property_type=property_type,
        gouvernorate=gouvernorate,
        gouvernorates=gouvernorates or None,
        min_budget=min_budget,
        max_budget=max_budget,
        budget_band=budget_band,
        budget_candidates=budget_candidates or None,
        budget_is_target=budget_is_target,
        family=family,
        must_haves=must_haves,
        low_budget_mode=low_budget_mode,
        needs_clarification=bool(missing_fields),
        missing_fields=missing_fields,
        query_tokens=query_tokens,
        micro_area_hints=micro_area_hints or None,
        strict_budget_cap=strict_budget_cap,
        strict_location_only=blocks_area_expansion,
        allow_nearby_expansion=should_expand_area,
        requires_media=requires_media,
        requires_verified=requires_verified,
        database_only=database_only,
    )


# Parses datetime.
def parse_datetime(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)

    raw = str(value or "").strip()
    if not raw:
        return datetime.fromtimestamp(0, tz=timezone.utc)
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return datetime.fromtimestamp(0, tz=timezone.utc)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


# Handles stringify features.
def stringify_features(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return " ".join(str(item) for item in value)
    if isinstance(value, dict):
        return " ".join(f"{key}:{val}" for key, val in value.items())
    return str(value)


# Handles candidate matches micro area.
def candidate_matches_micro_area(candidate: Dict[str, Any], micro_area_hints: List[str]) -> bool:
    if not micro_area_hints:
        return True
    haystack = normalize_text(
        " ".join(
            [
                str(candidate.get("title") or ""),
                str(candidate.get("description") or ""),
                str(candidate.get("address") or ""),
            ]
        )
    )
    return any(hint and hint in haystack for hint in micro_area_hints)


# Applies client preference boost.
def apply_client_preference_boost(intent: Intent, candidate: Dict[str, Any], client_signals: Dict[str, Any]) -> Tuple[float, List[str]]:
    score = 0.0
    reasons: List[str] = []

    property_id = str(candidate.get("id") or "")
    favorite_ids = {str(v) for v in (client_signals.get("favorite_property_ids") or [])}
    booked_ids = {str(v) for v in (client_signals.get("booked_property_ids") or [])}
    seen_ids = {str(v) for v in (client_signals.get("seen_property_ids") or [])}
    recent_viewed_ids = [str(v) for v in (client_signals.get("recent_viewed_property_ids") or []) if v]
    recent_rank = {pid: idx for idx, pid in enumerate(recent_viewed_ids)}
    raw_interaction_weights = client_signals.get("recent_interaction_weights") or {}
    interaction_weights = {
        str(key): float(value)
        for key, value in raw_interaction_weights.items()
        if key and isinstance(value, (int, float))
    }

    if property_id and property_id in favorite_ids:
        score += 11
        reasons.append("favorite_signal")
    elif property_id and property_id in booked_ids:
        score += 7
        reasons.append("booked_signal")
    elif property_id and property_id in seen_ids and property_id not in recent_rank:
        score -= 1.5

    if property_id and property_id in interaction_weights:
        personalized_recency = min(10.5, math.log1p(max(0.0, interaction_weights[property_id])) * 2.8)
        if personalized_recency > 0:
            score += personalized_recency
            reasons.append("recent_interest")

    if property_id and property_id in recent_rank:
        recency_index = recent_rank[property_id]
        score += max(0.8, 4.0 - recency_index * 0.45)
        reasons.append("recently_viewed")

    preference_weights = client_signals.get("preference_weights") or {}
    tx_weights = preference_weights.get("transaction_type") or {}
    type_weights = preference_weights.get("property_type") or {}
    gov_weights = preference_weights.get("gouvernorate") or {}

    transaction_type = str(candidate.get("transaction_type") or "")
    property_type = str(candidate.get("type") or "")
    gouvernorate = str(candidate.get("gouvernorats") or "")

    if transaction_type and transaction_type in tx_weights:
        score += min(9, float(tx_weights[transaction_type]) * 0.95)
        reasons.append("personalized_transaction")
    if property_type and property_type in type_weights:
        score += min(8, float(type_weights[property_type]) * 0.9)
        reasons.append("personalized_type")
    if gouvernorate and gouvernorate in gov_weights:
        score += min(10, float(gov_weights[gouvernorate]) * 0.95)
        reasons.append("personalized_location")

    signal_tokens = [normalize_text(token) for token in (client_signals.get("query_tokens") or [])]
    if signal_tokens:
        haystack = normalize_text(
            " ".join(
                [
                    str(candidate.get("title") or ""),
                    str(candidate.get("description") or ""),
                    str(candidate.get("address") or ""),
                ]
            )
        )
        overlap = sum(1 for token in signal_tokens[:25] if token and token in haystack)
        if overlap:
            score += min(7, overlap * 1.35)
            reasons.append("personalized_query")

    return score, reasons


# Handles score candidate.
def score_candidate(
    intent: Intent,
    candidate: Dict[str, Any],
    client_signals: Dict[str, Any],
    price_band: Tuple[Optional[float], Optional[float]],
) -> Tuple[float, List[str]]:
    score = 0.0
    reasons: List[str] = []

    transaction_type = str(candidate.get("transaction_type") or "")
    property_type = str(candidate.get("type") or "")
    gouvernorate = normalize_gouvernorate(candidate.get("gouvernorats")) or ""
    price = to_number(candidate.get("price"))
    surface = to_number(candidate.get("surface"))
    bathrooms = to_number(candidate.get("bathrooms"))
    bedrooms = extract_candidate_bedrooms(candidate)

    if intent.transaction_type:
        if transaction_type == intent.transaction_type:
            score += SCORING["transaction_match"]
            reasons.append("transaction_match")
        else:
            score += SCORING["transaction_mismatch"]
            reasons.append("transaction_mismatch")

    if intent.property_type:
        if property_type == intent.property_type:
            score += SCORING["type_match"]
            reasons.append("type_match")
        else:
            score += SCORING["type_mismatch"]

    selected_locations = selected_intent_locations(intent)
    if selected_locations:
        if gouvernorate == selected_locations[0]:
            score += SCORING["location_match"]
            reasons.append("location_match")
        elif gouvernorate in selected_locations:
            score += SCORING["location_alt_match"]
            reasons.append("location_alt_match")
        else:
            nearby = set(get_nearby_gouvernorates(selected_locations[:2], max_count=8))
            if gouvernorate in nearby:
                score += SCORING["nearby_location"]
                reasons.append("nearby_location")
            else:
                score += SCORING["location_mismatch"]

    micro_area_hints = [normalize_text(item) for item in (intent.micro_area_hints or []) if item]
    if micro_area_hints:
        area_haystack = normalize_text(
            " ".join(
                [
                    str(candidate.get("title") or ""),
                    str(candidate.get("description") or ""),
                    str(candidate.get("address") or ""),
                ]
            )
        )
        micro_hits = sum(1 for hint in micro_area_hints if hint and hint in area_haystack)
        if micro_hits > 0:
            score += min(12.0, micro_hits * 6.0)
            reasons.append("micro_area_match")
        else:
            score -= 14.0

    budget_points = [point for point in (intent.budget_candidates or []) if point is not None]
    if price is not None:
        if budget_points:
            if intent.budget_is_target and intent.max_budget is not None:
                # Interpret "budget 2000" as a practical ceiling, not an exact target.
                # Cheaper options should be rewarded instead of penalized.
                ratio = price / max(intent.max_budget, 1.0)
                if ratio <= 1.00:
                    score += SCORING["budget_fit"]
                    reasons.append("budget_fit")
                elif ratio <= 1.10:
                    score += SCORING["budget_near"]
                    reasons.append("budget_near")
                elif ratio <= 1.25:
                    score += SCORING["budget_stretch"]
                    reasons.append("budget_stretch")
                else:
                    score -= min(34, (ratio - 1.0) * SCORING["budget_far_penalty_scale"])
            else:
                relative_gap = min(abs(price - point) / max(point, 1.0) for point in budget_points)
                if relative_gap <= 0.05:
                    score += SCORING["budget_candidate_close"]
                    reasons.append("budget_candidate_close")
                elif relative_gap <= 0.15:
                    score += SCORING["budget_near"]
                    reasons.append("budget_near")
                elif relative_gap <= 0.30:
                    score += SCORING["budget_stretch"]
                    reasons.append("budget_near")
                else:
                    score -= min(24, relative_gap * SCORING["budget_far_penalty_scale"])
        elif intent.max_budget is not None:
            ratio = price / max(intent.max_budget, 1.0)
            if ratio <= 1.00:
                score += SCORING["budget_fit"]
                reasons.append("budget_fit")
            elif ratio <= 1.10:
                score += SCORING["budget_near"]
                reasons.append("budget_near")
            elif ratio <= 1.25:
                score += SCORING["budget_stretch"]
                reasons.append("budget_stretch")
            else:
                score -= min(34, (ratio - 1.0) * SCORING["budget_far_penalty_scale"])

        if intent.min_budget is not None and price < intent.min_budget * 0.75:
            score -= 6

        if intent.low_budget_mode and (intent.max_budget is None or price <= (intent.max_budget * 1.8)):
            low_price, high_price = price_band
            if low_price is not None and high_price is not None and high_price > low_price:
                cheapness = (high_price - price) / (high_price - low_price)
                score += max(0.0, cheapness * 10)
                if cheapness > 0.55:
                    reasons.append("low_budget_fit")
        elif intent.low_budget_mode and intent.max_budget is not None and price > (intent.max_budget * 1.8):
            score -= 8

        # Realism guardrails for obviously wrong scales.
        if transaction_type == "RENT" and price > 30_000:
            score -= 16
        if transaction_type == "SALE" and price < 20_000:
            score -= 16

    family = intent.family or {}
    household_size = int(family.get("household_size") or 1)
    required_bedrooms_min = int(family.get("required_bedrooms_min") or 0)
    required_bedrooms_target = int(family.get("required_bedrooms_target") or 0)

    if bedrooms is not None and required_bedrooms_target > 0:
        if bedrooms >= required_bedrooms_target:
            score += SCORING["family_bedrooms"]
            reasons.append("family_bedrooms")
        elif bedrooms >= required_bedrooms_min:
            score += SCORING["family_bedrooms_partial"]
            reasons.append("family_bedrooms_partial")
        else:
            score += SCORING["family_bedrooms_penalty"]
    elif bedrooms is None and required_bedrooms_target >= 3:
        score += SCORING["family_bedrooms_penalty"] * 0.3

    if surface is not None:
        target_surface = 55 + (household_size * 18)
        delta = abs(surface - target_surface) / max(target_surface, 1)
        if delta <= 0.25:
            score += SCORING["family_surface"]
            reasons.append("family_surface")
        elif surface < target_surface * 0.70:
            score += SCORING["family_surface_penalty"]

    if bathrooms is not None:
        target_bathrooms = int(family.get("required_bathrooms_target") or estimate_required_bathrooms(household_size))
        if bathrooms >= target_bathrooms:
            score += SCORING["family_bathrooms"]
            reasons.append("family_bathrooms")
        else:
            score += SCORING["family_bathrooms_penalty"]

    must_haves = [normalize_text(entry) for entry in (intent.must_haves or []) if entry]
    if must_haves:
        haystack = normalize_text(
            " ".join(
                [
                    str(candidate.get("title") or ""),
                    str(candidate.get("description") or ""),
                    stringify_features(candidate.get("features")),
                    str(candidate.get("address") or ""),
                ]
            )
        )
        matches = sum(1 for keyword in must_haves if keyword and keyword in haystack)
        if matches:
            score += min(10, matches * SCORING["must_have_match_per_item"])
            reasons.append("must_have_match")
        else:
            score += SCORING["must_have_miss_penalty"]

    query_tokens = [token for token in (intent.query_tokens or []) if token]
    if query_tokens:
        haystack = normalize_text(
            " ".join(
                [
                    str(candidate.get("title") or ""),
                    str(candidate.get("description") or ""),
                    str(candidate.get("address") or ""),
                    str(candidate.get("gouvernorats") or ""),
                    str(candidate.get("type") or ""),
                ]
            )
        )
        overlap = sum(1 for token in query_tokens[:20] if token in haystack)
        if overlap:
            score += min(SCORING["query_match_cap"], overlap * SCORING["query_match_per_token"])
            reasons.append("query_match")

    personalization_score, personalization_reasons = apply_client_preference_boost(intent, candidate, client_signals)
    score += personalization_score
    for reason in personalization_reasons:
        if reason not in reasons:
            reasons.append(reason)

    age_days = max(0.0, (datetime.now(timezone.utc) - parse_datetime(candidate.get("created_at"))).total_seconds() / 86400)
    score += max(0.0, SCORING["freshness_cap"] - (age_days / 45.0))
    return score, reasons


# Handles rank candidates.
def rank_candidates(intent: Intent, candidates: List[Dict[str, Any]], client_signals: Dict[str, Any]) -> List[Dict[str, Any]]:
    filtered_candidates = apply_hard_constraints(intent, candidates)
    if not filtered_candidates:
        return []

    prices = [to_number(candidate.get("price")) for candidate in filtered_candidates]
    valid_prices = [price for price in prices if price is not None]
    low_price = min(valid_prices) if valid_prices else None
    high_price = max(valid_prices) if valid_prices else None

    ranked: List[Dict[str, Any]] = []
    for candidate in filtered_candidates:
        score, reasons = score_candidate(intent, candidate, client_signals, (low_price, high_price))
        ranked.append(
            {
                "candidate": candidate,
                "score": score,
                "reasons": reasons,
                "created_at": parse_datetime(candidate.get("created_at")),
            }
        )

    ranked.sort(
        key=lambda entry: (
            entry["score"],
            entry["created_at"],
            str(entry["candidate"].get("id") or ""),
        ),
        reverse=True,
    )
    return ranked


# Formats gouvernorate label.
def format_gouvernorate_label(value: str) -> str:
    raw = str(value or "").replace("_", " ").strip()
    if not raw:
        return ""
    return " ".join(piece.capitalize() for piece in raw.lower().split())


# Handles render location list.
def render_location_list(intent: Intent, max_items: int = 3) -> str:
    selected = selected_intent_locations(intent)
    if not selected:
        return ""
    return ", ".join(format_gouvernorate_label(item) for item in selected[:max_items])


# Builds context acknowledgement.
def build_context_acknowledgement(locale: str, intent: Intent) -> str:
    tx_label_en = {"RENT": "rent", "SALE": "buy"}
    tx_label_fr = {"RENT": "location", "SALE": "achat"}
    tx_label_ar = {"RENT": "\u0643\u0631\u0627\u0621", "SALE": "\u0634\u0631\u0627\u0621"}

    location = render_location_list(intent)
    family_size = int((intent.family or {}).get("household_size") or 0)

    if locale == "fr":
        pieces: List[str] = []
        if intent.transaction_type:
            pieces.append(tx_label_fr.get(intent.transaction_type, intent.transaction_type.lower()))
        if location:
            pieces.append(f"zone {location}")
        if family_size >= 2:
            pieces.append(f"foyer de {family_size} personnes")
        directives: List[str] = []
        if intent.strict_budget_cap:
            directives.append("budget strict")
        if intent.strict_location_only:
            directives.append("sans zone proche")
        if intent.database_only:
            directives.append("liens base de donnees")
        if intent.requires_media:
            directives.append("avec images")
        if not pieces and not directives:
            return "Je vous ai compris."
        base = f"Je vous ai compris: {'; '.join(pieces)}." if pieces else "Je vous ai compris."
        if directives:
            base += f" Note: {'; '.join(directives)}."
        return base

    if locale == "ar":
        pieces = []
        if intent.transaction_type:
            pieces.append(tx_label_ar.get(intent.transaction_type, intent.transaction_type))
        if location:
            pieces.append(f"\u0641\u064a {location}")
        if family_size >= 2:
            pieces.append(f"\u0644\u0639\u0627\u0626\u0644\u0629 \u0645\u0646 {family_size}")
        directives = []
        if intent.strict_budget_cap:
            directives.append("\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0635\u0627\u0631\u0645\u0629")
        if intent.strict_location_only:
            directives.append("\u0628\u062f\u0648\u0646 \u062a\u0648\u0633\u064a\u0639")
        if intent.database_only:
            directives.append("\u0641\u0642\u0637 \u0631\u0648\u0627\u0628\u0637 \u0645\u0646 \u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a")
        if intent.requires_media:
            directives.append("\u0645\u0639 \u0635\u0648\u0631")
        if not pieces and not directives:
            return "\u0641\u0647\u0645\u062a \u0637\u0644\u0628\u0643."
        base = f"\u0641\u0647\u0645\u062a \u0637\u0644\u0628\u0643: {' - '.join(pieces)}." if pieces else "\u0641\u0647\u0645\u062a \u0637\u0644\u0628\u0643."
        if directives:
            base += f" \u0645\u0644\u0627\u062d\u0638\u0629: {' - '.join(directives)}."
        return base

    pieces = []
    if intent.transaction_type:
        pieces.append(tx_label_en.get(intent.transaction_type, intent.transaction_type.lower()))
    if location:
        pieces.append(f"in {location}")
    if family_size >= 2:
        pieces.append(f"for a household of {family_size}")
    directives = []
    if intent.strict_budget_cap:
        directives.append("strict budget cap")
    if intent.strict_location_only:
        directives.append("no nearby expansion")
    if intent.database_only:
        directives.append("database listings only")
    if intent.requires_media:
        directives.append("with images")
    if intent.requires_verified:
        directives.append("verified only")
    if not pieces and not directives:
        return "I got your request."
    base = f"I got your request: {' '.join(pieces)}." if pieces else "I got your request."
    if directives:
        base += f" Noted constraints: {', '.join(directives)}."
    return base


# Builds clarification question.
def build_clarification_question(locale: str, missing_fields: List[str], intent: Intent) -> str:
    missing = [field for field in missing_fields if field]
    missing_set = set(missing)
    acknowledgement = build_context_acknowledgement(locale, intent)

    if locale == "fr":
        labels = {
            "transaction_type": "achat ou location",
            "max_budget": "budget maximum en DT",
            "gouvernorate": "gouvernorat prefere",
        }
        if missing_set == {"max_budget"}:
            return f"{acknowledgement} Quel est votre budget maximum en DT ?"
        if missing_set == {"transaction_type"}:
            return f"{acknowledgement} Vous souhaitez acheter ou louer ?"
        if missing_set == {"gouvernorate"}:
            return f"{acknowledgement} Quel gouvernorat preferez-vous ?"
        requested = ", ".join(labels.get(field, field) for field in missing) or "plus de details"
        return f"{acknowledgement} Pour affiner, il me faut encore: {requested}."

    if locale == "ar":
        labels = {
            "transaction_type": "\u0634\u0631\u0627\u0621 \u0623\u0645 \u0643\u0631\u0627\u0621",
            "max_budget": "\u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0627\u0644\u0642\u0635\u0648\u0649 \u0628\u0627\u0644\u062f\u064a\u0646\u0627\u0631",
            "gouvernorate": "\u0627\u0644\u0648\u0644\u0627\u064a\u0629 \u0627\u0644\u0645\u0641\u0636\u0644\u0629",
        }
        if missing_set == {"max_budget"}:
            return f"{acknowledgement} \u0642\u062f\u0627\u0634 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0627\u0644\u0642\u0635\u0648\u0649 \u0628\u0627\u0644\u062f\u064a\u0646\u0627\u0631\u061f"
        if missing_set == {"transaction_type"}:
            return f"{acknowledgement} \u062a\u062d\u0628 \u0634\u0631\u0627\u0621 \u0648\u0644\u0627 \u0643\u0631\u0627\u0621\u061f"
        if missing_set == {"gouvernorate"}:
            return f"{acknowledgement} \u0627\u064a \u0648\u0644\u0627\u064a\u0629 \u062a\u0641\u0636\u0644\u061f"
        requested = ", ".join(labels.get(field, field) for field in missing) or "\u0645\u0632\u064a\u062f \u0645\u0646 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644"
        return f"{acknowledgement} \u0628\u0627\u0634 \u0646\u062f\u0642\u0642 \u0627\u0644\u0628\u062d\u062b \u0623\u0643\u062b\u0631\u060c \u0646\u062d\u062a\u0627\u062c: {requested}."

    labels = {
        "transaction_type": "buy or rent",
        "max_budget": "maximum budget in DT",
        "gouvernorate": "preferred governorate",
    }
    if missing_set == {"max_budget"}:
        return f"{acknowledgement} What is your maximum budget in DT?"
    if missing_set == {"transaction_type"}:
        return f"{acknowledgement} Are you looking to buy or rent?"
    if missing_set == {"gouvernorate"}:
        return f"{acknowledgement} Which governorate do you prefer?"
    requested = ", ".join(labels.get(field, field) for field in missing) or "a bit more detail"
    return f"{acknowledgement} To refine the search, I still need: {requested}."


# Builds strict filter hint.
def build_strict_filter_hint(locale: str, intent: Intent) -> str:
    tx = intent.transaction_type or "property"
    ptype = intent.property_type or "property"
    bedrooms_target = int((intent.family or {}).get("required_bedrooms_target") or 0)
    room_part_en = f", around {bedrooms_target}+ bedrooms" if bedrooms_target > 0 else ""
    room_part_fr = f", environ {bedrooms_target}+ chambres" if bedrooms_target > 0 else ""
    room_part_ar = f" مع حوالي {bedrooms_target}+ غرف نوم" if bedrooms_target > 0 else ""

    if locale == "fr":
        return f" Aucun bien strictement conforme ({tx}, {ptype}{room_part_fr}) n'est disponible pour le moment."

    if locale == "ar":
        return f" لا يوجد حاليا تطابق صارم ({tx}، {ptype}{room_part_ar}) مع كل الشروط."

    return f" No exact listing ({tx}, {ptype}{room_part_en}) currently matches all strict filters."


# Builds low match question.
def build_low_match_question(locale: str, intent: Intent, cheapest_price: Optional[float]) -> str:
    location = render_location_list(intent)
    budget = int(intent.max_budget) if intent.max_budget else None
    cheapest = int(cheapest_price) if cheapest_price else None
    budget_is_enough = bool(budget is not None and cheapest is not None and cheapest <= budget)
    suggested_budget = None
    if budget is None:
        suggested_budget = cheapest
    elif cheapest is not None and cheapest > budget:
        suggested_budget = cheapest

    if locale == "fr":
        lead = (
            f"Je ne trouve pas de bonne correspondance dans {location} avec ces criteres."
            if location
            else "Je ne trouve pas de bonne correspondance avec ces criteres."
        )
        hint = f" Le prix le plus bas est environ {cheapest} DT." if cheapest else ""
        budget_hint = f" Votre budget actuel est {budget} DT." if budget else ""
        strict_hint = build_strict_filter_hint(locale, intent) if budget_is_enough else ""
        if budget_is_enough:
            action = (
                " Je peux garder votre budget et proposer la meilleure option disponible,"
                " ou assouplir certains filtres (type/surface)."
            )
            if not intent.strict_location_only:
                action = action.rstrip(".") + ", ou elargir vers des zones proches."
        else:
            suggest = f" (exemple: {suggested_budget} DT)" if suggested_budget else ""
            if intent.strict_location_only:
                action = f" Je garde la recherche dans la zone choisie, ou vous pouvez m'envoyer un nouveau budget max{suggest}."
            else:
                action = f" Je peux elargir vers des zones proches, ou vous pouvez m'envoyer un nouveau budget max{suggest}."
        return f"{lead}{hint}{budget_hint}{strict_hint}{action}"

    if locale == "ar":
        lead = (
            f"\u0645\u0644\u0642\u064a\u062a\u0634 \u062a\u0637\u0627\u0628\u0642 \u0642\u0648\u064a \u0641\u064a {location} \u0628\u0647\u0627\u0644\u0634\u0631\u0648\u0637."
            if location
            else "\u0645\u0644\u0642\u064a\u062a\u0634 \u062a\u0637\u0627\u0628\u0642 \u0642\u0648\u064a \u0628\u0647\u0627\u0644\u0634\u0631\u0648\u0637."
        )
        hint = f" \u0623\u0642\u0644 \u0633\u0639\u0631 \u0645\u062a\u0627\u062d \u062d\u0648\u0627\u0644\u064a {cheapest} \u062f\u064a\u0646\u0627\u0631." if cheapest else ""
        budget_hint = f" \u0645\u064a\u0632\u0627\u0646\u064a\u062a\u0643 \u0627\u0644\u062d\u0627\u0644\u064a\u0629 {budget} \u062f\u064a\u0646\u0627\u0631." if budget else ""
        strict_hint = build_strict_filter_hint(locale, intent) if budget_is_enough else ""
        if budget_is_enough:
            action = " \u0646\u0642\u062f\u0631 \u0646\u062d\u0627\u0641\u0638\u0648 \u0639\u0644\u0649 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0648\u0646\u0642\u062a\u0631\u062d\u0648 \u0623\u0641\u0636\u0644 \u062e\u064a\u0627\u0631 \u0645\u062a\u0627\u062d\u060c \u0623\u0648 \u0646\u062e\u0641\u0641\u0648 \u0634\u0648\u064a\u0629 \u0627\u0644\u0641\u0644\u0627\u062a\u0631."
            if not intent.strict_location_only:
                action = action.rstrip(".") + " \u0623\u0648 \u0646\u0648\u0633\u0639\u0648 \u0644\u0645\u0646\u0627\u0637\u0642 \u0642\u0631\u064a\u0628\u0629."
        else:
            suggest = f" (\u0645\u062b\u0627\u0644: {suggested_budget} \u062f\u064a\u0646\u0627\u0631)" if suggested_budget else ""
            if intent.strict_location_only:
                action = f" \u0646\u062d\u0627\u0641\u0638\u0648 \u0639\u0644\u0649 \u0646\u0641\u0633 \u0627\u0644\u0645\u0646\u0637\u0642\u0629\u060c \u0623\u0648 \u062a\u0639\u0637\u064a\u0646\u064a \u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u062c\u062f\u064a\u062f\u0629{suggest}."
            else:
                action = f" \u0646\u0642\u062f\u0631 \u0646\u0648\u0633\u0639\u0648 \u0627\u0644\u0628\u062d\u062b \u0644\u0645\u0646\u0627\u0637\u0642 \u0642\u0631\u064a\u0628\u0629 \u0623\u0648 \u062a\u0639\u0637\u064a\u0646\u064a \u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u062c\u062f\u064a\u062f\u0629{suggest}."
        return f"{lead}{hint}{budget_hint}{strict_hint}{action}"

    lead = (
        f"I could not find a strong match in {location} with your current filters."
        if location
        else "I could not find a strong match with your current filters."
    )
    hint = f" The lowest available option is around {cheapest} DT." if cheapest else ""
    budget_hint = f" Your current budget is {budget} DT." if budget else ""
    strict_hint = build_strict_filter_hint(locale, intent) if budget_is_enough else ""
    if budget_is_enough:
        action = " I can keep your budget and show the best available option, or relax filters (property type/size)."
        if not intent.strict_location_only:
            action = action.rstrip(".") + ", or expand to nearby areas."
    else:
        suggest = f" (example: {suggested_budget} DT)" if suggested_budget else ""
        if intent.strict_location_only:
            action = f" I will keep the search in your selected area, or you can send a new max budget{suggest}."
        else:
            action = f" I can expand to nearby areas, or you can send a new max budget{suggest}."
    return f"{lead}{hint}{budget_hint}{strict_hint}{action}"


# Handles translate reason.
def translate_reason(locale: str, reason: str) -> str:
    labels = {
        "transaction_match": {
            "en": "Matches your transaction goal",
            "fr": "Correspond a votre type d'operation",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0646\u0648\u0639 \u0627\u0644\u0639\u0645\u0644\u064a\u0629",
        },
        "type_match": {
            "en": "Matches preferred property type",
            "fr": "Correspond au type de bien souhaite",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0646\u0648\u0639 \u0627\u0644\u0639\u0642\u0627\u0631",
        },
        "location_match": {
            "en": "In your preferred governorate",
            "fr": "Dans votre gouvernorat prefere",
            "ar": "\u0641\u064a \u0627\u0644\u0648\u0644\u0627\u064a\u0629 \u0627\u0644\u0645\u0641\u0636\u0644\u0629",
        },
        "location_alt_match": {
            "en": "In one of your selected areas",
            "fr": "Dans une zone que vous avez mentionnee",
            "ar": "\u0641\u064a \u0625\u062d\u062f\u0649 \u0627\u0644\u0645\u0646\u0627\u0637\u0642 \u0627\u0644\u0645\u0630\u0643\u0648\u0631\u0629",
        },
        "nearby_location": {
            "en": "Close to your preferred area",
            "fr": "Zone proche de votre preference",
            "ar": "\u0642\u0631\u064a\u0628 \u0645\u0646 \u0645\u0646\u0637\u0642\u062a\u0643 \u0627\u0644\u0645\u0641\u0636\u0644\u0629",
        },
        "budget_fit": {
            "en": "Within your budget",
            "fr": "Dans votre budget",
            "ar": "\u0636\u0645\u0646 \u0645\u064a\u0632\u0627\u0646\u064a\u062a\u0643",
        },
        "budget_near": {
            "en": "Near your budget",
            "fr": "Proche de votre budget",
            "ar": "\u0642\u0631\u064a\u0628 \u0645\u0646 \u0645\u064a\u0632\u0627\u0646\u064a\u062a\u0643",
        },
        "budget_stretch": {
            "en": "Slightly above budget but still close",
            "fr": "Legerement au-dessus du budget mais proche",
            "ar": "\u0623\u0639\u0644\u0649 \u0642\u0644\u064a\u0644\u0627 \u0645\u0646 \u0627\u0644\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0648\u0644\u0643\u0646\u0647 \u0642\u0631\u064a\u0628",
        },
        "budget_candidate_close": {
            "en": "Close to one of your budget targets",
            "fr": "Proche d'un de vos niveaux de budget",
            "ar": "\u0642\u0631\u064a\u0628 \u0645\u0646 \u0623\u062d\u062f \u0645\u0633\u062a\u0648\u064a\u0627\u062a \u0645\u064a\u0632\u0627\u0646\u064a\u062a\u0643",
        },
        "family_surface": {
            "en": "Surface suitable for family size",
            "fr": "Surface adaptee a votre famille",
            "ar": "\u0627\u0644\u0645\u0633\u0627\u062d\u0629 \u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0644\u0639\u0627\u0626\u0644\u0629",
        },
        "family_bedrooms": {
            "en": "Bedroom count fits your household",
            "fr": "Nombre de chambres adapte a votre foyer",
            "ar": "\u0639\u062f\u062f \u0627\u0644\u063a\u0631\u0641 \u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0639\u0627\u0626\u0644\u0629",
        },
        "family_bedrooms_partial": {
            "en": "Bedroom count is acceptable for your household",
            "fr": "Nombre de chambres acceptable pour votre foyer",
            "ar": "\u0639\u062f\u062f \u0627\u0644\u063a\u0631\u0641 \u0645\u0642\u0628\u0648\u0644 \u0644\u0644\u0639\u0627\u0626\u0644\u0629",
        },
        "family_bathrooms": {
            "en": "Bathroom count fits household",
            "fr": "Nombre de salles de bain adapte",
            "ar": "\u0639\u062f\u062f \u0627\u0644\u062d\u0645\u0627\u0645\u0627\u062a \u0645\u0646\u0627\u0633\u0628",
        },
        "must_have_match": {
            "en": "Includes requested features",
            "fr": "Inclut vos criteres prioritaires",
            "ar": "\u064a\u062a\u0636\u0645\u0646 \u0645\u0645\u064a\u0632\u0627\u062a\u0643 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629",
        },
        "query_match": {
            "en": "Matches your description",
            "fr": "Correspond a votre description",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0648\u0635\u0641\u0643",
        },
        "favorite_signal": {
            "en": "Aligned with your saved preferences",
            "fr": "Aligne avec vos preferences enregistrees",
            "ar": "\u0645\u062a\u0648\u0627\u0641\u0642 \u0645\u0639 \u062a\u0641\u0636\u064a\u0644\u0627\u062a\u0643 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629",
        },
        "booked_signal": {
            "en": "Similar to listings you booked before",
            "fr": "Proche des biens que vous avez deja reserves",
            "ar": "\u0645\u0634\u0627\u0628\u0647 \u0644\u0639\u0642\u0627\u0631\u0627\u062a \u062d\u062c\u0632\u062a\u0647\u0627 \u0633\u0627\u0628\u0642\u0627",
        },
        "personalized_transaction": {
            "en": "Matches your historical transaction pattern",
            "fr": "Correspond a votre historique de transaction",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0646\u0645\u0637 \u0639\u0645\u0644\u064a\u0627\u062a\u0643 \u0627\u0644\u0633\u0627\u0628\u0642",
        },
        "personalized_type": {
            "en": "Matches your preferred property category",
            "fr": "Correspond a votre categorie de bien preferee",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0641\u0626\u0629 \u0627\u0644\u0639\u0642\u0627\u0631 \u0627\u0644\u0645\u0641\u0636\u0644\u0629 \u0644\u062f\u064a\u0643",
        },
        "personalized_location": {
            "en": "Matches your preferred locations",
            "fr": "Correspond a vos zones preferees",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0645\u0646\u0627\u0637\u0642\u0643 \u0627\u0644\u0645\u0641\u0636\u0644\u0629",
        },
        "personalized_query": {
            "en": "Reflects your past search behavior",
            "fr": "Reflete vos recherches precedentes",
            "ar": "\u064a\u0639\u0643\u0633 \u0633\u0644\u0648\u0643 \u0628\u062d\u062b\u0643 \u0627\u0644\u0633\u0627\u0628\u0642",
        },
        "micro_area_match": {
            "en": "Matches your exact neighborhood request",
            "fr": "Correspond a votre quartier demande",
            "ar": "\u064a\u0637\u0627\u0628\u0642 \u0627\u0644\u062d\u064a \u0627\u0644\u0645\u0637\u0644\u0648\u0628",
        },
        "recent_interest": {
            "en": "Highly aligned with your most recent interactions",
            "fr": "Tres aligne avec vos interactions les plus recentes",
            "ar": "\u0645\u062a\u0648\u0627\u0641\u0642 \u0642\u0648\u064a\u0627 \u0645\u0639 \u0622\u062e\u0631 \u062a\u0641\u0627\u0639\u0644\u0627\u062a\u0643",
        },
        "recently_viewed": {
            "en": "Close to properties you viewed recently",
            "fr": "Proche des biens consultes recemment",
            "ar": "\u0642\u0631\u064a\u0628 \u0645\u0646 \u0627\u0644\u0639\u0642\u0627\u0631\u0627\u062a \u0627\u0644\u062a\u064a \u0634\u0627\u0647\u062f\u062a\u0647\u0627 \u0645\u0624\u062e\u0631\u0627",
        },
        "low_budget_fit": {
            "en": "One of the most affordable options",
            "fr": "Parmi les options les plus abordables",
            "ar": "\u0645\u0646 \u0623\u0643\u062b\u0631 \u0627\u0644\u062e\u064a\u0627\u0631\u0627\u062a \u0627\u0642\u062a\u0635\u0627\u062f\u0627",
        },
    }
    table = labels.get(reason)
    if not table:
        return "Good match"
    return table.get(locale) or table.get("en") or "Good match"


# Builds recommendation reply.
def build_recommendation_reply(locale: str, count: int) -> str:
    if locale == "fr":
        return f"J'ai trouve {count} biens tres proches de votre demande." if count else "Je n'ai pas trouve de correspondance exacte pour le moment."
    if locale == "ar":
        return f"\u0648\u062c\u062f\u062a {count} \u0639\u0642\u0627\u0631\u0627\u062a \u0642\u0631\u064a\u0628\u0629 \u062c\u062f\u0627 \u0645\u0646 \u0637\u0644\u0628\u0643." if count else "\u0644\u0645 \u0623\u062c\u062f \u062a\u0637\u0627\u0628\u0642\u0627 \u062f\u0642\u064a\u0642\u0627 \u062d\u0627\u0644\u064a\u0627."
    return f"I found {count} strong property matches for your request." if count else "I could not find an exact match right now."


# Finds cheapest relevant price.
def find_cheapest_relevant_price(intent: Intent, candidates: List[Dict[str, Any]]) -> Optional[float]:
    selected_locations = selected_intent_locations(intent)

    tx_pool = [
        candidate
        for candidate in candidates
        if not intent.transaction_type or str(candidate.get("transaction_type") or "") == intent.transaction_type
    ]
    pool = tx_pool if tx_pool else list(candidates)

    if intent.property_type:
        type_pool = [candidate for candidate in pool if str(candidate.get("type") or "") == intent.property_type]
        if type_pool:
            pool = type_pool

    if selected_locations:
        location_pool = [
            candidate
            for candidate in pool
            if normalize_gouvernorate(candidate.get("gouvernorats")) in selected_locations
        ]
        if location_pool:
            pool = location_pool

    prices = [to_number(candidate.get("price")) for candidate in pool]
    valid = [price for price in prices if price is not None]
    return min(valid) if valid else None


# Finds best available pool.
def find_best_available_pool(intent: Intent, candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    selected_locations = set(selected_intent_locations(intent))
    micro_hints = [normalize_text(item) for item in (intent.micro_area_hints or []) if item]
    relaxed: List[Dict[str, Any]] = []

    for candidate in candidates:
        candidate_tx = str(candidate.get("transaction_type") or "")
        if intent.transaction_type and candidate_tx != intent.transaction_type:
            continue

        candidate_location = normalize_gouvernorate(candidate.get("gouvernorats"))
        if selected_locations and candidate_location not in selected_locations:
            continue

        if micro_hints and not candidate_matches_micro_area(candidate, micro_hints):
            continue

        price = to_number(candidate.get("price"))
        if intent.max_budget is not None:
            if price is None:
                continue
            budget_cap = intent.max_budget if intent.strict_budget_cap else (intent.max_budget * 1.10)
            if price > budget_cap:
                continue

        if intent.min_budget is not None:
            if price is None or price < (intent.min_budget * 0.90):
                continue

        relaxed.append(candidate)

    return relaxed


# Builds best available reply.
def build_best_available_reply(locale: str, intent: Intent, count: int) -> str:
    location = render_location_list(intent)
    where = f" in {location}" if location else ""

    if locale == "fr":
        return (
            f"Je ne trouve pas de correspondance parfaite{where}. "
            f"Voici {count} meilleure(s) option(s) qui respectent vos contraintes essentielles."
        )
    if locale == "ar":
        return (
            f"\u0645\u0644\u0642\u064a\u062a\u0634 \u062a\u0637\u0627\u0628\u0642 \u0643\u0627\u0645\u0644{where}. "
            f"\u0647\u0627\u0648 \u0623\u0641\u0636\u0644 {count} \u062e\u064a\u0627\u0631\u0627\u062a \u062a\u062d\u0627\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u0642\u064a\u0648\u062f \u0627\u0644\u0623\u0633\u0627\u0633\u064a\u0629."
        )
    return (
        f"I could not find a perfect match{where}. "
        f"Here are {count} best available options that keep your essential constraints."
    )


PURE_GREETINGS = {
    "hello", "hi", "hey", "greetings", "good morning", "good evening",
    "bonjour", "salut", "coucou", "bonsoir",
    "مرحبا", "مرحباً", "سلام", "اهلا", "أهلا", "صباح الخير", "مساء الخير", "السلام عليكم",
    "ahla", "aslema", "assalama", "marhba"
}


# Handles is pure greeting.
def is_pure_greeting(text: str) -> bool:
    normalized = normalize_text(text)
    if not normalized:
        return False
    if normalized in PURE_GREETINGS:
        return True
    tokens = [t.strip() for t in re.split(r"[^\w\u0600-\u06FF]+", normalized) if t.strip()]
    if not tokens:
        return False
    return len(tokens) <= 2 and all(t in PURE_GREETINGS for t in tokens)


# Builds goodbye message.
def build_goodbye_message(locale: str) -> str:
    if locale == "fr":
        return "Merci pour votre message. A bientot. Je reste disponible si vous voulez continuer la recherche."
    if locale == "ar":
        return "\u0634\u0643\u0631\u0627 \u0644\u0643. \u0625\u0644\u0649 \u0627\u0644\u0644\u0642\u0627\u0621. \u0646\u062c\u0645 \u0646\u0643\u0645\u0644 \u0627\u0644\u0628\u062d\u062b \u0648\u0642\u062a \u062a\u062d\u0628."
    return "Thanks for your message. Goodbye for now. I am here whenever you want to continue your property search."


# Builds recommendation items.
def build_recommendation_items(locale: str, ranked: List[Dict[str, Any]], limit: int = 5) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for entry in ranked[:limit]:
        candidate = entry["candidate"]
        reasons = entry["reasons"][:2]
        why = (
            " | ".join(translate_reason(locale, reason) for reason in reasons)
            if reasons
            else translate_reason(locale, "query_match")
        )
        logistic_score = 1.0 / (1.0 + math.exp(-(entry["score"] / 24.0)))
        items.append(
            {
                "property_id": str(candidate.get("id") or ""),
                "title": str(candidate.get("title") or "Property"),
                "price": candidate.get("price"),
                "url": f"/properties/{candidate.get('id')}",
                "match_score": round(logistic_score, 2),
                "why": why,
                "address": candidate.get("address"),
                "transaction_type": candidate.get("transaction_type"),
                "type": candidate.get("type"),
                "gouvernorats": candidate.get("gouvernorats"),
            }
        )
    return items


# Builds response.
def build_response(payload: Dict[str, Any]) -> Dict[str, Any]:
    message = str(payload.get("message") or "").strip()
    locale_hint = normalize_locale(payload.get("locale"))
    if is_pure_greeting(message):
        if locale_hint == "fr":
            reply = "Bonjour ! Dites-moi ce que vous cherchez (achat ou location, budget, région) et je vous trouverai les meilleurs biens."
        elif locale_hint == "ar":
            reply = "مرحباً! قل لي ماذا تبحث عنه (شراء أو كراء، الميزانية، والولاية) وسأقترح عليك أفضل العقارات."
        else:
            reply = "Hello! Tell me what you are looking for (buy or rent, budget, and area) and I will find the best properties for you."

        return {
            "mode": "clarification",
            "question": reply,
            "missing_fields": ["transaction_type", "gouvernorate", "max_budget"],
            "detected_profile": {},
        }

    if is_farewell_message(message):
        return {
            "mode": "clarification",
            "question": build_goodbye_message(locale_hint),
            "missing_fields": [],
            "detected_profile": {},
        }

    intent = derive_intent(payload)
    if intent.needs_clarification:
        return {
            "mode": "clarification",
            "question": build_clarification_question(intent.language, intent.missing_fields or [], intent),
            "missing_fields": intent.missing_fields or [],
            "detected_profile": intent.as_profile(),
        }

    candidates = payload.get("candidates") if isinstance(payload.get("candidates"), list) else []
    client_signals = payload.get("client_signals") if isinstance(payload.get("client_signals"), dict) else {}
    if not candidates:
        return {
            "mode": "clarification",
            "question": build_low_match_question(intent.language, intent, None),
            "missing_fields": [],
            "detected_profile": intent.as_profile(),
        }

    ranked = rank_candidates(intent, candidates, client_signals)
    if not ranked:
        relaxed_pool = find_best_available_pool(intent, candidates)
        if relaxed_pool:
            fallback_intent = Intent(
                language=intent.language,
                transaction_type=intent.transaction_type,
                gouvernorate=intent.gouvernorate,
                gouvernorates=intent.gouvernorates,
                min_budget=intent.min_budget,
                max_budget=intent.max_budget,
                budget_band=intent.budget_band,
                budget_candidates=intent.budget_candidates,
                budget_is_target=intent.budget_is_target,
                low_budget_mode=intent.low_budget_mode,
                strict_budget_cap=intent.strict_budget_cap,
                strict_location_only=intent.strict_location_only,
                allow_nearby_expansion=intent.allow_nearby_expansion,
                micro_area_hints=intent.micro_area_hints,
                requires_media=intent.requires_media,
                requires_verified=intent.requires_verified,
                database_only=intent.database_only,
            )
            relaxed_ranked = rank_candidates(fallback_intent, relaxed_pool, client_signals)
            if relaxed_ranked:
                items = build_recommendation_items(intent.language, relaxed_ranked, limit=3)
                return {
                    "mode": "recommendations",
                    "reply": build_best_available_reply(intent.language, intent, len(items)),
                    "filters_used": {
                        "language": intent.language,
                        "transaction_type": intent.transaction_type,
                        "property_type": intent.property_type,
                        "gouvernorate": intent.gouvernorate,
                        "gouvernorates": intent.gouvernorates,
                        "min_budget": intent.min_budget,
                        "max_budget": intent.max_budget,
                        "budget_band": intent.budget_band,
                        "budget_candidates": intent.budget_candidates,
                        "budget_is_target": intent.budget_is_target,
                        "family": intent.family,
                        "must_haves": intent.must_haves,
                        "low_budget_mode": intent.low_budget_mode,
                        "micro_area_hints": intent.micro_area_hints,
                        "strict_budget_cap": intent.strict_budget_cap,
                        "strict_location_only": intent.strict_location_only,
                        "allow_nearby_expansion": intent.allow_nearby_expansion,
                        "requires_media": intent.requires_media,
                        "requires_verified": intent.requires_verified,
                        "database_only": intent.database_only,
                        "best_available_fallback": True,
                        "personalization_applied": bool(payload.get("client_id")),
                    },
                    "items": items,
                }

        cheapest_relevant = find_cheapest_relevant_price(intent, candidates)
        return {
            "mode": "clarification",
            "question": build_low_match_question(intent.language, intent, cheapest_relevant),
            "missing_fields": [],
            "detected_profile": intent.as_profile(),
        }

    micro_area_hints = [normalize_text(item) for item in (intent.micro_area_hints or []) if item]
    if micro_area_hints:
        localized_ranked = [
            entry for entry in ranked if candidate_matches_micro_area(entry["candidate"], micro_area_hints)
        ]
        if localized_ranked:
            ranked = localized_ranked
        else:
            cheapest_relevant = find_cheapest_relevant_price(intent, candidates)
            return {
                "mode": "clarification",
                "question": build_low_match_question(intent.language, intent, cheapest_relevant),
                "missing_fields": [],
                "detected_profile": intent.as_profile(),
            }

    if intent.low_budget_mode and intent.max_budget is not None:
        cheapest_relevant = find_cheapest_relevant_price(intent, candidates)
        if cheapest_relevant is not None and cheapest_relevant > (intent.max_budget * 1.35):
            return {
                "mode": "clarification",
                "question": build_low_match_question(intent.language, intent, cheapest_relevant),
                "missing_fields": [],
                "detected_profile": intent.as_profile(),
            }

    top_score = ranked[0]["score"]
    if top_score < 8:
        # If strict core filters already align (transaction/location/budget),
        # prefer returning concrete options over another clarification loop.
        strict_constraint_match = False
        for entry in ranked[:5]:
            candidate = entry["candidate"]
            candidate_tx = str(candidate.get("transaction_type") or "")
            candidate_gov = normalize_gouvernorate(candidate.get("gouvernorats"))
            candidate_price = to_number(candidate.get("price"))

            matches_tx = (not intent.transaction_type) or (candidate_tx == intent.transaction_type)
            matches_gov = (not intent.gouvernorate) or (candidate_gov == intent.gouvernorate)
            matches_budget = (
                intent.max_budget is None
                or (candidate_price is not None and candidate_price <= intent.max_budget)
            )

            if matches_tx and matches_gov and matches_budget:
                strict_constraint_match = True
                break

        if not strict_constraint_match:
            cheapest = min((to_number(item.get("price")) for item in candidates), default=None)
            return {
                "mode": "clarification",
                "question": build_low_match_question(intent.language, intent, cheapest),
                "missing_fields": [],
                "detected_profile": intent.as_profile(),
            }

    items = build_recommendation_items(intent.language, ranked, limit=5)

    return {
        "mode": "recommendations",
        "reply": build_recommendation_reply(intent.language, len(items)),
        "filters_used": {
            "language": intent.language,
            "transaction_type": intent.transaction_type,
            "property_type": intent.property_type,
            "gouvernorate": intent.gouvernorate,
            "gouvernorates": intent.gouvernorates,
            "min_budget": intent.min_budget,
            "max_budget": intent.max_budget,
            "budget_band": intent.budget_band,
            "budget_candidates": intent.budget_candidates,
            "budget_is_target": intent.budget_is_target,
            "family": intent.family,
            "must_haves": intent.must_haves,
            "low_budget_mode": intent.low_budget_mode,
            "micro_area_hints": intent.micro_area_hints,
            "strict_budget_cap": intent.strict_budget_cap,
            "strict_location_only": intent.strict_location_only,
            "allow_nearby_expansion": intent.allow_nearby_expansion,
            "requires_media": intent.requires_media,
            "requires_verified": intent.requires_verified,
            "database_only": intent.database_only,
            "personalization_applied": bool(payload.get("client_id")),
        },
        "items": items,
    }


# Handles main.
def main() -> None:
    raw = sys.stdin.buffer.read().decode("utf-8", errors="replace")
    if not raw.strip():
        print(json.dumps({"mode": "clarification", "question": "Empty request.", "missing_fields": []}))
        return

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        print(json.dumps({"mode": "clarification", "question": "Invalid JSON payload.", "missing_fields": []}))
        return

    response = build_response(payload if isinstance(payload, dict) else {})
    print(json.dumps(response, ensure_ascii=False))


if __name__ == "__main__":
    main()


