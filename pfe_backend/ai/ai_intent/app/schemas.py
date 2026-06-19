# -*- coding: utf-8 -*-

from typing import Optional, Dict, Any, Literal, List
from pydantic import BaseModel, Field


ModeType = Literal["BOOK", "RESCHEDULE", "CANCEL", "UNKNOWN"]

StepType = Literal[
    "ai_mode",
    "awaiting_confirmation",
    "awaiting_meet_slot_choice",
    "completed",
    "expired",
    "unknown",
]

SubIntentType = Literal[
    "PROVIDE_APPOINTMENT_INFO",
    "CHOOSE_MEET_SLOT",
    "CONFIRM_YES",
    "CONFIRM_NO",
    "ADD_NOTE",
    "SKIP_NOTE",
    "CHANGE_TIME",
    "CANCEL_FLOW",
    "ASK_HELP",
    "UNKNOWN",
]


class AvailableChoice(BaseModel):
    type: Optional[str] = None
    index: Optional[int] = None
    label: Optional[str] = None
    startIso: Optional[str] = None
    endIso: Optional[str] = None


class InterpretRequest(BaseModel):
    text: str
    current_mode: Optional[ModeType] = None
    current_step: Optional[str] = "ai_mode"
    known_slots: Dict[str, Any] = Field(default_factory=dict)
    available_choices: List[AvailableChoice] = Field(default_factory=list)
    language_hint: Optional[str] = None


class InterpretResponse(BaseModel):
    language: str = "en"
    mode: ModeType = "UNKNOWN"
    mode_confidence: float = 0.0
    sub_intent: SubIntentType = "UNKNOWN"
    sub_intent_confidence: float = 0.0
    extracted: Dict[str, Any] = Field(default_factory=dict)
    missing_fields: List[str] = Field(default_factory=list)