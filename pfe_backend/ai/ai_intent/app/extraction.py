# -*- coding: utf-8 -*-

import re
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List

import dateparser


TIME_RE = re.compile(r"\b([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)\b", re.IGNORECASE)

DURATION_HOUR_MIN_RE = re.compile(r"\b(\d{1,2})\s*h\s*(\d{1,2})\b", re.IGNORECASE)

DURATION_HOUR_RE = re.compile(
    r"\b(\d{1,2})\s*(h|hour|hours|heure|heures|ساعة|ساعات|sa3a|saa)\b",
    re.IGNORECASE,
)

DURATION_MIN_RE = re.compile(
    r"\b(\d{1,3})\s*(min|mins|minute|minutes|mn|دقيقة|دقايق|dkika|d9i9a|daq|da9i9a)\b",
    re.IGNORECASE,
)

WEEKDAY_ALIASES = {
    0: ["monday", "lundi", "الإثنين", "الاثنين", "tnin", "thnin", "ithnin", "nhar thnin"],
    1: ["tuesday", "mardi", "الثلاثاء", "tlet", "thletha", "nhar tlet"],
    2: ["wednesday", "mercredi", "الأربعاء", "الاربعاء", "larb3a", "larbaa"],
    3: ["thursday", "jeudi", "الخميس", "khmis", "5mis", "nhar khmis"],
    4: ["friday", "vendredi", "الجمعة", "jem3a", "jom3a", "jomo3a", "nhar jem3a"],
    5: ["saturday", "samedi", "السبت", "sebt", "sabt"],
    6: ["sunday", "dimanche", "الأحد", "الاحد", "a7ad", "ahad"],
}

# Normalizes common typos.
def normalize_common_typos(text: str) -> str:
    value = text or ""

    replacements = {
        "tomorow": "tomorrow",
        "tommorow": "tomorrow",
        "tmrw": "tomorrow",
        "apointment": "appointment",
        "appointement": "appointment",
        "schedual": "schedule",
        "shedule": "schedule",
        "reschedul": "reschedule",

        "demainn": "demain",
        "rendz vous": "rendez vous",
        "rendezvous": "rendez vous",
        "deusieme": "deuxieme",
        "duxieme": "deuxieme",
        "douxieme": "deuxieme",
        "troiseme": "troisieme",

        "ghodwaa": "ghodwa",
        "ghodwa": "ghodwa",
        "jomaa": "jom3a",
        "jemaa": "jem3a",
        "sa7a": "sa3a",
        "saa": "sa3a",
        "waqt": "wa9t",
    }

    lowered = value.lower()

    for wrong, correct in replacements.items():
        lowered = lowered.replace(wrong, correct)

    return lowered

# Normalizes text.
def normalize_text(text: str) -> str:
    value = (text or "").strip()
    value = value.replace("،", ":")
    value = value.replace("’", "'")
    value = normalize_common_typos(value)
    return value


# Detects language.
def detect_language(text: str, language_hint: Optional[str] = None) -> str:
    value = (text or "").lower().strip()

    if re.search(r"[\u0600-\u06ff]", value):
        return "ar"

    arabizi_markers = [
        "n7eb", "nheb", "n7ibb", "nheb", "ena", "enti",
        "ghodwa", "ghodwa", "ghadwa", "lyoum", "elyoum",
        "jem3a", "jom3a", "jomo3a", "tnin", "tlet", "larb3a", "khmis", "sebt",
        "sa3a", "saa", "wa9t", "waqt", "nhar",
        "nbadel", "nbdl", "nبدل", "n8ayer", "ngayer", "nghayar",
        "nlghi", "nلغي", "batalt", "batal", "fasakh",
        "manich", "menich", "mechni", "mch", "mesh", "bech", "bch",
        "najem", "najjem", "nجم", "nra", "nchouf", "nzour",
        "dar", "3a9ar", "3akar", "7ouma", "7ajtich",
        "mte3i", "mte3", "mtaa", "fi tounes"
    ]

    if any(marker in value for marker in arabizi_markers):
        return "ar"

    french_markers = [
        "je ", "j'", "veux", "voudrais", "souhaite",
        "réserver", "reserver", "rendez-vous",
        "demain", "aujourd'hui", "annuler",
        "reprogrammer", "déplacer", "deplacer",
        "bonjour", "merci", "oui", "non",
        "pouvez-vous", "est-ce", "horaire", "créneau", "creneau"
    ]

    if any(marker in value for marker in french_markers):
        return "fr"

    if language_hint:
        hint = language_hint.lower().strip()
        if hint.startswith("ar"):
            return "ar"
        if hint.startswith("fr"):
            return "fr"
        if hint.startswith("en"):
            return "en"

    return "en"

