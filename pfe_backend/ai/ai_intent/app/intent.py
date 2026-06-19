# -*- coding: utf-8 -*-

from pathlib import Path
from typing import Optional, Tuple

from setfit import SetFitModel


BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / "models" / "intent_setfit"

_model = None


# Returns model.
def get_model() -> Optional[SetFitModel]:
    """
    Loads the SetFit model once and reuses it.
    If the model is not trained yet, returns None instead of crashing the API.
    """
    global _model

    if _model is not None:
        return _model

    if not MODEL_DIR.exists():
        return None

    try:
        _model = SetFitModel.from_pretrained(str(MODEL_DIR))
        return _model
    except Exception:
        return None


# Detects mode rules.
def detect_mode_rules(text: str, current_mode: Optional[str] = None) -> Tuple[str, float]:
    """
    Backup intent detector.
    Used when the ML model is missing, not trained, or uncertain.
    """
    lowered = (text or "").lower().strip()

    cancel_keywords = [
        "cancel",
        "cancel it",
        "cancel my appointment",
        "cancel my visit",
        "delete my booking",
        "remove my appointment",
        "forget it",
        "never mind",
        "i changed my mind",

        "annuler",
        "annule",
        "j'annule",
        "supprimer",
        "supprime",
        "je ne veux plus",
        "annuler mon rendez-vous",
        "annuler ma visite",

        "نلغي",
        "نحب نلغي",
        "إلغاء",
        "الغاء",
        "إلغي",
        "الغيه",
        "فسخ",
        "نحي الموعد",

        "batalt",
        "batal",
        "battel",
        "battal",
        "manich jey",
        "menich jey",
        "mechni jey",
        "machni jey",
        "mch bech nji",
        "ma3adech n7eb",
        "nlghi",
        "fasakh",
    ]

    reschedule_keywords = [
        "reschedule",
        "change my appointment",
        "change the time",
        "change the date",
        "move my visit",
        "move my appointment",
        "postpone",
        "another time",
        "another slot",
        "different time",

        "reprogrammer",
        "changer",
        "déplacer",
        "deplacer",
        "reporter",
        "autre horaire",
        "autre date",

        "نبدل",
        "نحب نبدل",
        "نغير",
        "نحب نغير",
        "بدل",
        "أجل",
        "ناجل",

        "nbadel",
        "nbdl",
        "n7eb nbdl",
        "nheb nbdl",
        "ngayar",
        "n8ayer",
        "wa9t e5er",
        "waqt ekher",
    ]

    book_keywords = [
        "book",
        "book a visit",
        "schedule",
        "schedule a visit",
        "reserve",
        "appointment",
        "visit",
        "viewing",
        "see the property",
        "check the house",

        "réserver",
        "reserver",
        "planifier",
        "prendre rendez-vous",
        "prendre un rendez-vous",
        "visiter",
        "visite",
        "rendez-vous",
        "rdv",

        "نحجز",
        "نحب نحجز",
        "زيارة",
        "نحب زيارة",
        "نحب نشوف",
        "نحب نزور",
        "احجز",

        "n7eb n7jez",
        "nheb n7jez",
        "n7eb nchouf",
        "nheb nchouf",
        "nlawej",
        "visita",
    ]

    if any(keyword in lowered for keyword in cancel_keywords):
        return "CANCEL", 0.90

    if any(keyword in lowered for keyword in reschedule_keywords):
        return "RESCHEDULE", 0.88

    if any(keyword in lowered for keyword in book_keywords):
        return "BOOK", 0.86

    if current_mode:
        return current_mode, 0.40

    return "UNKNOWN", 0.20


# Detects mode ml.
def detect_mode_ml(text: str, current_mode: Optional[str] = None) -> Tuple[str, float]:
    """
    Main intent detector.
    Uses SetFit if available, otherwise rules.
    """
    model = get_model()

    if model is None:
        return detect_mode_rules(text, current_mode)

    try:
        probs = model.predict_proba([text])[0]
        labels = list(model.labels)

        max_idx = int(probs.argmax())
        predicted_label = str(labels[max_idx])
        confidence = float(probs[max_idx])

        if confidence < 0.60:
            rule_mode, rule_conf = detect_mode_rules(text, current_mode)

            if rule_mode != "UNKNOWN" and rule_conf >= confidence:
                return rule_mode, rule_conf

            if current_mode:
                return current_mode, confidence

        return predicted_label, confidence

    except Exception:
        return detect_mode_rules(text, current_mode)