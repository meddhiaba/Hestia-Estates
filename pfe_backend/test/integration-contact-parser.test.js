const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const integrationService = require('../src/services/integration.service');

const {
    BOOKING_WINDOW_DAYS,
    UX_FUNNEL_STAGES,
    extractName,
    extractEmail,
    extractPhone,
    normalizeTunisianPhone,
    parseChoiceNumber,
    parseConfirmationChoice,
    detectLanguageChoice,
    toDayKey,
    fromDayKey,
    buildDaysMessage,
    buildTimesMessage,
    buildReplyMarkupForStage,
    buildTelegramGlobalCommands,
    isUxFunnelStage,
    computeUxFunnelMetrics,
    splitName,
    listMissingContactFields,
} = integrationService._private;

describe('Integration contact parser', () => {
    it('parses free-format name + email + 8-digit Tunisian phone', () => {
        const text = 'meddhia ben aouiene contact.hestiaestates@gmail.com 22123456';
        assert.equal(extractName(text), 'meddhia ben aouiene');
        assert.equal(extractEmail(text), 'contact.hestiaestates@gmail.com');
        assert.equal(extractPhone(text), '22123456');
    });

    it('parses labeled nom/mail/tel format', () => {
        const text = 'nom : meddhia ben aouiene mail : contact.hestiaestates@gmail.com tel:22123456';
        assert.equal(extractName(text), 'meddhia ben aouiene');
        assert.equal(extractEmail(text), 'contact.hestiaestates@gmail.com');
        assert.equal(extractPhone(text), '22123456');
    });

    it('parses mixed labels without strict separators', () => {
        const text = 'nom meddhia ben aouiene mail :contact.hestiaestates@gmail.com num 22123456';
        assert.equal(extractName(text), 'meddhia ben aouiene');
        assert.equal(extractEmail(text), 'contact.hestiaestates@gmail.com');
        assert.equal(extractPhone(text), '22123456');
    });

    it('accepts +216 format and normalizes to 8 digits', () => {
        assert.equal(normalizeTunisianPhone('+216 22 345 678'), '22345678');
        assert.equal(extractPhone('tel: +216-22-345-678'), '22345678');
    });

    it('rejects non-Tunisian or non-8-digit phone values', () => {
        assert.equal(extractPhone('tel: 1234567'), null);
        assert.equal(extractPhone('tel: 12345678'), null);
        assert.equal(extractPhone('tel: +216 12 345 678'), null);
        assert.equal(extractPhone('tel: 00123456789'), null);
    });

    it('splits multi-word full name into first_name + last_name', () => {
        const split = splitName('meddhia ben aouiene');
        assert.deepEqual(split, { first_name: 'meddhia', last_name: 'ben aouiene' });
    });

    it('marks missing contact fields (name/phone/email) correctly', () => {
        const missing = listMissingContactFields({
            first_name: 'Client',
            last_name: 'Telegram',
            phone: '+2161234567',
            email: 'not-an-email',
        });
        assert.deepEqual(missing, [
            'nom + prenom',
            'telephone tunisien (8 chiffres, commence par 2, 3, 4, 5, 7 ou 9)',
            'email valide',
        ]);
    });

    it('accepts multi-digit menu choices (for day list up to 15)', () => {
        assert.equal(parseChoiceNumber('10', 15), 10);
        assert.equal(parseChoiceNumber('15', 15), 15);
        assert.equal(parseChoiceNumber('16', 15), null);
    });

    it('parses confirmation choices from numbers and text', () => {
        assert.equal(parseConfirmationChoice('1'), true);
        assert.equal(parseConfirmationChoice('2'), false);
        assert.equal(parseConfirmationChoice('confirm'), true);
        assert.equal(parseConfirmationChoice('retour'), false);
        assert.equal(parseConfirmationChoice('\u0646\u0639\u0645'), true);
    });

    it('detects language choices from number and text', () => {
        assert.equal(detectLanguageChoice('1'), 'ar');
        assert.equal(detectLanguageChoice('2'), 'en');
        assert.equal(detectLanguageChoice('3'), 'fr');
        assert.equal(detectLanguageChoice('english'), 'en');
        assert.equal(detectLanguageChoice('francais'), 'fr');
        assert.equal(detectLanguageChoice('\u0627\u0644\u0639\u0631\u0628\u064a\u0629'), 'ar');
    });

    it('serializes/parses day keys and rejects invalid day keys', () => {
        const day = new Date(2026, 3, 1); // 1 April 2026
        assert.equal(toDayKey(day), '2026-04-01');
        const parsed = fromDayKey('2026-04-01');
        assert.ok(parsed instanceof Date);
        assert.equal(toDayKey(parsed), '2026-04-01');
        assert.equal(fromDayKey('2026-02-31'), null);
    });

    it('builds day/time choice messages with expected structure', () => {
        const days = [{ day: '2026-04-01' }, { day: '2026-04-15' }];
        const dayMessage = buildDaysMessage(days, 'Africa/Tunis');
        assert.match(dayMessage, /Etape 1\/2/);
        assert.match(dayMessage, /1\./);
        assert.match(dayMessage, /2\./);
        assert.match(dayMessage, new RegExp(`${BOOKING_WINDOW_DAYS}`));

        const timesMessage = buildTimesMessage([
            { start: '2026-04-01T09:00:00.000Z', end: '2026-04-01T10:00:00.000Z' },
            { start: '2026-04-01T10:00:00.000Z', end: '2026-04-01T11:00:00.000Z' },
        ], 'Africa/Tunis', '2026-04-01');
        assert.match(timesMessage, /Jour choisi/);
        assert.match(timesMessage, /1\./);
        assert.match(timesMessage, /2\./);

        const dayMessageEn = buildDaysMessage(days, 'Africa/Tunis', 'en');
        assert.match(dayMessageEn, /Step 1\/2/);

        const timesMessageAr = buildTimesMessage([
            { start: '2026-04-01T09:00:00.000Z', end: '2026-04-01T10:00:00.000Z' },
        ], 'Africa/Tunis', '2026-04-01', 'ar');
        assert.match(timesMessageAr, /2\/2/);
    });

    it('builds keyboard reply markup for language/day/slot stages', () => {
        const languageMarkup = buildReplyMarkupForStage('awaiting_language_choice', {}, 'fr');
        assert.equal(languageMarkup.replyMarkupType, 'replyKeyboard');
        assert.equal(languageMarkup.replyMarkup.keyboard[0][0].text, '1. \u0627\u0644\u0639\u0631\u0628\u064a\u0629');

        const dayMarkup = buildReplyMarkupForStage(
            'awaiting_day_choice',
            { proposed_days: [{ day: '2026-04-01' }, { day: '2026-04-15' }], timezone: 'Africa/Tunis' },
            'en'
        );
        assert.equal(dayMarkup.replyMarkupType, 'replyKeyboard');
        assert.equal(dayMarkup.replyMarkup.keyboard.length, 2);
        assert.match(dayMarkup.replyMarkup.keyboard[0][0].text, /^1\./);

        const slotMarkup = buildReplyMarkupForStage(
            'awaiting_slot_choice',
            {
                proposed_slots: [
                    { start: '2026-04-01T09:00:00.000Z', end: '2026-04-01T10:00:00.000Z' },
                    { start: '2026-04-01T10:00:00.000Z', end: '2026-04-01T11:00:00.000Z' },
                ],
                timezone: 'Africa/Tunis',
            },
            'fr'
        );
        assert.equal(slotMarkup.replyMarkupType, 'replyKeyboard');
        assert.match(slotMarkup.replyMarkup.keyboard[0][0].text, /^1\./);

        const idleMarkup = buildReplyMarkupForStage('idle', {}, 'fr');
        assert.equal(idleMarkup.replyMarkupType, 'replyKeyboardRemove');
        assert.equal(idleMarkup.replyMarkup.remove_keyboard, true);

        const cancelConfirmMarkup = buildReplyMarkupForStage('awaiting_cancel_confirmation', {}, 'fr');
        assert.equal(cancelConfirmMarkup.replyMarkupType, 'replyKeyboard');
        assert.equal(cancelConfirmMarkup.replyMarkup.keyboard[0][0].text, '1. Confirmer');

        const rescheduleConfirmMarkup = buildReplyMarkupForStage('awaiting_reschedule_confirmation', {}, 'en');
        assert.equal(rescheduleConfirmMarkup.replyMarkupType, 'replyKeyboard');
        assert.equal(rescheduleConfirmMarkup.replyMarkup.keyboard[0][0].text, '1. Confirm');
    });

    it('builds localized global command payloads with help/settings aliases', () => {
        const frCommands = buildTelegramGlobalCommands('fr');
        const enCommands = buildTelegramGlobalCommands('en');
        const arCommands = buildTelegramGlobalCommands('ar');

        const frNames = frCommands.map((cmd) => cmd.command);
        const enNames = enCommands.map((cmd) => cmd.command);
        const arNames = arCommands.map((cmd) => cmd.command);

        assert.deepEqual(frNames, ['start', 'help', 'settings', 'annuler', 'reprogrammer', 'aide']);
        assert.deepEqual(enNames, ['start', 'help', 'settings', 'annuler', 'reprogrammer', 'aide']);
        assert.deepEqual(arNames, ['start', 'help', 'settings', 'annuler', 'reprogrammer', 'aide']);
        assert.match(frCommands[1].description, /aide/i);
        assert.match(enCommands[2].description, /language/i);
        assert.ok(String(arCommands[2].description || '').length > 0);
    });

    it('detects funnel stages used for lightweight UX tracking', () => {
        assert.ok(Array.isArray(UX_FUNNEL_STAGES));
        assert.equal(isUxFunnelStage('awaiting_language_choice'), true);
        assert.equal(isUxFunnelStage('awaiting_slot_choice'), true);
        assert.equal(isUxFunnelStage('awaiting_reschedule_choice'), false);
        assert.equal(isUxFunnelStage('idle'), false);
    });

    it('starts and completes booking funnel metrics with stage durations', () => {
        const startedAt = new Date('2026-04-01T08:00:00.000Z');
        const completeAt = new Date('2026-04-01T08:12:00.000Z');

        const startMetrics = computeUxFunnelMetrics({
            currentStage: 'idle',
            nextStage: 'awaiting_language_choice',
            previousContext: {},
            nextContext: { language: 'fr' },
            calendarAction: 'NONE',
            now: startedAt,
        });

        assert.equal(startMetrics.nextContext.ux_funnel.active, true);
        assert.equal(startMetrics.nextContext.ux_funnel.current_stage, 'awaiting_language_choice');
        assert.equal(startMetrics.metricEvents[0].action, 'TELEGRAM_UX_FUNNEL_STARTED');

        const completionMetrics = computeUxFunnelMetrics({
            currentStage: 'awaiting_slot_choice',
            nextStage: 'idle',
            previousContext: {
                ux_funnel: {
                    ...startMetrics.nextContext.ux_funnel,
                    current_stage: 'awaiting_slot_choice',
                    stage_entered_at: '2026-04-01T08:10:00.000Z',
                    stage_durations_ms: {
                        awaiting_language_choice: 60000,
                    },
                },
            },
            nextContext: { language: 'fr' },
            calendarAction: 'CREATE',
            appointmentId: 'apt-1',
            now: completeAt,
        });

        assert.equal(completionMetrics.nextContext.ux_funnel.active, false);
        assert.equal(completionMetrics.nextContext.ux_funnel.last_outcome, 'confirmed');
        assert.equal(completionMetrics.nextContext.ux_funnel.total_duration_ms, 720000);
        assert.equal(completionMetrics.nextContext.ux_funnel.stage_durations_ms.awaiting_slot_choice, 120000);

        const eventActions = completionMetrics.metricEvents.map((event) => event.action);
        assert.deepEqual(eventActions, ['TELEGRAM_UX_STAGE_METRIC', 'TELEGRAM_UX_FUNNEL_COMPLETED']);
    });

    it('marks dropoff when funnel exits to idle without confirmation', () => {
        const dropoffMetrics = computeUxFunnelMetrics({
            currentStage: 'awaiting_contact_info',
            nextStage: 'idle',
            previousContext: {
                ux_funnel: {
                    version: 'booking-funnel-v1',
                    active: true,
                    started_at: '2026-04-01T08:00:00.000Z',
                    current_stage: 'awaiting_contact_info',
                    stage_entered_at: '2026-04-01T08:05:00.000Z',
                    stage_durations_ms: {},
                },
            },
            nextContext: { language: 'fr' },
            calendarAction: 'NONE',
            now: new Date('2026-04-01T08:06:00.000Z'),
        });

        assert.equal(dropoffMetrics.nextContext.ux_funnel.active, false);
        assert.equal(dropoffMetrics.nextContext.ux_funnel.last_outcome, 'dropoff');
        const dropoffEvent = dropoffMetrics.metricEvents.find((event) => event.action === 'TELEGRAM_UX_FUNNEL_DROPOFF');
        assert.ok(dropoffEvent);
        assert.equal(dropoffEvent.changes.dropped_stage, 'awaiting_contact_info');
    });
});