# Handles extract time.
def extract_time(text: str) -> Optional[str]:
    value = normalize_text(text)
    lowered = value.lower()

    match = TIME_RE.search(value)
    if match:
        hour = int(match.group(1))
        minute = int(match.group(2))
        return f"{hour:02d}:{minute:02d}"

    hour_only_patterns = [
        r"\b(?:at|à|a|m3a|maa|مع|الساعة)\s*([1-9]|1[0-9]|2[0-3])\s*(am|pm)?\b",
        r"\b([1-9]|1[0-9]|2[0-3])\s*(am|pm)\b",
        r"\b([1-9]|1[0-9]|2[0-3])\s*(h|heure|sa3a|saa|ساعة)\b",
    ]

    morning_markers = [
        "morning", "am", "matin", "صباح", "sbe7", "sbeh", "sbah"
    ]

    afternoon_markers = [
        "afternoon", "evening", "pm", "aprem", "après-midi", "apres-midi",
        "soir", "مساء", "العشية", "3chiya", "achiya", "ba3d edhhor"
    ]

    for pattern in hour_only_patterns:
        match = re.search(pattern, lowered)
        if match:
            hour = int(match.group(1))
            suffix = None

            if len(match.groups()) >= 2:
                suffix = match.group(2)

            has_morning = any(marker in lowered for marker in morning_markers)
            has_afternoon = any(marker in lowered for marker in afternoon_markers)

            if suffix == "pm" and hour < 12:
                hour += 12
            elif suffix == "am" and hour == 12:
                hour = 0
            elif has_afternoon and 1 <= hour <= 11:
                hour += 12
            elif has_morning:
                hour = hour
            else:
                if 1 <= hour <= 7:
                    hour += 12

            return f"{hour:02d}:00"

    return None

# Handles extract duration.
def extract_duration(text: str) -> Optional[int]:
    value = normalize_text(text).lower()

    match = DURATION_HOUR_MIN_RE.search(value)
    if match:
        hours = int(match.group(1))
        minutes = int(match.group(2))
        return hours * 60 + minutes

    match = DURATION_HOUR_RE.search(value)
    if match:
        return int(match.group(1)) * 60

    match = DURATION_MIN_RE.search(value)
    if match:
        return int(match.group(1))

    phrase_map = {
        "half an hour": 30,
        "half hour": 30,
        "one hour": 60,
        "an hour": 60,

        "demi heure": 30,
        "demi-heure": 30,
        "une heure": 60,

        "نص ساعة": 30,
        "نصف ساعة": 30,
        "ساعة ونص": 90,
        "ساعة و نصف": 90,
        "ساعة": 60,

        "nos sa3a": 30,
        "nos saa": 30,
        "sa3a w nos": 90,
        "saa w nos": 90,
        "sa3a": 60,
    }

    for phrase, minutes in phrase_map.items():
        if phrase in value:
            return minutes

    return None


# Handles next weekday.
def _next_weekday(target_weekday: int, include_today: bool = False) -> datetime:
    now = datetime.now()
    days_ahead = target_weekday - now.weekday()

    if days_ahead < 0:
        days_ahead += 7
    elif days_ahead == 0 and not include_today:
        days_ahead = 7

    target = now + timedelta(days=days_ahead)
    return target.replace(hour=0, minute=0, second=0, microsecond=0)


# Handles extract day by rules.
def extract_day_by_rules(text: str) -> Optional[str]:
    value = normalize_text(text).lower()
    now = datetime.now()

    today_aliases = [
        "today",
        "aujourd'hui",
        "aujourdhui",
        "اليوم",
        "lyoum",
        "elyoum",
    ]

    tomorrow_aliases = [
        "tomorrow",
        "demain",
        "غدوة",
        "غدا",
        "بكرة",
        "ghodwa",
        "ghadwa",
        "bukra",
    ]

    if any(alias in value for alias in today_aliases):
        return now.date().isoformat()

    if any(alias in value for alias in tomorrow_aliases):
        return (now + timedelta(days=1)).date().isoformat()

    for weekday_number, aliases in WEEKDAY_ALIASES.items():
        if any(alias in value for alias in aliases):
            target = _next_weekday(weekday_number)
            return target.date().isoformat()

    return None


# Handles extract day by dateparser.
def extract_day_by_dateparser(text: str, language: str) -> Optional[str]:
    value = normalize_text(text)
    now = datetime.now()

    languages = ["en", "fr", "ar"]

    if language == "en":
        languages = ["en", "fr", "ar"]
    elif language == "fr":
        languages = ["fr", "en", "ar"]
    elif language == "ar":
        languages = ["ar", "en", "fr"]

    parsed = dateparser.parse(
        value,
        settings={
            "PREFER_DATES_FROM": "future",
            "RELATIVE_BASE": now,
            "RETURN_AS_TIMEZONE_AWARE": False,
        },
        languages=languages,
    )

    if not parsed:
        return None

    return parsed.date().isoformat()


# Handles extract day.
def extract_day(text: str, language: str) -> Optional[str]:
    by_rules = extract_day_by_rules(text)
    if by_rules:
        return by_rules

    return extract_day_by_dateparser(text, language)


