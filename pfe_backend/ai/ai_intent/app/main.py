# -*- coding: utf-8 -*-

from fastapi import FastAPI

from app.schemas import InterpretRequest, InterpretResponse
from app.intent import detect_mode_ml
from app.extraction import extract_all, detect_language, detect_sub_intent


app = FastAPI(title="Telegram Booking AI Service V5")


@app.get("/")
# Handles root.
def root():
    return {
        "ok": True,
        "message": "Telegram Booking AI service V5 is running",
    }


@app.get("/health")
# Handles health.
def health():
    return {
        "ok": True,
        "status": "healthy",
    }


@app.post("/interpret", response_model=InterpretResponse)
# Handles interpret.
def interpret(payload: InterpretRequest):
    text = payload.text or ""
    current_step = payload.current_step or "ai_mode"

    language = detect_language(text, payload.language_hint)

    mode, mode_confidence = detect_mode_ml(
        text=text,
        current_mode=payload.current_mode,
    )

    available_choices = [
        choice.model_dump()
        for choice in payload.available_choices
    ]

    sub_intent, sub_intent_confidence = detect_sub_intent(
        text=text,
        current_step=current_step,
        available_choices=available_choices,
    )

    extracted = extract_all(
        text=text,
        mode=mode,
        current_step=current_step,
        language_hint=language,
        available_choices=available_choices,
    )

    return InterpretResponse(
        language=language,
        mode=mode,
        mode_confidence=mode_confidence,
        sub_intent=sub_intent,
        sub_intent_confidence=sub_intent_confidence,
        extracted=extracted,
        missing_fields=[],
    )