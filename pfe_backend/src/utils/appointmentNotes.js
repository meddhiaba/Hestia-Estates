const APPOINTMENT_NOTES_PREFIX = '__DARNA_APPOINTMENT_NOTES_V1__';

// Normalizes a note value to a trimmed string or null.
function normalizeNoteValue(value) {
    if (value === null || value === undefined) return null;

    const normalized = String(value).trim();
    return normalized ? normalized : null;
}

// Parses the raw appointment notes field into logical note buckets.
function parseAppointmentNotes(rawNotes) {
    const raw = normalizeNoteValue(rawNotes);
    if (!raw) {
        return {
            clientNote: null,
            agentNote: null,
        };
    }

    if (!raw.startsWith(APPOINTMENT_NOTES_PREFIX)) {
        return {
            clientNote: raw,
            agentNote: null,
        };
    }

    const payload = raw.slice(APPOINTMENT_NOTES_PREFIX.length);

    try {
        const parsed = JSON.parse(payload);
        return {
            clientNote: normalizeNoteValue(parsed?.clientNote),
            agentNote: normalizeNoteValue(parsed?.agentNote),
        };
    } catch {
        return {
            clientNote: raw,
            agentNote: null,
        };
    }
}

// Serializes logical notes back into the single appointment.notes column.
function serializeAppointmentNotes({ clientNote = null, agentNote = null } = {}) {
    const normalizedClientNote = normalizeNoteValue(clientNote);
    const normalizedAgentNote = normalizeNoteValue(agentNote);

    if (!normalizedClientNote && !normalizedAgentNote) {
        return null;
    }

    if (normalizedClientNote && !normalizedAgentNote) {
        return normalizedClientNote;
    }

    return `${APPOINTMENT_NOTES_PREFIX}${JSON.stringify({
        clientNote: normalizedClientNote,
        agentNote: normalizedAgentNote,
    })}`;
}

// Preserves the agent note while changing the client note.
function updateClientNotePreservingAgentNote(rawNotes, nextClientNote) {
    const parsed = parseAppointmentNotes(rawNotes);
    return serializeAppointmentNotes({
        clientNote: nextClientNote,
        agentNote: parsed.agentNote,
    });
}

// Preserves the client note while changing the agent note.
function updateAgentNotePreservingClientNote(rawNotes, nextAgentNote) {
    const parsed = parseAppointmentNotes(rawNotes);
    return serializeAppointmentNotes({
        clientNote: parsed.clientNote,
        agentNote: nextAgentNote,
    });
}

// Appends a completion reason to the agent note when an appointment is closed early.
function applyEarlyCompletionReason(rawNotes, reason) {
    const parsed = parseAppointmentNotes(rawNotes);
    const normalizedReason = normalizeNoteValue(reason);

    if (!normalizedReason) {
        return serializeAppointmentNotes(parsed);
    }

    const completionLine = `Completion reason: ${normalizedReason}`;
    const nextAgentNote = parsed.agentNote
        ? `${parsed.agentNote}\n\n${completionLine}`
        : completionLine;

    return serializeAppointmentNotes({
        clientNote: parsed.clientNote,
        agentNote: nextAgentNote,
    });
}

module.exports = {
    APPOINTMENT_NOTES_PREFIX,
    normalizeNoteValue,
    parseAppointmentNotes,
    serializeAppointmentNotes,
    updateClientNotePreservingAgentNote,
    updateAgentNotePreservingClientNote,
    applyEarlyCompletionReason,
};