# Handles extract note.
def extract_note(text: str, mode: str) -> Optional[str]:
    value = normalize_text(text)
    lowered = value.lower().strip()

    if mode != "BOOK":
        return None

    skip_words = [
        "no",
        "non",
        "لا",
        "no note",
        "sans note",
        "no remarque",
        "skip",
    ]

    if lowered in skip_words:
        return None

    note_markers = [
        "note",
        "message for the agent",
        "tell the agent",
        "inform the agent",

        "remarque",
        "message pour l'agent",
        "message pour agent",
        "dire à l'agent",
        "dire a l'agent",

        "ملاحظة",
        "قول للوكيل",
        "رسالة للوكيل",
    ]

    for marker in note_markers:
        if marker in lowered:
            cleaned = value

            for m in note_markers:
                cleaned = re.sub(re.escape(m), "", cleaned, flags=re.IGNORECASE)

            cleaned = cleaned.strip(" :-،")
            return cleaned or value

    return None


# Parses choice index from text.
def parse_choice_index_from_text(text: str, max_choice: int = 10) -> Optional[int]:
    value = normalize_text(text).lower().strip()

    number_match = re.search(r"\b([1-9])\b", value)
    if number_match:
        index = int(number_match.group(1))
        if 1 <= index <= max_choice:
            return index

    ordinal_map = {
        1: [
            "first",
            "1st",
            "one",
            "premier",
            "première",
            "premiere",
            "الأول",
            "الاول",
            "الأولى",
            "الاولى",
            "loula",
            "lowla",
        ],
        2: [
            "second",
            "2nd",
            "two",
            "deuxième",
            "deuxieme",
            "الثاني",
            "الثانية",
            "thenya",
            "thaniya",
        ],
        3: [
            "third",
            "3rd",
            "three",
            "troisième",
            "troisieme",
            "الثالث",
            "الثالثة",
            "theltha",
        ],
    }

    for index, aliases in ordinal_map.items():
        if index <= max_choice and any(alias in value for alias in aliases):
            return index

    return None


# Detects sub intent.
def detect_sub_intent(
    text: str,
    current_step: str,
    available_choices: Optional[List[Dict[str, Any]]] = None,
) -> tuple[str, float]:
    value = normalize_text(text).lower().strip()
    choices = available_choices or []

    yes_words = [
        "yes",
        "y",
        "yeah",
        "yep",
        "confirm",
        "ok",
        "okay",
        "sure",
        "oui",
        "o",
        "d'accord",
        "daccord",
        "نعم",
        "اي",
        "أجل",
        "اجل",
        "باهي",
        "صحيح",
    ]

    no_words = [
        "no",
        "n",
        "nope",
        "cancel",
        "non",
        "لا",
        "annuler",
        "batalt",
    ]

    if value in yes_words:
        return "CONFIRM_YES", 0.95

    if value in no_words:
        return "CONFIRM_NO", 0.95

    if current_step == "awaiting_meet_slot_choice":
        max_choice = len(choices) if choices else 10
        choice_index = parse_choice_index_from_text(value, max_choice=max_choice)
        time_value = extract_time(value)

        if choice_index or time_value:
            return "CHOOSE_MEET_SLOT", 0.95

    skip_note_words = [
        "no note",
        "no",
        "non",
        "sans note",
        "لا",
        "بدون ملاحظة",
        "skip",
    ]

    if value in skip_note_words:
        return "SKIP_NOTE", 0.90

    add_note_markers = [
        "note",
        "message",
        "remarque",
        "ملاحظة",
        "قول للوكيل",
    ]

    if any(marker in value for marker in add_note_markers):
        return "ADD_NOTE", 0.80

    change_time_markers = [
        "change time",
        "another time",
        "different time",
        "changer l'heure",
        "autre horaire",
        "وقت آخر",
        "wa9t e5er",
    ]

    if any(marker in value for marker in change_time_markers):
        return "CHANGE_TIME", 0.80

    help_markers = [
        "help",
        "what",
        "how",
        "aide",
        "comment",
        "مساعدة",
        "شنوة",
    ]

    if any(marker in value for marker in help_markers):
        return "ASK_HELP", 0.55

    return "PROVIDE_APPOINTMENT_INFO", 0.50


# Handles extract all.
def extract_all(
    text: str,
    mode: str,
    current_step: str = "ai_mode",
    language_hint: Optional[str] = None,
    available_choices: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    language = detect_language(text, language_hint)

    extracted: Dict[str, Any] = {
        "selectedDay": extract_day(text, language),
        "selectedTime": extract_time(text),
        "durationMinutes": extract_duration(text),
        "note": extract_note(text, mode),
    }

    if current_step == "awaiting_meet_slot_choice":
        choices = available_choices or []
        max_choice = len(choices) if choices else 10
        choice_index = parse_choice_index_from_text(text, max_choice=max_choice)

        if choice_index is not None:
            extracted["selectedChoiceIndex"] = choice_index

    return {key: value for key, value in extracted.items() if value is not None}