const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const calendarAvailabilityService = require('./calendarAvailability.service');
const {
    DEFAULT_WORKING_HOURS_START,
    DEFAULT_WORKING_HOURS_END,
    minutesToTime,
    resolveWorkingHoursRange,
    formatTimeFromUtcDate,
} = require('../utils/workingHours');

const ACTIVE_APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED'];
const BOOKING_WINDOW_DAYS = 14;
const SLOT_DURATION_MS = 60 * 60 * 1000;
const MIN_LEAD_TIME_MS = 2 * 60 * 60 * 1000;
const MAX_SLOTS_PER_DAY = 5;
const LUNCH_BREAK_START_MINUTES = 12 * 60;
const LUNCH_BREAK_END_MINUTES = 13 * 60;
const TUNISIA_CC = '216';
const TUNISIAN_TELEPHONY_FIRST_DIGIT_REGEX = /^[234579]/;
const DEFAULT_LANGUAGE = 'fr';
const TELEGRAM_BOT_API_BASE_URL = 'https://api.telegram.org';
const TELEGRAM_COMMANDS_SYNC_TTL_MS = 6 * 60 * 60 * 1000;
const TELEGRAM_COMMANDS_VERSION = 'darna-telegram-commands-v1';
const UX_FUNNEL_VERSION = 'booking-funnel-v1';
const UX_FUNNEL_START_STAGE = 'awaiting_language_choice';
const UX_FUNNEL_STAGES = [
    'awaiting_language_choice',
    'awaiting_contact_info',
    'awaiting_day_choice',
    'awaiting_slot_choice',
];
const UX_FUNNEL_STAGE_SET = new Set(UX_FUNNEL_STAGES);
const LANGUAGE_ORDER = ['ar', 'en', 'fr'];
const LANGUAGE_LOCALES = {
    fr: 'fr-FR',
    en: 'en-GB',
    ar: 'ar-TN',
};
const PHONE_CANDIDATE_REGEX = /(?:\+|00)?\d[\d\s().-]{6,}\d/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const CONTACT_NAME_LABEL_REGEX = /(?:^|[\s,;|])(?:nom|name|prenom|firstname|fullname|full\s*name|\u0627\u0644\u0627\u0633\u0645|\u0627\u0633\u0645|\u0627\u0644\u0644\u0642\u0628)\s*[:=-]?\s*([\p{L}' -]{3,120}?)(?=(?:\s+(?:mail|email|e-?mail|tel|telephone|phone|num|numero|\u0631\u0642\u0645|\u0647\u0627\u062a\u0641)\b)|$)/iu;
const CONTACT_LABELS_REGEX = /\b(?:nom|name|prenom|firstname|fullname|mail|email|e-?mail|tel|telephone|phone|num|numero|\u0627\u0644\u0627\u0633\u0645|\u0627\u0633\u0645|\u0627\u0644\u0644\u0642\u0628|\u0631\u0642\u0645|\u0647\u0627\u062a\u0641)\b/giu;
const NAME_WORD_REGEX = /[\p{L}][\p{L}'-]*/gu;
const ARABIC_INDIC_DIGITS = {
    '\u0660': '0',
    '\u0661': '1',
    '\u0662': '2',
    '\u0663': '3',
    '\u0664': '4',
    '\u0665': '5',
    '\u0666': '6',
    '\u0667': '7',
    '\u0668': '8',
    '\u0669': '9',
};
const EASTERN_ARABIC_INDIC_DIGITS = {
    '\u06F0': '0',
    '\u06F1': '1',
    '\u06F2': '2',
    '\u06F3': '3',
    '\u06F4': '4',
    '\u06F5': '5',
    '\u06F6': '6',
    '\u06F7': '7',
    '\u06F8': '8',
    '\u06F9': '9',
};

const I18N = {
    fr: {
        labelName: 'nom + prenom',
        labelPhone: 'telephone tunisien (8 chiffres, commence par 2, 3, 4, 5, 7 ou 9)',
        labelEmail: 'email valide',
        contactInvalid: (fields) => `Je n'ai pas bien lu: ${fields}.`,
        contactMissing: (fields) => `Il manque encore: ${fields}.`,
        contactInputSeen: (input) => `Message recu: "${input}".`,
        contactSendSingle: 'Envoyez un seul message avec ces 3 infos:',
        contactLineName: '1. Nom et prenom',
        contactLineEmail: '2. Email valide',
        contactLinePhone: '3. Telephone tunisien (8 chiffres, commence par 2/3/4/5/7/9, ex: 22123456)',
        contactLineCountry: '+216 est accepte et converti automatiquement.',
        contactAnyOrder: 'Ordre libre. Exemples:',
        dayStep: 'Etape 1/2 - Choisissez le jour de visite.',
        dayWindow: (days) => `Periode autorisee: aujourd'hui jusqu'a J+${days}.`,
        daySendNumber: 'Touchez un bouton jour, ou envoyez son numero.',
        selectedDay: (dayLabel) => `Jour choisi: ${dayLabel}`,
        chooseTime: 'Choisissez l\'heure de visite.',
        timeStep: 'Etape 2/2 - Choisissez l\'heure.',
        timeCount: (count) => `Creneaux disponibles (${count}):`,
        timeSendNumber: 'Touchez un bouton horaire, ou envoyez son numero.',
        commandsTitle: 'Commandes utiles',
        commandStart: '/start - Nouveau rendez-vous',
        commandCancel: '/annuler - Annuler le prochain rendez-vous',
        commandReschedule: '/reprogrammer - Reprogrammer le prochain rendez-vous',
        commandHelp: '/help - Aide rapide',
        commandLegacyHelp: '/aide - Alias francais de /help',
        commandSettings: '/settings - Langue et preferences',
        settingsIntro: 'Parametres Darna.\nChoisissez votre langue.',
        settingsSaved: 'C\'est fait. Votre langue est enregistree.',
        tgDescStart: 'Commencer ou reprendre une reservation',
        tgDescHelp: 'Afficher l aide rapide',
        tgDescSettings: 'Langue et preferences',
        tgDescCancel: 'Annuler le prochain rendez-vous',
        tgDescReschedule: 'Reprogrammer le prochain rendez-vous',
        tgDescAide: 'Alias francais de help',
        idleLine1: 'Bienvenue chez Darna Immo.',
        idleLine2: 'Pour commencer, ouvrez le lien Telegram depuis le site puis envoyez /start avec le token.',
        idleLine3: 'Ensuite, je vous guide: contact, jour, puis heure.',
        startUnrecognized: 'Lien /start non reconnu. Reouvrez le lien du site puis renvoyez /start.',
        propertyNotFound: 'Desole, ce bien est introuvable pour le moment. Reessayez depuis le site Darna.',
        sessionExpired: 'Session expiree. Reouvrez le lien du site pour recommencer.',
        noSlots: (days) => `Desole, aucun creneau disponible sur les ${days} prochains jours. Reessayez plus tard.`,
        invalidChoice: (max) => `Choix invalide. Envoyez un numero entre 1 et ${max}.`,
        invalidChoiceWithInput: (input, max) => `Choix invalide: "${input}". Envoyez un numero entre 1 et ${max}.`,
        languageChoiceFailed: (input) => `Langue non reconnue dans: "${input}".`,
        quickButtonsHint: 'Astuce: utilisez les boutons ci-dessous.',
        dayUnavailable: 'Ce jour n\'est plus disponible.',
        slotUnavailableDay: 'Ce creneau n\'est plus disponible pour ce jour.',
        slotUnavailableTime: 'Ce creneau n\'est plus disponible.',
        bookingConfirmed: (slotLabel) => `Parfait. Rendez-vous confirme pour ${slotLabel}.\n\nResume: c'est bien enregistre.\nVerifiez votre Gmail pour la confirmation.\n\nBesoin de changer l'heure ? Envoyez /reprogrammer a tout moment.`,
        noActiveToCancel: 'Vous n\'avez aucun rendez-vous actif a annuler.',
        cancellationDone: 'C\'est fait. Le rendez-vous est annule.\n\nBesoin d\'un nouveau creneau ? Envoyez /start quand vous voulez.',
        noActiveToReschedule: 'Vous n\'avez aucun rendez-vous actif a reprogrammer.',
        noRescheduleSlots: (days) => `Desole, aucun nouveau creneau n'est disponible dans les ${days} prochains jours.`,
        rescheduleStart: 'Reprogrammation: choisissez d\'abord le nouveau jour.',
        rescheduleSessionExpired: 'La session de reprogrammation a expire. Envoyez /reprogrammer pour recommencer.',
        rescheduleAppointmentMissing: 'Je ne retrouve pas ce rendez-vous pour la reprogrammation.',
        rescheduleDone: (slotLabel) => `C'est fait. Rendez-vous reprogramme pour ${slotLabel}.\n\nVerifiez votre Gmail pour la mise a jour.\nBesoin d'un autre changement ? Envoyez /reprogrammer a tout moment.`,
        confirmYesOption: '1. Confirmer',
        confirmNoOption: '2. Retour',
        confirmChoiceHint: 'Touchez un bouton, ou envoyez 1 pour confirmer et 2 pour revenir.',
        confirmInvalid: (input) => `Reponse non reconnue: "${input}".`,
        cancelConfirmPrompt: (slotLabel) => `Vous allez annuler ce rendez-vous: ${slotLabel}.`,
        cancelConfirmQuestion: 'Confirmer l\'annulation ?',
        cancelSessionExpired: 'La session d\'annulation a expire. Envoyez /annuler pour recommencer.',
        cancelAborted: 'D\'accord, aucun changement. Votre rendez-vous est conserve.',
        rescheduleConfirmPrompt: (slotLabel) => `Nouveau creneau choisi: ${slotLabel}.`,
        rescheduleConfirmQuestion: 'Confirmer la reprogrammation ?',
        rescheduleAborted: 'D\'accord, aucun changement. Choisissez un autre creneau si besoin.',
    },
    en: {
        labelName: 'first + last name',
        labelPhone: 'Tunisian phone (8 digits, starts with 2, 3, 4, 5, 7, or 9)',
        labelEmail: 'valid email',
        contactInvalid: (fields) => `I could not read this clearly: ${fields}.`,
        contactMissing: (fields) => `Still needed: ${fields}.`,
        contactInputSeen: (input) => `I received: "${input}".`,
        contactSendSingle: 'Send one message with these 3 details:',
        contactLineName: '1. First and last name',
        contactLineEmail: '2. Valid email',
        contactLinePhone: '3. Tunisian phone (8 digits, starts with 2/3/4/5/7/9, example: 22123456)',
        contactLineCountry: '+216 format is accepted and auto-converted.',
        contactAnyOrder: 'Any order is fine. Examples:',
        dayStep: 'Step 1/2 - Choose your visit day.',
        dayWindow: (days) => `Allowed range: today up to +${days} days.`,
        daySendNumber: 'Tap a day button, or send its number.',
        selectedDay: (dayLabel) => `Selected day: ${dayLabel}`,
        chooseTime: 'Choose your visit time.',
        timeStep: 'Step 2/2 - Choose your time.',
        timeCount: (count) => `Available slots (${count}):`,
        timeSendNumber: 'Tap a time button, or send its number.',
        commandsTitle: 'Useful commands',
        commandStart: '/start - New booking',
        commandCancel: '/annuler - Cancel next appointment',
        commandReschedule: '/reprogrammer - Reschedule next appointment',
        commandHelp: '/help - Quick help',
        commandLegacyHelp: '/aide - French alias for /help',
        commandSettings: '/settings - Language and preferences',
        settingsIntro: 'Darna settings.\nChoose your language.',
        settingsSaved: 'Done. Your language has been saved.',
        tgDescStart: 'Start or resume a booking',
        tgDescHelp: 'Show help menu',
        tgDescSettings: 'Language and preferences',
        tgDescCancel: 'Cancel your next appointment',
        tgDescReschedule: 'Reschedule your next appointment',
        tgDescAide: 'French help alias',
        idleLine1: 'Welcome to Darna Immo.',
        idleLine2: 'To begin, open the Telegram link from the website, then send /start with the token.',
        idleLine3: 'Then I guide you step by step: contact, day, then time.',
        startUnrecognized: 'Start link not recognized. Please open the website link again and send /start.',
        propertyNotFound: 'Sorry, I cannot find this property right now. Please try again from the Darna website.',
        sessionExpired: 'This session has expired. Please open the website link again to restart.',
        noSlots: (days) => `Sorry, no slot is available in the next ${days} days. Please try again later.`,
        invalidChoice: (max) => `Invalid choice. Send a number between 1 and ${max}.`,
        invalidChoiceWithInput: (input, max) => `Invalid choice: "${input}". Send a number between 1 and ${max}.`,
        languageChoiceFailed: (input) => `I could not detect a language from: "${input}".`,
        quickButtonsHint: 'Tip: use the buttons below.',
        dayUnavailable: 'This day is no longer available.',
        slotUnavailableDay: 'This slot is no longer available for that day.',
        slotUnavailableTime: 'This slot is no longer available.',
        bookingConfirmed: (slotLabel) => `Perfect. Your Darna appointment is confirmed for ${slotLabel}.\n\nSummary: everything is saved.\nPlease check your Gmail for confirmation.\n\nNeed a change? Use /reprogrammer anytime.`,
        noActiveToCancel: 'You have no active appointment to cancel.',
        cancellationDone: 'Done. Your appointment has been cancelled.\n\nNeed a new slot? Send /start anytime.',
        noActiveToReschedule: 'You have no active appointment to reschedule.',
        noRescheduleSlots: (days) => `Sorry, no new slot is available in the next ${days} days.`,
        rescheduleStart: 'Reschedule: first choose the new day.',
        rescheduleSessionExpired: 'The reschedule session has expired. Send /reprogrammer to start again.',
        rescheduleAppointmentMissing: 'I cannot find this appointment for rescheduling.',
        rescheduleDone: (slotLabel) => `Done. Your appointment has been rescheduled to ${slotLabel}.\n\nPlease check your Gmail for the update.\nNeed another change? Use /reprogrammer anytime.`,
        confirmYesOption: '1. Confirm',
        confirmNoOption: '2. Go back',
        confirmChoiceHint: 'Tap a button, or send 1 to confirm and 2 to go back.',
        confirmInvalid: (input) => `I could not read this answer: "${input}".`,
        cancelConfirmPrompt: (slotLabel) => `You are about to cancel this appointment: ${slotLabel}.`,
        cancelConfirmQuestion: 'Confirm cancellation?',
        cancelSessionExpired: 'The cancellation session has expired. Send /annuler to start again.',
        cancelAborted: 'No problem, no change was made. Your appointment stays as is.',
        rescheduleConfirmPrompt: (slotLabel) => `New selected slot: ${slotLabel}.`,
        rescheduleConfirmQuestion: 'Confirm reschedule?',
        rescheduleAborted: 'No problem, no change was made. Pick another slot if you want.',
    },
    ar: {
        labelName: 'الاسم + اللقب',
        labelPhone: 'رقم تونسي (8 أرقام ويبدأ بـ 2 أو 3 أو 4 أو 5 أو 7 أو 9)',
        labelEmail: 'بريد إلكتروني صحيح',
        contactInvalid: (fields) => `لم أفهم هذه المعلومات بشكل واضح: ${fields}.`,
        contactMissing: (fields) => `ما زلت بحاجة إلى: ${fields}.`,
        contactInputSeen: (input) => `تم استلام: "${input}".`,
        contactSendSingle: 'أرسل كل المعلومات في رسالة واحدة حتى نتحقق بسرعة:',
        contactLineName: '1. الاسم واللقب',
        contactLineEmail: '2. بريد إلكتروني صحيح',
        contactLinePhone: '3. رقم تونسي من 8 أرقام ويبدأ بـ 2/3/4/5/7/9 (مثال: 22123456)',
        contactLineCountry: 'صيغة +216 مقبولة ويتم تحويلها تلقائيا.',
        contactAnyOrder: 'يمكنك الكتابة بأي ترتيب. أمثلة:',
        dayStep: 'ممتاز. الخطوة 1/2: اختر يوم الزيارة.',
        dayWindow: (days) => `يمكنك الاختيار من اليوم وحتى ${days} يوما القادمة.`,
        daySendNumber: 'اضغط زر اليوم أو أرسل رقمه.',
        selectedDay: (dayLabel) => `اليوم المختار: ${dayLabel}`,
        chooseTime: 'اختر وقت الزيارة.',
        timeStep: 'الخطوة 2/2: اختر الوقت المناسب لك.',
        timeCount: (count) => `هذه ${count} مواعيد متاحة:`,
        timeSendNumber: 'اضغط زر الوقت أو أرسل رقمه.',
        commandsTitle: 'الأوامر المفيدة',
        commandStart: '/start - ابدأ حجز موعد جديد',
        commandCancel: '/annuler - إلغاء أقرب موعد',
        commandReschedule: '/reprogrammer - إعادة جدولة أقرب موعد',
        commandHelp: '/help - عرض المساعدة السريعة',
        commandLegacyHelp: '/aide - مرادف فرنسي لـ /help',
        commandSettings: '/settings - اللغة والتفضيلات',
        settingsIntro: 'إعدادات دارنا.\nاختر لغتك.',
        settingsSaved: 'تم حفظ اللغة بنجاح.',
        tgDescStart: 'ابدأ أو واصل الحجز',
        tgDescHelp: 'عرض قائمة المساعدة',
        tgDescSettings: 'اللغة والتفضيلات',
        tgDescCancel: 'إلغاء أقرب موعد',
        tgDescReschedule: 'إعادة جدولة أقرب موعد',
        tgDescAide: 'مرادف المساعدة بالفرنسية',
        idleLine1: 'مرحبا بك في دارنا إيمو.',
        idleLine2: 'للبدء، افتح رابط تيليغرام من الموقع ثم أرسل /start مع الرمز.',
        idleLine3: 'بعدها سأرشدك خطوة بخطوة: المعلومات، اليوم، ثم الوقت.',
        startUnrecognized: 'لم أتعرف على رابط البداية. افتح رابط الموقع مرة أخرى ثم أرسل /start.',
        propertyNotFound: 'عذرا، لا يمكنني العثور على هذا العقار حاليا. حاول مرة أخرى من موقع دارنا.',
        sessionExpired: 'انتهت الجلسة. افتح رابط الموقع من جديد للبدء مرة أخرى.',
        noSlots: (days) => `عذرا، لا توجد مواعيد متاحة خلال ${days} يوما القادمة. حاول لاحقا.`,
        invalidChoice: (max) => `خيار غير صحيح. أرسل رقما بين 1 و ${max}.`,
        invalidChoiceWithInput: (input, max) => `خيار غير صحيح: "${input}". أرسل رقما بين 1 و ${max}.`,
        languageChoiceFailed: (input) => `لم أتمكن من تحديد اللغة من: "${input}".`,
        quickButtonsHint: 'نصيحة: استخدم الأزرار في الأسفل.',
        dayUnavailable: 'هذا اليوم لم يعد متاحا.',
        slotUnavailableDay: 'هذا الموعد لم يعد متاحا لهذا اليوم.',
        slotUnavailableTime: 'هذا الموعد لم يعد متاحا.',
        bookingConfirmed: (slotLabel) => `ممتاز. تم تأكيد موعد دارنا يوم ${slotLabel}.\n\nالملخص: تم حفظ الموعد.\nتفقد Gmail لرسالة التأكيد.\n\nإذا أردت التغيير لاحقا أرسل /reprogrammer في أي وقت.`,
        noActiveToCancel: 'ليس لديك موعد نشط لإلغائه.',
        cancellationDone: 'تم. تم إلغاء موعدك بنجاح.\n\nإذا أردت حجزا جديدا أرسل /start في أي وقت.',
        noActiveToReschedule: 'ليس لديك موعد نشط لإعادة جدولته.',
        noRescheduleSlots: (days) => `عذرا، لا توجد مواعيد جديدة متاحة خلال ${days} يوما القادمة.`,
        rescheduleStart: 'إعادة الجدولة: اختر اليوم الجديد أولا.',
        rescheduleSessionExpired: 'انتهت جلسة إعادة الجدولة. أرسل /reprogrammer للبدء من جديد.',
        rescheduleAppointmentMissing: 'لا يمكنني العثور على هذا الموعد لإعادة الجدولة.',
        rescheduleDone: (slotLabel) => `تم. تمت إعادة جدولة موعدك إلى ${slotLabel}.\n\nتفقد Gmail لتجد التحديث.\nإذا أردت تعديلا آخر أرسل /reprogrammer في أي وقت.`,
        confirmYesOption: '1. تأكيد',
        confirmNoOption: '2. رجوع',
        confirmChoiceHint: 'اضغط زرا، أو أرسل 1 للتأكيد و2 للرجوع.',
        confirmInvalid: (input) => `لم أفهم هذا الرد: "${input}".`,
        cancelConfirmPrompt: (slotLabel) => `سيتم إلغاء موعدك: ${slotLabel}.`,
        cancelConfirmQuestion: 'هل تؤكد الإلغاء؟',
        cancelSessionExpired: 'انتهت جلسة الإلغاء. أرسل /annuler للبدء من جديد.',
        cancelAborted: 'حسنا، لم يتم أي تغيير.',
        rescheduleConfirmPrompt: (slotLabel) => `الموعد الجديد: ${slotLabel}.`,
        rescheduleConfirmQuestion: 'هل تؤكد إعادة الجدولة؟',
        rescheduleAborted: 'مفهوم. اختر موعدا آخر إذا أردت.',
    },
};

// Normalizes digits.
function normalizeDigits(value) {
    return String(value || '')
        .replace(/[\u0660-\u0669]/g, (digit) => ARABIC_INDIC_DIGITS[digit] || digit)
        .replace(/[\u06F0-\u06F9]/g, (digit) => EASTERN_ARABIC_INDIC_DIGITS[digit] || digit);
}

// Normalizes language.
function normalizeLanguage(value) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return null;

    if (['fr', 'french', 'francais', 'français', 'fran\u00e7ais'].includes(normalized)) return 'fr';
    if (['en', 'english', 'anglais'].includes(normalized)) return 'en';
    if ([
        'ar',
        'arabic',
        'arabe',
        'arab',
        '\u0627\u0644\u0639\u0631\u0628\u064a\u0629',
        '\u0639\u0631\u0628\u064a',
        '\u0639\u0631\u0628\u064a\u0629',
    ].includes(normalized)) return 'ar';
    return null;
}

// Resolves language.
function resolveLanguage(value, fallback = DEFAULT_LANGUAGE) {
    return normalizeLanguage(value) || fallback;
}

// Resolves telegram app language.
function resolveTelegramAppLanguage(value, fallback = null) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return fallback;
    const primary = normalized.split(/[-_]/)[0];
    return normalizeLanguage(primary) || fallback;
}

// Returns language pack.
function getLanguagePack(language = DEFAULT_LANGUAGE) {
    const resolved = resolveLanguage(language, DEFAULT_LANGUAGE);
    return I18N[resolved] || I18N[DEFAULT_LANGUAGE];
}

// Returns contact field label.
function getContactFieldLabel(fieldKey, language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    if (fieldKey === 'name') return pack.labelName;
    if (fieldKey === 'phone') return pack.labelPhone;
    return pack.labelEmail;
}

// Normalizes message block.
function normalizeMessageBlock(value) {
    return String(value || '')
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.replace(/\s+$/g, ''))
        .join('\n')
        .trim();
}

// Handles join message blocks.
function joinMessageBlocks(...blocks) {
    return blocks
        .flatMap((block) => (Array.isArray(block) ? block : [block]))
        .map((block) => normalizeMessageBlock(block))
        .filter(Boolean)
        .join('\n\n');
}

// Handles strip emoji characters.
function stripEmojiCharacters(value) {
    return String(value || '').replace(/\p{Extended_Pictographic}+/gu, '');
}

// Builds professional greeting.
function buildProfessionalGreeting(language = DEFAULT_LANGUAGE) {
    const resolved = resolveLanguage(language, DEFAULT_LANGUAGE);
    if (resolved === 'fr') return 'Bonjour. Bienvenue chez Darna Immo.';
    if (resolved === 'ar') return '\u0645\u0631\u062d\u0628\u0627. \u0623\u0647\u0644\u0627 \u0628\u0643 \u0641\u064a \u062f\u0627\u0631\u0646\u0627 \u0627\u064a\u0645\u0648.';
    return 'Hello. Welcome to Darna Immo.';
}

// Handles has leading greeting.
function hasLeadingGreeting(value) {
    return /^(hello|welcome|bonjour|bienvenue|\u0645\u0631\u062d\u0628\u0627|\u0623\u0647\u0644\u0627)/iu.test(String(value || '').trim());
}

// Formats telegram reply text.
function formatTelegramReplyText(message, language = DEFAULT_LANGUAGE) {
    const sanitized = normalizeMessageBlock(stripEmojiCharacters(message));
    const greeting = buildProfessionalGreeting(language);
    if (!sanitized) return greeting;
    if (hasLeadingGreeting(sanitized)) return sanitized;
    return joinMessageBlocks(greeting, sanitized);
}

// Lists missing contact field keys.
function listMissingContactFieldKeys(client) {
    const missing = [];
    if (!hasValidClientName(client)) missing.push('name');
    if (!hasValidClientPhone(client)) missing.push('phone');
    if (!hasValidClientEmail(client)) missing.push('email');
    return missing;
}

// Builds language selection prompt.
function buildLanguageSelectionPrompt(includeGreeting = false) {
    const greeting = includeGreeting
        ? [
            'Welcome to Darna Immo booking.',
            'Bienvenue sur Darna Immo.',
            '\u0645\u0631\u062d\u0628\u0627 \u0628\u0643 \u0641\u064a \u062d\u062c\u0632 \u062f\u0627\u0631\u0646\u0627 \u0627\u064a\u0645\u0648.',
        ].join('\n')
        : '';

    return joinMessageBlocks(
        greeting,
        'Choisissez votre langue / Choose your language / \u0627\u062e\u062a\u0631 \u0644\u063a\u062a\u0643:',
        [
            '1. \u0627\u0644\u0639\u0631\u0628\u064a\u0629',
            '2. English',
            '3. Francais',
        ].join('\n'),
        'Touchez un bouton, ou envoyez 1, 2 ou 3 / Tap a button, or send 1, 2, or 3 / \u0627\u0631\u0633\u0644 1 \u0627\u0648 2 \u0627\u0648 3'
    );
}

// Handles as object.
function asObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

// Normalizes stage name.
function normalizeStageName(stage, fallback = 'idle') {
    const normalized = String(stage || '').trim();
    return normalized || fallback;
}

// Handles is ux funnel stage.
function isUxFunnelStage(stage) {
    return UX_FUNNEL_STAGE_SET.has(normalizeStageName(stage));
}

// Parses iso date safe.
function parseIsoDateSafe(value) {
    if (!value) return null;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
}

// Handles compute duration ms.
function computeDurationMs(startIso, endDate = new Date()) {
    const start = parseIsoDateSafe(startIso);
    if (!start) return null;
    const delta = endDate.getTime() - start.getTime();
    return delta >= 0 ? delta : 0;
}

// Handles compute ux funnel metrics.
function computeUxFunnelMetrics({
    currentStage = 'idle',
    nextStage = 'idle',
    previousContext = {},
    nextContext = {},
    calendarAction = 'NONE',
    appointmentId = null,
    now = new Date(),
} = {}) {
    const current = normalizeStageName(currentStage);
    const next = normalizeStageName(nextStage);
    const nowDate = now instanceof Date ? now : new Date(now);
    const nowIso = nowDate.toISOString();

    const prevContext = asObject(previousContext);
    const mergedNextContext = { ...asObject(nextContext) };

    const previousFunnel = asObject(prevContext.ux_funnel);
    const previousStageDurations = asObject(previousFunnel.stage_durations_ms);
    const stageDurations = { ...previousStageDurations };
    const metricEvents = [];

    let funnel = Object.keys(previousFunnel).length
        ? { ...previousFunnel, stage_durations_ms: stageDurations }
        : null;
    if (funnel && funnel.version && funnel.version !== UX_FUNNEL_VERSION) {
        funnel = null;
    }

    const hasActiveFunnel = funnel?.active === true;
    const shouldStartFunnel = !hasActiveFunnel && next === UX_FUNNEL_START_STAGE;
    const isBookingConfirmed =
        next === 'idle'
        && String(calendarAction || 'NONE').toUpperCase() === 'CREATE'
        && Boolean(appointmentId);

    if (shouldStartFunnel) {
        funnel = {
            version: UX_FUNNEL_VERSION,
            active: true,
            started_at: nowIso,
            current_stage: next,
            stage_entered_at: nowIso,
            stage_durations_ms: {},
            last_outcome: null,
            last_outcome_at: null,
            completed_at: null,
            total_duration_ms: null,
        };

        metricEvents.push({
            action: 'TELEGRAM_UX_FUNNEL_STARTED',
            changes: {
                funnel_version: UX_FUNNEL_VERSION,
                start_stage: next,
            },
        });
    }

    if (funnel?.active) {
        const trackedStage = normalizeStageName(funnel.current_stage || current, current);
        const changedStage = next !== trackedStage;
        const exitsToIdle = next === 'idle';
        const exitsOutsideFunnel = !isUxFunnelStage(next) && !exitsToIdle;
        const isTerminal = changedStage || isBookingConfirmed || exitsToIdle || exitsOutsideFunnel;

        if (isTerminal && isUxFunnelStage(trackedStage)) {
            const stageDuration = computeDurationMs(
                funnel.stage_entered_at || funnel.started_at,
                nowDate
            );

            if (Number.isFinite(stageDuration)) {
                const previousValue = Number(stageDurations[trackedStage] || 0);
                stageDurations[trackedStage] = previousValue + stageDuration;
            }

            metricEvents.push({
                action: 'TELEGRAM_UX_STAGE_METRIC',
                changes: {
                    stage: trackedStage,
                    next_stage: next,
                    stage_duration_ms: Number.isFinite(stageDuration) ? stageDuration : null,
                    calendar_action: calendarAction || 'NONE',
                    appointment_id: appointmentId || null,
                },
            });
        }

        const totalDuration = computeDurationMs(funnel.started_at, nowDate);
        if (isBookingConfirmed) {
            funnel = {
                ...funnel,
                active: false,
                current_stage: null,
                stage_entered_at: null,
                stage_durations_ms: stageDurations,
                last_outcome: 'confirmed',
                last_outcome_at: nowIso,
                completed_at: nowIso,
                total_duration_ms: Number.isFinite(totalDuration) ? totalDuration : null,
            };

            metricEvents.push({
                action: 'TELEGRAM_UX_FUNNEL_COMPLETED',
                changes: {
                    outcome: 'confirmed',
                    total_duration_ms: Number.isFinite(totalDuration) ? totalDuration : null,
                    stage_durations_ms: stageDurations,
                    appointment_id: appointmentId || null,
                },
            });
        } else if (exitsToIdle || exitsOutsideFunnel) {
            const outcome = exitsOutsideFunnel ? 'left_funnel' : 'dropoff';
            funnel = {
                ...funnel,
                active: false,
                current_stage: null,
                stage_entered_at: null,
                stage_durations_ms: stageDurations,
                last_outcome: outcome,
                last_outcome_at: nowIso,
                completed_at: nowIso,
                total_duration_ms: Number.isFinite(totalDuration) ? totalDuration : null,
            };

            metricEvents.push({
                action: 'TELEGRAM_UX_FUNNEL_DROPOFF',
                changes: {
                    outcome,
                    dropped_stage: trackedStage,
                    next_stage: next,
                    calendar_action: calendarAction || 'NONE',
                    total_duration_ms: Number.isFinite(totalDuration) ? totalDuration : null,
                    stage_durations_ms: stageDurations,
                },
            });
        } else if (isUxFunnelStage(next) && changedStage) {
            funnel = {
                ...funnel,
                active: true,
                current_stage: next,
                stage_entered_at: nowIso,
                stage_durations_ms: stageDurations,
            };
        } else {
            funnel = {
                ...funnel,
                active: true,
                current_stage: trackedStage,
                stage_entered_at: funnel.stage_entered_at || nowIso,
                stage_durations_ms: stageDurations,
            };
        }
    }

    if (funnel && Object.keys(funnel).length > 0) {
        mergedNextContext.ux_funnel = funnel;
    } else {
        delete mergedNextContext.ux_funnel;
    }

    return {
        nextContext: mergedNextContext,
        metricEvents,
    };
}

// Handles truncate text.
function truncateText(value, max = 500) {
    const text = String(value || '').trim();
    if (text.length <= max) return text;
    return `${text.slice(0, max)}...`;
}

// Normalizes email.
function normalizeEmail(raw) {
    if (!raw) return null;
    const normalized = String(raw).trim().toLowerCase();
    if (!STRICT_EMAIL_REGEX.test(normalized)) return null;
    return normalized;
}

// Normalizes tunisian phone.
function normalizeTunisianPhone(raw) {
    if (!raw) return null;
    const digits = normalizeDigits(raw).replace(/\D+/g, '');
    if (!digits) return null;

    // Handles is valid national.
    const isValidNational = (value) => (
        value.length === 8 && TUNISIAN_TELEPHONY_FIRST_DIGIT_REGEX.test(value)
    );

    if (isValidNational(digits)) return digits;
    if (digits.length === 11 && digits.startsWith(TUNISIA_CC)) {
        const national = digits.slice(3);
        return isValidNational(national) ? national : null;
    }
    if (digits.length === 13 && digits.startsWith(`00${TUNISIA_CC}`)) {
        const national = digits.slice(5);
        return isValidNational(national) ? national : null;
    }
    return null;
}

// Handles extract phone.
function extractPhone(text) {
    const candidates = String(text || '').match(new RegExp(PHONE_CANDIDATE_REGEX.source, 'g')) || [];
    for (const candidate of candidates) {
        const normalized = normalizeTunisianPhone(candidate);
        if (normalized) return normalized;
    }
    return null;
}

// Handles extract email.
function extractEmail(text) {
    const match = String(text || '').match(EMAIL_REGEX);
    if (!match) return null;
    return normalizeEmail(match[0]);
}

// Normalizes name candidate.
function normalizeNameCandidate(raw) {
    if (!raw) return null;
    const clean = String(raw)
        .replace(/[_]+/g, ' ')
        .replace(/[,:;|/\\]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (!clean) return null;

    const words = clean.match(NAME_WORD_REGEX) || [];
    if (words.length < 2) return null;
    return words.join(' ');
}

// Handles extract name.
function extractName(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return null;

    const labeled = trimmed.match(CONTACT_NAME_LABEL_REGEX);
    if (labeled) {
        const normalized = normalizeNameCandidate(labeled[1]);
        if (normalized) return normalized;
    }

    const noEmail = trimmed.replace(new RegExp(EMAIL_REGEX.source, 'g'), ' ');
    const noPhone = noEmail.replace(new RegExp(PHONE_CANDIDATE_REGEX.source, 'g'), ' ');
    const noLabels = noPhone.replace(CONTACT_LABELS_REGEX, ' ');
    const normalized = normalizeNameCandidate(noLabels);
    if (normalized) {
        return normalized;
    }

    return null;
}

// Handles split name.
function splitName(fullName, fallbackFirst = 'Client', fallbackLast = 'Telegram') {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { first_name: fallbackFirst, last_name: fallbackLast };
    if (parts.length === 1) return { first_name: parts[0], last_name: fallbackLast };
    if (parts.length === 2) return { first_name: parts[0], last_name: parts[1] };

    return {
        first_name: parts[0],
        last_name: parts.slice(1).join(' '),
    };
}

// Handles has valid client name.
function hasValidClientName(client) {
    const first = String(client?.first_name || '').trim();
    const last = String(client?.last_name || '').trim();
    if (!first || !last) return false;
    if (/^client$/i.test(first) && /^telegram$/i.test(last)) return false;
    return true;
}

// Handles has valid client phone.
function hasValidClientPhone(client) {
    return Boolean(normalizeTunisianPhone(client?.phone));
}

// Handles has valid client email.
function hasValidClientEmail(client) {
    return Boolean(normalizeEmail(client?.email));
}

// Lists missing contact fields.
function listMissingContactFields(client, language = DEFAULT_LANGUAGE) {
    const missingKeys = listMissingContactFieldKeys(client);
    return missingKeys.map((fieldKey) => getContactFieldLabel(fieldKey, language));
}

// Builds contact info request message.
function buildContactInfoRequestMessage(missingFields, invalidFields = [], language = DEFAULT_LANGUAGE, options = {}) {
    const pack = getLanguagePack(language);
    const safeOptions = asObject(options);
    const statusLines = [];
    if (invalidFields.length) {
        statusLines.push(pack.contactInvalid(invalidFields.join(' + ')));
    }
    if (missingFields.length) {
        statusLines.push(pack.contactMissing(missingFields.join(' + ')));
    }
    if (safeOptions.inputText) {
        const received = normalizeRecoveryInput(safeOptions.inputText, 80);
        if (received && typeof pack.contactInputSeen === 'function') {
            statusLines.push(pack.contactInputSeen(received));
        }
    }

    const requiredFieldsBlock = [
        pack.contactLineName,
        pack.contactLineEmail,
        pack.contactLinePhone,
    ].join('\n');

    const examplesBlock = [
        'meddhia ben aouiene contact.hestiaestates@gmail.com 22123456',
        'nom : meddhia ben aouiene mail : contact.hestiaestates@gmail.com tel:22123456',
        'nom meddhia ben aouiene mail :contact.hestiaestates@gmail.com num 22123456',
    ].join('\n');

    return joinMessageBlocks(
        statusLines.join('\n'),
        pack.contactSendSingle,
        requiredFieldsBlock,
        pack.contactLineCountry,
        pack.contactAnyOrder,
        examplesBlock
    );
}

// Parses choice number.
function parseChoiceNumber(text, max) {
    const normalizedText = normalizeDigits(text);
    const match = normalizedText.match(/\b([1-9]\d{0,2})\b/);
    if (!match) return null;
    const n = Number(match[1]);
    if (n < 1 || n > max) return null;
    return n;
}

// Normalizes recovery input.
function normalizeRecoveryInput(value, max = 80) {
    return truncateText(
        String(value || '')
            .replace(/\s+/g, ' ')
            .trim(),
        max
    );
}

// Builds invalid choice recovery message.
function buildInvalidChoiceRecoveryMessage(text, max, language = DEFAULT_LANGUAGE, fallbackMessage = '') {
    const pack = getLanguagePack(language);
    const received = normalizeRecoveryInput(text, 60) || '?';
    const invalidLine = typeof pack.invalidChoiceWithInput === 'function'
        ? pack.invalidChoiceWithInput(received, max)
        : pack.invalidChoice(max);

    return joinMessageBlocks(
        invalidLine,
        pack.quickButtonsHint || '',
        fallbackMessage
    );
}

// Parses confirmation choice.
function parseConfirmationChoice(text) {
    const normalizedText = normalizeDigits(text);
    const numericChoice = parseChoiceNumber(normalizedText, 2);
    if (numericChoice === 1) return true;
    if (numericChoice === 2) return false;

    const lowered = String(normalizedText || '').trim().toLowerCase();
    if (!lowered) return null;

    if (/\b(yes|y|oui|confirm|confirmer|ok|okay|valider)\b/i.test(lowered)) return true;
    if (/\b(no|n|non|back|retour|cancel|annuler|abort)\b/i.test(lowered)) return false;

    if (/[\u0600-\u06FF]/u.test(lowered)) {
        if (/\u0646\u0639\u0645|\u062a\u0623\u0643\u064a\u062f|\u0645\u0648\u0627\u0641\u0642/u.test(lowered)) return true;
        if (/\u0644\u0627|\u0631\u062c\u0648\u0639|\u0627\u0644\u063a\u0627\u0621|\u0625\u0644\u063a\u0627\u0621/u.test(lowered)) return false;
    }

    return null;
}

// Detects language choice.
function detectLanguageChoice(text) {
    const normalized = normalizeDigits(text);
    const numericChoice = parseChoiceNumber(normalized, LANGUAGE_ORDER.length);
    if (numericChoice) {
        return LANGUAGE_ORDER[numericChoice - 1];
    }

    const lowered = String(normalized || '').trim().toLowerCase();
    const direct = normalizeLanguage(lowered);
    if (direct) return direct;

    if (/\b(arabe|arabic|arab)\b/i.test(lowered)) return 'ar';
    if (/\b(english|anglais)\b/i.test(lowered)) return 'en';
    if (/\b(francais|français|french)\b/i.test(lowered)) return 'fr';
    if (/[\u0600-\u06FF]/u.test(lowered)) {
        if (/\u0627\u0644\u0639\u0631\u0628\u064a|\u0639\u0631\u0628\u064a/u.test(lowered)) return 'ar';
    }

    return null;
}

// Handles to day key.
function toDayKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Handles from day key.
function fromDayKey(dayKey) {
    const match = String(dayKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month ||
        parsed.getDate() !== day
    ) {
        return null;
    }
    parsed.setHours(0, 0, 0, 0);
    return parsed;
}

// Formats day label.
function formatDayLabel(dayKey, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    const day = fromDayKey(dayKey);
    if (!day) return String(dayKey || '');
    const locale = LANGUAGE_LOCALES[resolveLanguage(language)] || LANGUAGE_LOCALES[DEFAULT_LANGUAGE];
    return new Intl.DateTimeFormat(locale, {
        timeZone: timezone,
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(day);
}

// Formats time.
function formatTime(isoDate, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    const date = new Date(isoDate);
    const locale = LANGUAGE_LOCALES[resolveLanguage(language)] || LANGUAGE_LOCALES[DEFAULT_LANGUAGE];
    return new Intl.DateTimeFormat(locale, {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

// Formats slot.
function formatSlot(isoDate, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    const date = new Date(isoDate);
    const locale = LANGUAGE_LOCALES[resolveLanguage(language)] || LANGUAGE_LOCALES[DEFAULT_LANGUAGE];
    return new Intl.DateTimeFormat(locale, {
        timeZone: timezone,
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

// Builds days message.
function buildDaysMessage(days, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    const lines = days.map((day, idx) => `${idx + 1}. ${formatDayLabel(day.day, timezone, language)}`);
    return joinMessageBlocks(
        pack.dayStep,
        pack.dayWindow(BOOKING_WINDOW_DAYS),
        lines.join('\n'),
        pack.daySendNumber
    );
}

// Builds times message.
function buildTimesMessage(slots, timezone = 'Africa/Tunis', dayKey = null, language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    const lines = slots.map((slot, idx) => {
        const start = formatTime(slot.start, timezone, language);
        const end = formatTime(slot.end, timezone, language);
        return `${idx + 1}. ${start} -> ${end}`;
    });

    const intro = dayKey
        ? pack.selectedDay(formatDayLabel(dayKey, timezone, language))
        : pack.chooseTime;

    return joinMessageBlocks(
        intro,
        pack.timeStep,
        pack.timeCount(slots.length),
        lines.join('\n'),
        pack.timeSendNumber
    );
}

// Handles chunk into rows.
function chunkIntoRows(values, size = 1) {
    const chunkSize = Math.max(1, Number(size) || 1);
    const rows = [];
    for (let index = 0; index < values.length; index += chunkSize) {
        rows.push(values.slice(index, index + chunkSize));
    }
    return rows;
}

// Builds reply keyboard payload.
function buildReplyKeyboardPayload(labels, options = {}) {
    const safeLabels = Array.isArray(labels)
        ? labels.map((value) => String(value || '').trim()).filter(Boolean)
        : [];
    if (!safeLabels.length) {
        return {
            replyMarkupType: 'replyKeyboardRemove',
            replyKeyboard: null,
            replyKeyboardOptions: null,
            replyKeyboardRemove: { remove_keyboard: true },
            replyMarkup: { remove_keyboard: true },
        };
    }

    const columns = Math.max(1, Number(options.columns) || 1);
    const oneTimeKeyboard = options.oneTimeKeyboard === undefined ? true : Boolean(options.oneTimeKeyboard);
    const resizeKeyboard = options.resizeKeyboard === undefined ? true : Boolean(options.resizeKeyboard);

    const keyboardRows = chunkIntoRows(
        safeLabels.map((label) => ({ text: label })),
        columns
    );

    return {
        replyMarkupType: 'replyKeyboard',
        replyKeyboard: {
            rows: keyboardRows.map((buttons) => ({
                row: {
                    buttons: buttons.map((button) => ({ text: button.text })),
                },
            })),
        },
        replyKeyboardOptions: {
            resize_keyboard: resizeKeyboard,
            one_time_keyboard: oneTimeKeyboard,
        },
        replyKeyboardRemove: null,
        replyMarkup: {
            keyboard: keyboardRows,
            resize_keyboard: resizeKeyboard,
            one_time_keyboard: oneTimeKeyboard,
        },
    };
}

// Builds reply keyboard remove payload.
function buildReplyKeyboardRemovePayload() {
    return {
        replyMarkupType: 'replyKeyboardRemove',
        replyKeyboard: null,
        replyKeyboardOptions: null,
        replyKeyboardRemove: { remove_keyboard: true },
        replyMarkup: { remove_keyboard: true },
    };
}

// Builds language choice keyboard payload.
function buildLanguageChoiceKeyboardPayload() {
    return buildReplyKeyboardPayload(
        ['1. \u0627\u0644\u0639\u0631\u0628\u064a\u0629', '2. English', '3. Francais'],
        { columns: 1, oneTimeKeyboard: true, resizeKeyboard: true }
    );
}

// Builds day choice keyboard payload.
function buildDayChoiceKeyboardPayload(days, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    if (!Array.isArray(days) || !days.length) return buildReplyKeyboardRemovePayload();
    const labels = days.map((day, idx) => `${idx + 1}. ${formatDayLabel(day.day, timezone, language)}`);
    return buildReplyKeyboardPayload(labels, { columns: 1, oneTimeKeyboard: false, resizeKeyboard: true });
}

// Builds slot choice keyboard payload.
function buildSlotChoiceKeyboardPayload(slots, timezone = 'Africa/Tunis', language = DEFAULT_LANGUAGE) {
    if (!Array.isArray(slots) || !slots.length) return buildReplyKeyboardRemovePayload();
    const labels = slots.map((slot, idx) => {
        const start = formatTime(slot.start, timezone, language);
        const end = formatTime(slot.end, timezone, language);
        return `${idx + 1}. ${start} -> ${end}`;
    });
    return buildReplyKeyboardPayload(labels, { columns: 2, oneTimeKeyboard: false, resizeKeyboard: true });
}

// Builds confirmation keyboard payload.
function buildConfirmationKeyboardPayload(language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    return buildReplyKeyboardPayload(
        [pack.confirmYesOption || '1. Confirm', pack.confirmNoOption || '2. Go back'],
        { columns: 1, oneTimeKeyboard: false, resizeKeyboard: true }
    );
}

// Builds reply markup for stage.
function buildReplyMarkupForStage(stage, context = {}, language = DEFAULT_LANGUAGE) {
    const safeContext = asObject(context);
    const timezone = safeContext.timezone || 'Africa/Tunis';
    const resolvedLanguage = resolveLanguage(language, DEFAULT_LANGUAGE);

    if (stage === 'awaiting_language_choice') {
        return buildLanguageChoiceKeyboardPayload();
    }
    if (stage === 'awaiting_day_choice') {
        return buildDayChoiceKeyboardPayload(safeContext.proposed_days, timezone, resolvedLanguage);
    }
    if (stage === 'awaiting_slot_choice') {
        return buildSlotChoiceKeyboardPayload(safeContext.proposed_slots, timezone, resolvedLanguage);
    }
    if (stage === 'awaiting_reschedule_day_choice') {
        return buildDayChoiceKeyboardPayload(safeContext.reschedule_days, timezone, resolvedLanguage);
    }
    if (stage === 'awaiting_reschedule_choice') {
        return buildSlotChoiceKeyboardPayload(safeContext.reschedule_slots, timezone, resolvedLanguage);
    }
    if (stage === 'awaiting_cancel_confirmation') {
        return buildConfirmationKeyboardPayload(resolvedLanguage);
    }
    if (stage === 'awaiting_reschedule_confirmation') {
        return buildConfirmationKeyboardPayload(resolvedLanguage);
    }

    return buildReplyKeyboardRemovePayload();
}

// Builds command menu text.
function buildCommandMenuText(language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    return [
        pack.commandsTitle,
        pack.commandStart,
        pack.commandHelp,
        pack.commandSettings,
        pack.commandCancel,
        pack.commandReschedule,
        pack.commandLegacyHelp,
    ].join('\n');
}

// Handles with command menu.
function withCommandMenu(baseMessage, language = DEFAULT_LANGUAGE) {
    const message = String(baseMessage || '').trim();
    return joinMessageBlocks(message, buildCommandMenuText(language));
}

// Builds telegram global commands.
function buildTelegramGlobalCommands(language = DEFAULT_LANGUAGE) {
    const pack = getLanguagePack(language);
    return [
        { command: 'start', description: pack.tgDescStart },
        { command: 'help', description: pack.tgDescHelp },
        { command: 'settings', description: pack.tgDescSettings },
        { command: 'annuler', description: pack.tgDescCancel },
        { command: 'reprogrammer', description: pack.tgDescReschedule },
        { command: 'aide', description: pack.tgDescAide },
    ];
}

// Builds schedule notification payload.
function buildScheduleNotificationPayload(action, appointment, client, property, agent) {
    const start = appointment.start_time.toISOString();
    const end = appointment.end_time.toISOString();
    const clientName = `${client.first_name} ${client.last_name}`.trim();
    const clientEmail = client?.email || null;
    const propertyName = property?.title || 'Bien immobilier';

    if (action === 'create') {
        return {
            agentEmail: agent?.email || null,
            subject: 'Darna Immo | Nouveau rendez-vous programme',
            text: [
                `Darna Immo: un nouveau rendez-vous a ete programme.`,
                `Client: ${clientName}`,
                `Telephone: ${client.phone || 'N/A'}`,
                `Email: ${client.email || 'N/A'}`,
                `Bien: ${propertyName}`,
                `Adresse: ${property?.address || 'N/A'}`,
                `Debut: ${start}`,
                `Fin: ${end}`,
                `Appointment ID: ${appointment.id}`,
            ].join('\n'),
            clientEmail,
            clientSubject: 'Darna Immo | Confirmation de rendez-vous',
            clientText: [
                `Bonjour ${clientName},`,
                `Votre rendez-vous Darna est confirme.`,
                `Bien: ${propertyName}`,
                `Adresse: ${property?.address || 'N/A'}`,
                `Debut: ${start}`,
                `Fin: ${end}`,
                `Appointment ID: ${appointment.id}`,
            ].join('\n'),
        };
    }

    if (action === 'cancel') {
        return {
            agentEmail: agent?.email || null,
            subject: 'Darna Immo | Annulation de rendez-vous',
            text: [
                `Darna Immo: un rendez-vous a ete annule.`,
                `Client: ${clientName}`,
                `Bien: ${propertyName}`,
                `Debut initial: ${start}`,
                `Fin initiale: ${end}`,
                `Appointment ID: ${appointment.id}`,
            ].join('\n'),
            clientEmail,
            clientSubject: 'Darna Immo | Annulation de rendez-vous confirmee',
            clientText: [
                `Bonjour ${clientName},`,
                `Votre rendez-vous a bien ete annule.`,
                `Bien: ${propertyName}`,
                `Debut initial: ${start}`,
                `Fin initiale: ${end}`,
                `Appointment ID: ${appointment.id}`,
            ].join('\n'),
        };
    }

    return {
        agentEmail: agent?.email || null,
        subject: 'Darna Immo | Reprogrammation de rendez-vous',
        text: [
            `Darna Immo: un rendez-vous a ete reprogramme.`,
            `Client: ${clientName}`,
            `Bien: ${propertyName}`,
            `Nouveau debut: ${start}`,
            `Nouvelle fin: ${end}`,
            `Appointment ID: ${appointment.id}`,
        ].join('\n'),
        clientEmail,
        clientSubject: 'Darna Immo | Reprogrammation de rendez-vous confirmee',
        clientText: [
            `Bonjour ${clientName},`,
            `Votre rendez-vous a ete reprogramme.`,
            `Bien: ${propertyName}`,
            `Nouveau debut: ${start}`,
            `Nouvelle fin: ${end}`,
            `Appointment ID: ${appointment.id}`,
        ].join('\n'),
    };
}

// Resolves calendar id.
function resolveCalendarId({ googleCalendarId, email, fallback } = {}) {
    const preferredCalendarId = String(googleCalendarId || '').trim();
    const fallbackCalendarId = String(fallback || '').trim();
    const emailCalendarId = normalizeEmail(email);

    return (
        preferredCalendarId ||
        fallbackCalendarId ||
        emailCalendarId ||
        process.env.N8N_GOOGLE_CALENDAR_ID ||
        process.env.GOOGLE_CALENDAR_ID ||
        'primary'
    );
}

class IntegrationService {
    constructor() {
        this.auditAdminIdPromise = null;
        this.telegramCommandsSyncPromise = null;
        this.telegramCommandsSyncedAt = 0;
        this.telegramCommandsSyncVersion = null;
    }

    async resolveAuditAdminId() {
        if (!this.auditAdminIdPromise) {
            this.auditAdminIdPromise = (async () => {
                const configured = String(process.env.INTEGRATION_AUDIT_ADMIN_ID || '').trim();
                if (configured) {
                    const configuredAdmin = await prisma.admin.findUnique({
                        where: { id: configured },
                        select: { id: true },
                    });
                    if (configuredAdmin) return configuredAdmin.id;
                    console.warn('[integration-audit] INTEGRATION_AUDIT_ADMIN_ID not found, fallback to first admin.');
                }

                const fallback = await prisma.admin.findFirst({
                    orderBy: { created_at: 'asc' },
                    select: { id: true },
                });

                if (!fallback) {
                    console.warn('[integration-audit] No admin found. Audit log entries are skipped.');
                    return null;
                }

                return fallback.id;
            })();
        }

        return this.auditAdminIdPromise;
    }

    async createAuditLog({ action, targetResource, targetId = null, changes = {} }) {
        try {
            const adminId = await this.resolveAuditAdminId();
            if (!adminId) return;

            await prisma.auditLog.create({
                data: {
                    action,
                    target_resource: targetResource,
                    target_id: targetId,
                    changes: asObject(changes),
                    admin_id: adminId,
                },
            });
        } catch (error) {
            console.warn(`[integration-audit] Failed to persist "${action}"`, error.message);
        }
    }

    async telegramBotApiRequest(token, method, payload = {}) {
        const url = `${TELEGRAM_BOT_API_BASE_URL}/bot${token}/${method}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok) {
            const reason = body?.description || `HTTP ${response.status}`;
            throw new Error(`Telegram API ${method} failed: ${reason}`);
        }
        return body.result;
    }

    async syncTelegramCommandsAndMenu(token) {
        const locales = ['fr', 'en', 'ar'];
        for (const locale of locales) {
            await this.telegramBotApiRequest(token, 'setMyCommands', {
                scope: { type: 'default' },
                language_code: locale,
                commands: buildTelegramGlobalCommands(locale),
            });
        }

        await this.telegramBotApiRequest(token, 'setMyCommands', {
            scope: { type: 'default' },
            commands: buildTelegramGlobalCommands(DEFAULT_LANGUAGE),
        });

        await this.telegramBotApiRequest(token, 'setChatMenuButton', {
            menu_button: { type: 'commands' },
        });
    }

    async ensureTelegramCommandsConfigured() {
        const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
        if (!token) return false;

        const now = Date.now();
        const isFresh =
            this.telegramCommandsSyncVersion === TELEGRAM_COMMANDS_VERSION
            && now - this.telegramCommandsSyncedAt < TELEGRAM_COMMANDS_SYNC_TTL_MS;
        if (isFresh) return true;

        if (this.telegramCommandsSyncPromise) {
            return this.telegramCommandsSyncPromise;
        }

        this.telegramCommandsSyncPromise = (async () => {
            try {
                await this.syncTelegramCommandsAndMenu(token);
                this.telegramCommandsSyncedAt = Date.now();
                this.telegramCommandsSyncVersion = TELEGRAM_COMMANDS_VERSION;
                return true;
            } catch (error) {
                console.warn('[telegram-commands] Unable to sync commands/menu:', error.message);
                return false;
            } finally {
                this.telegramCommandsSyncPromise = null;
            }
        })();

        return this.telegramCommandsSyncPromise;
    }

    async processTelegramMessage(input) {
        const startedAtMs = Date.now();
        const rawText = String(input?.text || '').trim();
        const telegramUserId = String(input?.telegram_user_id || '').trim();
        const telegramChatId = String(input?.telegram_chat_id || '').trim();
        const telegramLanguage = resolveTelegramAppLanguage(
            input?.telegram_language_code || input?.language_code || null
        );

        if (!rawText || !telegramUserId || !telegramChatId) {
            throw ApiError.badRequest('Missing required fields: text, telegram_user_id, telegram_chat_id');
        }

        const client = await this.ensureClient({
            telegramUserId,
            firstName: input.telegram_first_name,
            lastName: input.telegram_last_name,
        });

        const conversation = await this.ensureConversation(client.id);
        await this.createMessage(conversation.id, 'CLIENT', rawText);

        const state = asObject(conversation.workflow_state);
        const storedContext = asObject(conversation.context);
        const context = telegramLanguage
            ? { ...storedContext, language: telegramLanguage }
            : storedContext;
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);

        this.ensureTelegramCommandsConfigured().catch(() => {});

        let result;
        if (this.tryParseStart(rawText)) {
            result = await this.handleStart(rawText, context, client);
        } else if (this.isStartIntent(rawText)) {
            result = this.buildIdleHelpMessage(language);
        } else if (this.isSettingsIntent(rawText)) {
            result = this.handleSettingsCommand(context, language);
        } else if (this.isCancelIntent(rawText)) {
            result = await this.handleCancellation(client, context);
        } else if (this.isRescheduleIntent(rawText)) {
            result = await this.handleRescheduleStart(client, context);
        } else if (this.isHelpIntent(rawText)) {
            result = this.buildIdleHelpMessage(language);
        } else if (state.stage === 'awaiting_language_choice') {
            result = await this.handleLanguageChoice(rawText, client, context);
        } else if (state.stage === 'awaiting_contact_info') {
            result = await this.handleContactInfo(rawText, client, context);
        } else if (state.stage === 'awaiting_day_choice') {
            result = await this.handleDayChoice(rawText, client, context);
        } else if (state.stage === 'awaiting_slot_choice') {
            result = await this.handleSlotChoice(rawText, client, context);
        } else if (state.stage === 'awaiting_reschedule_day_choice') {
            result = await this.handleRescheduleDayChoice(rawText, client, context);
        } else if (state.stage === 'awaiting_reschedule_choice') {
            result = await this.handleRescheduleChoice(rawText, client, context);
        } else if (state.stage === 'awaiting_cancel_confirmation') {
            result = await this.handleCancelConfirmation(rawText, client, context);
        } else if (state.stage === 'awaiting_reschedule_confirmation') {
            result = await this.handleRescheduleConfirmation(rawText, client, context);
        } else {
            result = this.buildIdleHelpMessage(language);
        }

        const resultContext = asObject(result.nextContext);
        const responseLanguage = resolveLanguage(resultContext.language || context.language || language, DEFAULT_LANGUAGE);
        const replyText = formatTelegramReplyText(result.replyText, responseLanguage);

        const previousStage = normalizeStageName(state.stage, 'idle');
        const nextStageForPersistence = normalizeStageName(result.nextStage, 'idle');
        const processingLatencyMs = Date.now() - startedAtMs;
        const metricsNow = new Date();
        const funnelMetrics = computeUxFunnelMetrics({
            currentStage: previousStage,
            nextStage: nextStageForPersistence,
            previousContext: context,
            nextContext: resultContext,
            calendarAction: result.calendarAction || 'NONE',
            appointmentId: result.appointmentId || null,
            now: metricsNow,
        });
        const persistedNextContext = funnelMetrics.nextContext;
        const funnelSnapshot = asObject(persistedNextContext.ux_funnel);

        await prisma.conversation.update({
            where: { id: conversation.id },
            data: {
                workflow_state: { stage: nextStageForPersistence },
                context: persistedNextContext,
                last_interaction_at: new Date(),
            },
        });

        await this.createMessage(conversation.id, 'BOT', replyText);

        await this.createAuditLog({
            action: 'TELEGRAM_MESSAGE_PROCESSED',
            targetResource: 'conversation',
            targetId: conversation.id,
            changes: {
                source: 'n8n',
                telegram_user_id: telegramUserId,
                telegram_chat_id: telegramChatId,
                input_text: truncateText(rawText),
                previous_stage: previousStage,
                next_stage: nextStageForPersistence,
                calendar_action: result.calendarAction || 'NONE',
                appointment_id: result.appointmentId || null,
                processing_latency_ms: processingLatencyMs,
                funnel_active: funnelSnapshot.active === true,
                funnel_last_outcome: funnelSnapshot.last_outcome || null,
            },
        });

        for (const metricEvent of funnelMetrics.metricEvents) {
            await this.createAuditLog({
                action: metricEvent.action,
                targetResource: 'conversation',
                targetId: conversation.id,
                changes: {
                    source: 'n8n',
                    telegram_user_id: telegramUserId,
                    telegram_chat_id: telegramChatId,
                    ...asObject(metricEvent.changes),
                },
            });
        }

        const nextStage = nextStageForPersistence;
        const nextContext = asObject(persistedNextContext);
        const resultLanguage = resolveLanguage(nextContext.language || language, DEFAULT_LANGUAGE);
        const replyMarkupPayload = buildReplyMarkupForStage(nextStage, nextContext, resultLanguage);

        return {
            ok: true,
            telegramChatId,
            replyText,
            replyMarkupType: replyMarkupPayload.replyMarkupType,
            replyKeyboard: replyMarkupPayload.replyKeyboard,
            replyKeyboardOptions: replyMarkupPayload.replyKeyboardOptions,
            replyKeyboardRemove: replyMarkupPayload.replyKeyboardRemove,
            replyMarkup: replyMarkupPayload.replyMarkup,
            calendarAction: result.calendarAction || 'NONE',
            appointmentId: result.appointmentId || null,
            calendar: result.calendar || null,
            notification: result.notification || null,
        };
    }

    async attachGoogleEventId(appointmentId, googleEventId) {
        if (!appointmentId || !googleEventId) {
            throw ApiError.badRequest('Missing required fields: appointmentId and google_event_id');
        }

        const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
        if (!appointment) throw ApiError.notFound('Appointment not found');

        const updated = await prisma.appointment.update({
            where: { id: appointmentId },
            data: { google_event_id: googleEventId },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true } },
                client: { select: { id: true, first_name: true, last_name: true, phone: true, email: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        await this.createAuditLog({
            action: 'APPOINTMENT_GOOGLE_EVENT_ATTACHED',
            targetResource: 'appointment',
            targetId: updated.id,
            changes: {
                source: 'n8n',
                google_event_id: googleEventId,
            },
        });

        return updated;
    }

    async ensureClient({ telegramUserId, firstName, lastName }) {
        const existing = await prisma.client.findUnique({ where: { telegram_id: telegramUserId } });
        if (existing) return existing;

        const fallbackName = `${firstName || ''} ${lastName || ''}`.trim();
        const { first_name, last_name } = splitName(fallbackName || 'Client Telegram');

        return prisma.client.create({
            data: {
                telegram_id: telegramUserId,
                first_name,
                last_name,
                phone: null,
                email: null,
            },
        });
    }

    async ensureConversation(clientId) {
        const existing = await prisma.conversation.findFirst({
            where: { client_id: clientId },
            orderBy: { last_interaction_at: 'desc' },
        });
        if (existing) return existing;

        return prisma.conversation.create({
            data: {
                client_id: clientId,
                workflow_state: { stage: 'idle' },
                context: {},
                last_interaction_at: new Date(),
            },
        });
    }

    async createMessage(conversationId, senderType, content) {
        return prisma.message.create({
            data: {
                conversation_id: conversationId,
                sender_type: senderType,
                content,
            },
        });
    }

    tryParseStart(text) {
        const startMatch = String(text).match(/^\/start(?:@\w+)?\s+visit_([0-9a-f-]{36})/i);
        return startMatch ? startMatch[1] : null;
    }

    isStartIntent(text) {
        return /^\/start(?:@\w+)?$/i.test(String(text || '').trim());
    }

    isCancelIntent(text) {
        return /\b(annul|annule|annuler|cancel|supprime|supprimer)\b/i.test(String(text))
            || /(\u0627\u0644\u063a\u0627\u0621|\u0625\u0644\u063a\u0627\u0621)/u.test(String(text));
    }

    isRescheduleIntent(text) {
        return /(reprogramm|reprogram|replan|changer|decal|resched)/i.test(String(text))
            || /(\u062a\u063a\u064a\u064a\u0631|\u062a\u0628\u062f\u064a\u0644|\u0627\u0639\u0627\u062f\u0629\s*\u062c\u062f\u0648\u0644\u0629|\u0625\u0639\u0627\u062f\u0629\s*\u062c\u062f\u0648\u0644\u0629)/u.test(String(text));
    }

    isHelpIntent(text) {
        return /^\/?(aide|help|\u0645\u0633\u0627\u0639\u062f\u0629)(?:@\w+)?$/iu.test(String(text || '').trim());
    }

    isSettingsIntent(text) {
        return /^\/settings(?:@\w+)?$/i.test(String(text || '').trim());
    }

    buildIdleHelpMessage(language = DEFAULT_LANGUAGE) {
        const pack = getLanguagePack(language);
        return {
            nextStage: 'idle',
            nextContext: { language: resolveLanguage(language) },
            replyText: withCommandMenu(
                joinMessageBlocks(pack.idleLine1, pack.idleLine2, pack.idleLine3),
                language
            ),
        };
    }

    handleSettingsCommand(context = {}, fallbackLanguage = DEFAULT_LANGUAGE) {
        const language = resolveLanguage(context.language || fallbackLanguage, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        return {
            nextStage: 'awaiting_language_choice',
            nextContext: {
                ...asObject(context),
                language,
                settings_mode: 'language',
            },
            replyText: joinMessageBlocks(pack.settingsIntro, buildLanguageSelectionPrompt(false)),
        };
    }

    async handleStart(text, context, client = null) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const propertyId = this.tryParseStart(text);
        if (!propertyId) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.startUnrecognized,
            };
        }

        const property = await prisma.property.findUnique({
            where: { id: propertyId },
            include: {
                agent: {
                    select: {
                        id: true,
                        email: true,
                        first_name: true,
                        last_name: true,
                        google_calendar_id: true,
                        timezone: true,
                        working_days: true,
                        working_hours_start: true,
                        working_hours_end: true,
                    },
                },
            },
        });

        if (!property || !property.agent) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.propertyNotFound,
            };
        }

        const nextContext = {
            ...context,
            language,
            property_id: property.id,
            property_title: property.title,
            property_address: property.address || null,
            agent_id: property.agent.id,
            agent_email: property.agent.email || null,
            agent_name: `${property.agent.first_name} ${property.agent.last_name}`.trim(),
            agent_calendar_id: resolveCalendarId({
                googleCalendarId: property.agent.google_calendar_id,
                email: property.agent.email,
                fallback: context.agent_calendar_id,
            }),
            timezone: property.agent.timezone || 'Africa/Tunis',
            proposed_days: [],
            proposed_slots: [],
        };

        if (client && normalizeLanguage(context.language)) {
            const missing = listMissingContactFields(client, language);
            if (missing.length) {
                return {
                    nextStage: 'awaiting_contact_info',
                    nextContext,
                    replyText: withCommandMenu(
                        buildContactInfoRequestMessage(missing, [], language),
                        language
                    ),
                };
            }

            const days = await this.computeAvailableDays(nextContext.agent_id, nextContext.timezone);
            if (!days.length) {
                return {
                    nextStage: 'idle',
                    nextContext,
                    replyText: pack.noSlots(BOOKING_WINDOW_DAYS),
                };
            }

            return {
                nextStage: 'awaiting_day_choice',
                nextContext: { ...nextContext, proposed_days: days },
                replyText: buildDaysMessage(days, nextContext.timezone, language),
            };
        }

        return {
            nextStage: 'awaiting_language_choice',
            nextContext,
            replyText: buildLanguageSelectionPrompt(true),
        };
    }

    async handleLanguageChoice(text, client, context) {
        const selectedLanguage = detectLanguageChoice(text);
        if (!selectedLanguage) {
            const fallbackLanguage = resolveLanguage(context.language, DEFAULT_LANGUAGE);
            const pack = getLanguagePack(fallbackLanguage);
            const received = normalizeRecoveryInput(text, 60) || '?';
            return {
                nextStage: 'awaiting_language_choice',
                nextContext: context,
                replyText: joinMessageBlocks(
                    typeof pack.languageChoiceFailed === 'function'
                        ? pack.languageChoiceFailed(received)
                        : '',
                    pack.quickButtonsHint || '',
                    buildLanguageSelectionPrompt(false)
                ),
            };
        }

        const nextContext = {
            ...context,
            language: selectedLanguage,
        };

        const pack = getLanguagePack(selectedLanguage);
        if (context.settings_mode === 'language') {
            const cleanContext = {
                ...nextContext,
                settings_mode: null,
            };
            return {
                nextStage: 'idle',
                nextContext: cleanContext,
                replyText: withCommandMenu(pack.settingsSaved, selectedLanguage),
            };
        }

        if (!nextContext.agent_id || !nextContext.property_id) {
            return {
                nextStage: 'idle',
                nextContext: { language: selectedLanguage },
                replyText: pack.sessionExpired,
            };
        }

        const missing = listMissingContactFields(client, selectedLanguage);
        if (missing.length) {
            return {
                nextStage: 'awaiting_contact_info',
                nextContext,
                replyText: withCommandMenu(
                    buildContactInfoRequestMessage(missing, [], selectedLanguage),
                    selectedLanguage
                ),
            };
        }

        const days = await this.computeAvailableDays(nextContext.agent_id, nextContext.timezone);
        if (!days.length) {
            return {
                nextStage: 'idle',
                nextContext,
                replyText: pack.noSlots(BOOKING_WINDOW_DAYS),
            };
        }

        return {
            nextStage: 'awaiting_day_choice',
            nextContext: { ...nextContext, proposed_days: days },
            replyText: buildDaysMessage(days, nextContext.timezone, selectedLanguage),
        };
    }

    async handleContactInfo(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const extractedName = extractName(text);
        const extractedPhone = extractPhone(text);
        const extractedEmail = extractEmail(text);

        const updatePayload = {};
        if (extractedName) {
            const split = splitName(extractedName, client.first_name, client.last_name);
            updatePayload.first_name = split.first_name;
            updatePayload.last_name = split.last_name;
        }
        if (extractedPhone) updatePayload.phone = extractedPhone;
        if (extractedEmail) updatePayload.email = extractedEmail;

        let updatedClient = client;
        if (Object.keys(updatePayload).length > 0) {
            updatedClient = await prisma.client.update({
                where: { id: client.id },
                data: updatePayload,
            });

            await this.createAuditLog({
                action: 'CLIENT_CONTACT_UPDATED_FROM_TELEGRAM',
                targetResource: 'client',
                targetId: updatedClient.id,
                changes: {
                    source: 'n8n',
                    updated_fields: Object.keys(updatePayload),
                },
            });
        }

        const missing = listMissingContactFields(updatedClient, language);
        if (missing.length) {
            const invalid = [];
            if (/@/.test(String(text || '')) && !extractedEmail) {
                invalid.push(getContactFieldLabel('email', language));
            }
            if (/\d/.test(normalizeDigits(text)) && !extractedPhone) {
                invalid.push(getContactFieldLabel('phone', language));
            }
            const hasLetters = /[\p{L}]/u.test(String(text || ''));
            if (hasLetters && !extractedName && !hasValidClientName(updatedClient)) {
                invalid.push(getContactFieldLabel('name', language));
            }

            return {
                nextStage: 'awaiting_contact_info',
                nextContext: context,
                replyText: withCommandMenu(
                    buildContactInfoRequestMessage(missing, invalid, language, { inputText: text }),
                    language
                ),
            };
        }

        if (!context.agent_id || !context.property_id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.sessionExpired,
            };
        }

        const timezone = context.timezone || 'Africa/Tunis';
        const days = await this.computeAvailableDays(context.agent_id, timezone);
        if (!days.length) {
            return {
                nextStage: 'idle',
                nextContext: context,
                replyText: pack.noSlots(BOOKING_WINDOW_DAYS),
            };
        }

        return {
            nextStage: 'awaiting_day_choice',
            nextContext: { ...context, proposed_days: days },
            replyText: buildDaysMessage(days, timezone, language),
        };
    }

    async handleDayChoice(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const days = Array.isArray(context.proposed_days) ? context.proposed_days : [];
        if (!days.length || !context.agent_id || !context.property_id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.sessionExpired,
            };
        }

        const choice = parseChoiceNumber(text, days.length);
        if (!choice) {
            return {
                nextStage: 'awaiting_day_choice',
                nextContext: context,
                replyText: buildInvalidChoiceRecoveryMessage(
                    text,
                    days.length,
                    language,
                    buildDaysMessage(days, context.timezone || 'Africa/Tunis', language)
                ),
            };
        }

        const selectedDay = days[choice - 1]?.day;
        const timezone = context.timezone || 'Africa/Tunis';
        const slots = await this.computeAvailableSlotsForDay(
            context.agent_id,
            selectedDay,
            timezone,
            null,
            MAX_SLOTS_PER_DAY
        );

        if (!slots.length) {
            const refreshedDays = await this.computeAvailableDays(context.agent_id, timezone);
            if (!refreshedDays.length) {
                return {
                    nextStage: 'idle',
                    nextContext: context,
                    replyText: pack.noSlots(BOOKING_WINDOW_DAYS),
                };
            }
            return {
                nextStage: 'awaiting_day_choice',
                nextContext: { ...context, proposed_days: refreshedDays },
                replyText: joinMessageBlocks(
                    pack.dayUnavailable,
                    buildDaysMessage(refreshedDays, timezone, language)
                ),
            };
        }

        return {
            nextStage: 'awaiting_slot_choice',
            nextContext: {
                ...context,
                selected_day: selectedDay,
                proposed_slots: slots,
            },
            replyText: buildTimesMessage(slots, timezone, selectedDay, language),
        };
    }

    async handleSlotChoice(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const slots = Array.isArray(context.proposed_slots) ? context.proposed_slots : [];
        if (!slots.length || !context.agent_id || !context.property_id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.sessionExpired,
            };
        }

        const choice = parseChoiceNumber(text, slots.length);
        if (!choice) {
            return {
                nextStage: 'awaiting_slot_choice',
                nextContext: context,
                replyText: buildInvalidChoiceRecoveryMessage(
                    text,
                    slots.length,
                    language,
                    buildTimesMessage(
                        slots,
                        context.timezone || 'Africa/Tunis',
                        String(context.selected_day || '').trim() || null,
                        language
                    )
                ),
            };
        }

        const selected = slots[choice - 1];
        const start = new Date(selected.start);
        const end = new Date(selected.end);

        const conflict = await this.findConflict(context.agent_id, start, end);
        if (conflict) {
            const timezone = context.timezone || 'Africa/Tunis';
            const selectedDay = String(context.selected_day || '').trim();
            const newSlots = selectedDay
                ? await this.computeAvailableSlotsForDay(context.agent_id, selectedDay, timezone, null, MAX_SLOTS_PER_DAY)
                : await this.computeAvailableSlots(context.agent_id, timezone);

            if (!newSlots.length) {
                const refreshedDays = await this.computeAvailableDays(context.agent_id, timezone);
                if (!refreshedDays.length) {
                    return {
                        nextStage: 'idle',
                        nextContext: context,
                        replyText: pack.noSlots(BOOKING_WINDOW_DAYS),
                    };
                }
                return {
                    nextStage: 'awaiting_day_choice',
                    nextContext: { ...context, proposed_days: refreshedDays, proposed_slots: [] },
                    replyText: joinMessageBlocks(
                        pack.slotUnavailableDay,
                        buildDaysMessage(refreshedDays, timezone, language)
                    ),
                };
            }

            return {
                nextStage: 'awaiting_slot_choice',
                nextContext: { ...context, proposed_slots: newSlots },
                replyText: joinMessageBlocks(
                    pack.slotUnavailableTime,
                    buildTimesMessage(newSlots, timezone, selectedDay || null, language)
                ),
            };
        }

        const appointment = await prisma.appointment.create({
            data: {
                start_time: start,
                end_time: end,
                status: 'SCHEDULED',
                notes: 'Created via Telegram automation',
                agent_id: context.agent_id,
                client_id: client.id,
                property_id: context.property_id,
            },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        await this.createAuditLog({
            action: 'APPOINTMENT_CREATED_FROM_TELEGRAM',
            targetResource: 'appointment',
            targetId: appointment.id,
            changes: {
                source: 'n8n',
                client_id: client.id,
                property_id: appointment.property_id,
                agent_id: appointment.agent_id,
                start_time: appointment.start_time.toISOString(),
                end_time: appointment.end_time.toISOString(),
            },
        });

        const notification = buildScheduleNotificationPayload(
            'create',
            appointment,
            client,
            appointment.property,
            appointment.agent
        );

        const timezone = context.timezone || 'Africa/Tunis';
        const replyText = pack.bookingConfirmed(
            formatSlot(start.toISOString(), timezone, language)
        );

        return {
            nextStage: 'idle',
            nextContext: {
                ...context,
                last_appointment_id: appointment.id,
            },
            replyText,
            calendarAction: 'CREATE',
            appointmentId: appointment.id,
            calendar: {
                calendarId: resolveCalendarId({
                    googleCalendarId: appointment.agent.google_calendar_id,
                    email: appointment.agent.email,
                    fallback: context.agent_calendar_id,
                }),
                eventId: null,
                clientEmail: normalizeEmail(client.email),
                agentEmail: normalizeEmail(appointment.agent.email),
                start: appointment.start_time.toISOString(),
                end: appointment.end_time.toISOString(),
                summary: `Visite: ${appointment.property?.title || 'Bien immobilier'}`,
                description: [
                    `Client: ${client.first_name} ${client.last_name}`,
                    `Telephone: ${client.phone || 'N/A'}`,
                    `Email: ${client.email || 'N/A'}`,
                    `Property ID: ${appointment.property_id}`,
                    `Appointment ID: ${appointment.id}`,
                ].join('\n'),
            },
            notification,
        };
    }

    async handleCancellation(client, context = {}) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointment = await prisma.appointment.findFirst({
            where: {
                client_id: client.id,
                status: { in: ACTIVE_APPOINTMENT_STATUSES },
                start_time: { gte: new Date() },
            },
            orderBy: { start_time: 'asc' },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        if (!appointment) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.noActiveToCancel,
            };
        }

        const timezone = appointment.agent?.timezone || context.timezone || 'Africa/Tunis';
        const slotLabel = formatSlot(appointment.start_time.toISOString(), timezone, language);

        return {
            nextStage: 'awaiting_cancel_confirmation',
            nextContext: {
                ...context,
                language,
                cancel_appointment_id: appointment.id,
                cancel_timezone: timezone,
            },
            replyText: joinMessageBlocks(
                pack.cancelConfirmPrompt(slotLabel),
                pack.cancelConfirmQuestion,
                pack.confirmChoiceHint
            ),
        };
    }

    async handleCancelConfirmation(text, client, context = {}) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointmentId = String(context.cancel_appointment_id || '').trim();
        const fallbackTimezone = context.cancel_timezone || context.timezone || 'Africa/Tunis';

        if (!appointmentId) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.cancelSessionExpired,
            };
        }

        const appointment = await prisma.appointment.findFirst({
            where: {
                id: appointmentId,
                client_id: client.id,
                status: { in: ACTIVE_APPOINTMENT_STATUSES },
                start_time: { gte: new Date() },
            },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        if (!appointment) {
            return {
                nextStage: 'idle',
                nextContext: {
                    ...context,
                    language,
                    cancel_appointment_id: null,
                    cancel_timezone: null,
                },
                replyText: pack.noActiveToCancel,
            };
        }

        const timezone = appointment.agent?.timezone || fallbackTimezone;
        const slotLabel = formatSlot(appointment.start_time.toISOString(), timezone, language);
        const choice = parseConfirmationChoice(text);
        if (choice === null) {
            const received = normalizeRecoveryInput(text, 60) || '?';
            return {
                nextStage: 'awaiting_cancel_confirmation',
                nextContext: {
                    ...context,
                    language,
                    cancel_appointment_id: appointment.id,
                    cancel_timezone: timezone,
                },
                replyText: joinMessageBlocks(
                    typeof pack.confirmInvalid === 'function' ? pack.confirmInvalid(received) : '',
                    pack.cancelConfirmPrompt(slotLabel),
                    pack.cancelConfirmQuestion,
                    pack.confirmChoiceHint
                ),
            };
        }

        if (choice === false) {
            return {
                nextStage: 'idle',
                nextContext: {
                    ...context,
                    language,
                    cancel_appointment_id: null,
                    cancel_timezone: null,
                },
                replyText: pack.cancelAborted,
            };
        }

        const cancelled = await prisma.appointment.update({
            where: { id: appointment.id },
            data: { status: 'CANCELLED' },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        await this.createAuditLog({
            action: 'APPOINTMENT_CANCELLED_FROM_TELEGRAM',
            targetResource: 'appointment',
            targetId: cancelled.id,
            changes: {
                source: 'n8n',
                client_id: client.id,
                previous_status: appointment.status,
                new_status: cancelled.status,
                had_google_event: Boolean(cancelled.google_event_id),
            },
        });

        const notification = buildScheduleNotificationPayload(
            'cancel',
            cancelled,
            client,
            cancelled.property,
            cancelled.agent
        );

        return {
            nextStage: 'idle',
            nextContext: {
                ...context,
                language,
                cancel_appointment_id: null,
                cancel_timezone: null,
                last_cancelled_appointment_id: cancelled.id,
            },
            replyText: pack.cancellationDone,
            calendarAction: cancelled.google_event_id ? 'DELETE' : 'NONE',
            appointmentId: cancelled.id,
            calendar: cancelled.google_event_id
                ? {
                    calendarId: resolveCalendarId({
                        googleCalendarId: cancelled.agent.google_calendar_id,
                        email: cancelled.agent.email,
                    }),
                    eventId: cancelled.google_event_id,
                    start: cancelled.start_time.toISOString(),
                    end: cancelled.end_time.toISOString(),
                    summary: `Annulation visite: ${cancelled.property?.title || 'Bien immobilier'}`,
                    description: `Appointment ID: ${cancelled.id}`,
                }
                : null,
            notification,
        };
    }

    async handleRescheduleStart(client, context = {}) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointment = await prisma.appointment.findFirst({
            where: {
                client_id: client.id,
                status: { in: ACTIVE_APPOINTMENT_STATUSES },
                start_time: { gte: new Date() },
            },
            orderBy: { start_time: 'asc' },
            include: {
                agent: {
                    select: {
                        id: true,
                        email: true,
                        first_name: true,
                        last_name: true,
                        google_calendar_id: true,
                        timezone: true,
                    },
                },
            },
        });

        if (!appointment) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.noActiveToReschedule,
            };
        }

        const timezone = appointment.agent?.timezone || 'Africa/Tunis';
        const days = await this.computeAvailableDays(appointment.agent_id, timezone, appointment.id);
        if (!days.length) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.noRescheduleSlots(BOOKING_WINDOW_DAYS),
            };
        }

        return {
            nextStage: 'awaiting_reschedule_day_choice',
            nextContext: {
                ...context,
                language,
                reschedule_appointment_id: appointment.id,
                reschedule_days: days,
                reschedule_slots: [],
                reschedule_day: null,
                reschedule_selected_start: null,
                reschedule_selected_end: null,
                timezone,
            },
            replyText: joinMessageBlocks(pack.rescheduleStart, buildDaysMessage(days, timezone, language)),
        };
    }

    async handleRescheduleDayChoice(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointmentId = context.reschedule_appointment_id;
        const days = Array.isArray(context.reschedule_days) ? context.reschedule_days : [];
        const timezone = context.timezone || 'Africa/Tunis';

        if (!appointmentId || !days.length) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleSessionExpired,
            };
        }

        const appointment = await prisma.appointment.findUnique({
            where: { id: appointmentId },
            select: { id: true, client_id: true, agent_id: true },
        });

        if (!appointment || appointment.client_id !== client.id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleAppointmentMissing,
            };
        }

        const choice = parseChoiceNumber(text, days.length);
        if (!choice) {
            return {
                nextStage: 'awaiting_reschedule_day_choice',
                nextContext: context,
                replyText: buildInvalidChoiceRecoveryMessage(
                    text,
                    days.length,
                    language,
                    buildDaysMessage(days, timezone, language)
                ),
            };
        }

        const selectedDay = days[choice - 1]?.day;
        const slots = await this.computeAvailableSlotsForDay(
            appointment.agent_id,
            selectedDay,
            timezone,
            appointment.id,
            MAX_SLOTS_PER_DAY
        );

        if (!slots.length) {
            const refreshedDays = await this.computeAvailableDays(appointment.agent_id, timezone, appointment.id);
            if (!refreshedDays.length) {
                return {
                    nextStage: 'idle',
                    nextContext: { language },
                    replyText: pack.noRescheduleSlots(BOOKING_WINDOW_DAYS),
                };
            }
            return {
                nextStage: 'awaiting_reschedule_day_choice',
                nextContext: { ...context, reschedule_days: refreshedDays },
                replyText: joinMessageBlocks(
                    pack.dayUnavailable,
                    buildDaysMessage(refreshedDays, timezone, language)
                ),
            };
        }

        return {
            nextStage: 'awaiting_reschedule_choice',
            nextContext: {
                ...context,
                reschedule_day: selectedDay,
                reschedule_slots: slots,
                reschedule_selected_start: null,
                reschedule_selected_end: null,
            },
            replyText: buildTimesMessage(slots, timezone, selectedDay, language),
        };
    }

    async handleRescheduleChoice(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointmentId = context.reschedule_appointment_id;
        const slots = Array.isArray(context.reschedule_slots) ? context.reschedule_slots : [];
        const timezone = context.timezone || 'Africa/Tunis';

        if (!appointmentId || !slots.length) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleSessionExpired,
            };
        }

        const choice = parseChoiceNumber(text, slots.length);
        if (!choice) {
            return {
                nextStage: 'awaiting_reschedule_choice',
                nextContext: context,
                replyText: buildInvalidChoiceRecoveryMessage(
                    text,
                    slots.length,
                    language,
                    buildTimesMessage(
                        slots,
                        timezone,
                        String(context.reschedule_day || '').trim() || null,
                        language
                    )
                ),
            };
        }

        const selected = slots[choice - 1];
        const start = new Date(selected.start);
        const end = new Date(selected.end);

        const appointment = await prisma.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        if (!appointment || appointment.client_id !== client.id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleAppointmentMissing,
            };
        }

        const conflict = await this.findConflict(appointment.agent_id, start, end, appointment.id);
        if (conflict) {
            const selectedDay = String(context.reschedule_day || '').trim();
            const refreshed = selectedDay
                ? await this.computeAvailableSlotsForDay(appointment.agent_id, selectedDay, timezone, appointment.id, MAX_SLOTS_PER_DAY)
                : await this.computeAvailableSlots(appointment.agent_id, timezone, appointment.id);

            if (!refreshed.length) {
                const refreshedDays = await this.computeAvailableDays(appointment.agent_id, timezone, appointment.id);
                if (!refreshedDays.length) {
                    return {
                        nextStage: 'idle',
                        nextContext: { language },
                        replyText: pack.noRescheduleSlots(BOOKING_WINDOW_DAYS),
                    };
                }
                return {
                    nextStage: 'awaiting_reschedule_day_choice',
                    nextContext: {
                        ...context,
                        reschedule_days: refreshedDays,
                        reschedule_slots: [],
                    },
                    replyText: joinMessageBlocks(
                        pack.slotUnavailableDay,
                        buildDaysMessage(refreshedDays, timezone, language)
                    ),
                };
            }

            return {
                nextStage: 'awaiting_reschedule_choice',
                nextContext: { ...context, reschedule_slots: refreshed },
                replyText: joinMessageBlocks(
                    pack.slotUnavailableTime,
                    buildTimesMessage(refreshed, timezone, selectedDay || null, language)
                ),
            };
        }

        return {
            nextStage: 'awaiting_reschedule_confirmation',
            nextContext: {
                ...context,
                language,
                reschedule_selected_start: start.toISOString(),
                reschedule_selected_end: end.toISOString(),
            },
            replyText: joinMessageBlocks(
                pack.rescheduleConfirmPrompt(formatSlot(start.toISOString(), timezone, language)),
                pack.rescheduleConfirmQuestion,
                pack.confirmChoiceHint
            ),
        };
    }

    async handleRescheduleConfirmation(text, client, context) {
        const language = resolveLanguage(context.language, DEFAULT_LANGUAGE);
        const pack = getLanguagePack(language);
        const appointmentId = String(context.reschedule_appointment_id || '').trim();
        const timezone = context.timezone || 'Africa/Tunis';
        const selectedStartIso = String(context.reschedule_selected_start || '').trim();
        const selectedEndIso = String(context.reschedule_selected_end || '').trim();
        const selectedDay = String(context.reschedule_day || '').trim();
        const slots = Array.isArray(context.reschedule_slots) ? context.reschedule_slots : [];

        if (!appointmentId || !selectedStartIso || !selectedEndIso) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleSessionExpired,
            };
        }

        const selectedStart = new Date(selectedStartIso);
        const selectedEnd = new Date(selectedEndIso);
        if (Number.isNaN(selectedStart.getTime()) || Number.isNaN(selectedEnd.getTime())) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleSessionExpired,
            };
        }

        const choice = parseConfirmationChoice(text);
        if (choice === null) {
            const received = normalizeRecoveryInput(text, 60) || '?';
            return {
                nextStage: 'awaiting_reschedule_confirmation',
                nextContext: context,
                replyText: joinMessageBlocks(
                    typeof pack.confirmInvalid === 'function' ? pack.confirmInvalid(received) : '',
                    pack.rescheduleConfirmPrompt(formatSlot(selectedStart.toISOString(), timezone, language)),
                    pack.rescheduleConfirmQuestion,
                    pack.confirmChoiceHint
                ),
            };
        }

        if (choice === false) {
            if (!slots.length) {
                return {
                    nextStage: 'idle',
                    nextContext: {
                        ...context,
                        language,
                        reschedule_selected_start: null,
                        reschedule_selected_end: null,
                    },
                    replyText: pack.rescheduleAborted,
                };
            }

            return {
                nextStage: 'awaiting_reschedule_choice',
                nextContext: {
                    ...context,
                    language,
                    reschedule_selected_start: null,
                    reschedule_selected_end: null,
                },
                replyText: joinMessageBlocks(
                    pack.rescheduleAborted,
                    buildTimesMessage(slots, timezone, selectedDay || null, language)
                ),
            };
        }

        const appointment = await prisma.appointment.findUnique({
            where: { id: appointmentId },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        if (!appointment || appointment.client_id !== client.id) {
            return {
                nextStage: 'idle',
                nextContext: { language },
                replyText: pack.rescheduleAppointmentMissing,
            };
        }

        const conflict = await this.findConflict(appointment.agent_id, selectedStart, selectedEnd, appointment.id);
        if (conflict) {
            const refreshed = selectedDay
                ? await this.computeAvailableSlotsForDay(appointment.agent_id, selectedDay, timezone, appointment.id, MAX_SLOTS_PER_DAY)
                : await this.computeAvailableSlots(appointment.agent_id, timezone, appointment.id);

            if (!refreshed.length) {
                const refreshedDays = await this.computeAvailableDays(appointment.agent_id, timezone, appointment.id);
                if (!refreshedDays.length) {
                    return {
                        nextStage: 'idle',
                        nextContext: { language },
                        replyText: pack.noRescheduleSlots(BOOKING_WINDOW_DAYS),
                    };
                }
                return {
                    nextStage: 'awaiting_reschedule_day_choice',
                    nextContext: {
                        ...context,
                        language,
                        reschedule_days: refreshedDays,
                        reschedule_slots: [],
                        reschedule_selected_start: null,
                        reschedule_selected_end: null,
                    },
                    replyText: joinMessageBlocks(
                        pack.slotUnavailableDay,
                        buildDaysMessage(refreshedDays, timezone, language)
                    ),
                };
            }

            return {
                nextStage: 'awaiting_reschedule_choice',
                nextContext: {
                    ...context,
                    language,
                    reschedule_slots: refreshed,
                    reschedule_selected_start: null,
                    reschedule_selected_end: null,
                },
                replyText: joinMessageBlocks(
                    pack.slotUnavailableTime,
                    buildTimesMessage(refreshed, timezone, selectedDay || null, language)
                ),
            };
        }

        const updated = await prisma.appointment.update({
            where: { id: appointment.id },
            data: {
                start_time: selectedStart,
                end_time: selectedEnd,
                status: 'SCHEDULED',
            },
            include: {
                agent: { select: { id: true, email: true, first_name: true, last_name: true, google_calendar_id: true } },
                property: { select: { id: true, title: true, address: true } },
            },
        });

        await this.createAuditLog({
            action: 'APPOINTMENT_RESCHEDULED_FROM_TELEGRAM',
            targetResource: 'appointment',
            targetId: updated.id,
            changes: {
                source: 'n8n',
                client_id: client.id,
                previous_start_time: appointment.start_time.toISOString(),
                previous_end_time: appointment.end_time.toISOString(),
                new_start_time: updated.start_time.toISOString(),
                new_end_time: updated.end_time.toISOString(),
                previous_status: appointment.status,
                new_status: updated.status,
            },
        });

        const notification = buildScheduleNotificationPayload(
            'reschedule',
            updated,
            client,
            updated.property,
            updated.agent
        );

        return {
            nextStage: 'idle',
            nextContext: {
                ...context,
                language,
                reschedule_selected_start: null,
                reschedule_selected_end: null,
                last_rescheduled_appointment_id: updated.id,
            },
            replyText: pack.rescheduleDone(
                formatSlot(updated.start_time.toISOString(), timezone, language)
            ),
            calendarAction: updated.google_event_id ? 'UPDATE' : 'CREATE',
            appointmentId: updated.id,
            calendar: {
                calendarId: resolveCalendarId({
                    googleCalendarId: updated.agent.google_calendar_id,
                    email: updated.agent.email,
                }),
                eventId: updated.google_event_id || null,
                clientEmail: normalizeEmail(client.email),
                agentEmail: normalizeEmail(updated.agent.email),
                start: updated.start_time.toISOString(),
                end: updated.end_time.toISOString(),
                summary: `Visite: ${updated.property?.title || 'Bien immobilier'}`,
                description: [
                    `Client: ${client.first_name} ${client.last_name}`,
                    `Telephone: ${client.phone || 'N/A'}`,
                    `Email: ${client.email || 'N/A'}`,
                    `Property ID: ${updated.property_id}`,
                    `Appointment ID: ${updated.id}`,
                ].join('\n'),
            },
            notification,
        };
    }

    async buildAvailabilityContext(agentId, timezone = 'Africa/Tunis', excludeAppointmentId = null) {
        const now = new Date();
        const windowStartDay = new Date(now);
        windowStartDay.setHours(0, 0, 0, 0);

        const windowEndDay = new Date(windowStartDay);
        windowEndDay.setDate(windowEndDay.getDate() + BOOKING_WINDOW_DAYS);
        const windowEndLimit = new Date(windowEndDay);
        windowEndLimit.setHours(23, 59, 59, 999);

        const availability = await calendarAvailabilityService.getAvailabilityContext({
            agentId,
            from: windowStartDay,
            to: windowEndLimit,
            timezone,
            excludeAppointmentId,
            strict: undefined,
        });
        if (!availability) return null;

        const [startHour, startMinute] = availability.workingHours.start.split(':').map(Number);
        const [endHour, endMinute] = availability.workingHours.end.split(':').map(Number);

        return {
            timezone: availability.timezone,
            workingDays: availability.workingDays,
            startHour,
            startMinute,
            endHour,
            endMinute,
            now,
            minimumStart: new Date(now.getTime() + MIN_LEAD_TIME_MS),
            windowStartDay,
            windowEndDay,
            existing: availability.existing,
            googleAvailability: availability.googleAvailability,
        };
    }

    computeSlotsForDayFromAvailability(availability, day, limit = MAX_SLOTS_PER_DAY) {
        if (!availability) return [];

        const dayDate = day instanceof Date ? new Date(day) : fromDayKey(day);
        if (!dayDate) return [];
        dayDate.setHours(0, 0, 0, 0);

        if (dayDate < availability.windowStartDay || dayDate > availability.windowEndDay) {
            return [];
        }

        if (!availability.workingDays.includes(dayDate.getDay())) return [];

        const dayStart = new Date(dayDate);
        dayStart.setHours(availability.startHour, availability.startMinute, 0, 0);
        const dayEnd = new Date(dayDate);
        dayEnd.setHours(availability.endHour, availability.endMinute, 0, 0);
        if (dayEnd <= dayStart) return [];

        const slots = [];
        for (let cursor = dayStart.getTime(); cursor + SLOT_DURATION_MS <= dayEnd.getTime(); cursor += SLOT_DURATION_MS) {
            const slotStart = new Date(cursor);
            const slotEnd = new Date(cursor + SLOT_DURATION_MS);

            const slotStartMinutes = slotStart.getHours() * 60 + slotStart.getMinutes();
            const slotEndMinutes = slotEnd.getHours() * 60 + slotEnd.getMinutes();
            const overlapsLunch =
                slotStartMinutes < LUNCH_BREAK_END_MINUTES
                && slotEndMinutes > LUNCH_BREAK_START_MINUTES;

            if (slotStart < availability.minimumStart) continue;
            if (overlapsLunch) continue;
            const conflict = availability.existing.some((a) => a.start_time < slotEnd && a.end_time > slotStart);
            if (conflict) continue;

            slots.push({
                start: slotStart.toISOString(),
                end: slotEnd.toISOString(),
                timezone: availability.timezone,
            });

            if (slots.length >= limit) break;
        }

        return slots;
    }

    async computeAvailableDays(agentId, timezone = 'Africa/Tunis', excludeAppointmentId = null) {
        const availability = await this.buildAvailabilityContext(agentId, timezone, excludeAppointmentId);
        if (!availability) return [];

        const days = [];
        for (let offset = 0; offset <= BOOKING_WINDOW_DAYS; offset += 1) {
            const day = new Date(availability.windowStartDay);
            day.setDate(day.getDate() + offset);
            const hasSlot = this.computeSlotsForDayFromAvailability(availability, day, 1).length > 0;
            if (!hasSlot) continue;
            days.push({ day: toDayKey(day) });
        }

        return days;
    }

    async computeAvailableSlotsForDay(
        agentId,
        dayKey,
        timezone = 'Africa/Tunis',
        excludeAppointmentId = null,
        limit = MAX_SLOTS_PER_DAY
    ) {
        const availability = await this.buildAvailabilityContext(agentId, timezone, excludeAppointmentId);
        if (!availability) return [];
        return this.computeSlotsForDayFromAvailability(availability, dayKey, limit);
    }

    async computeAvailableSlots(agentId, timezone = 'Africa/Tunis', excludeAppointmentId = null) {
        const availability = await this.buildAvailabilityContext(agentId, timezone, excludeAppointmentId);
        if (!availability) return [];

        const slots = [];
        for (let offset = 0; offset <= BOOKING_WINDOW_DAYS && slots.length < MAX_SLOTS_PER_DAY; offset += 1) {
            const day = new Date(availability.windowStartDay);
            day.setDate(day.getDate() + offset);
            const daySlots = this.computeSlotsForDayFromAvailability(
                availability,
                day,
                MAX_SLOTS_PER_DAY - slots.length
            );
            slots.push(...daySlots);
        }

        return slots;
    }

    async findConflict(agentId, start, end, excludeId = null) {
        return calendarAvailabilityService.findConflict({
            agentId,
            start,
            end,
            excludeAppointmentId: excludeId,
            timezone: 'Africa/Tunis',
            strict: undefined,
        });
    }
}

const integrationService = new IntegrationService();
const { triggerAppointmentSideEffects } = require('./integration_v5.service');

module.exports = integrationService;
module.exports.triggerAppointmentSideEffects = triggerAppointmentSideEffects;
module.exports._private = {
    BOOKING_WINDOW_DAYS,
    UX_FUNNEL_STAGES,
    normalizeEmail,
    normalizeTunisianPhone,
    extractPhone,
    extractEmail,
    extractName,
    parseChoiceNumber,
    parseConfirmationChoice,
    detectLanguageChoice,
    toDayKey,
    fromDayKey,
    formatDayLabel,
    buildDaysMessage,
    buildTimesMessage,
    buildReplyMarkupForStage,
    buildLanguageChoiceKeyboardPayload,
    buildDayChoiceKeyboardPayload,
    buildSlotChoiceKeyboardPayload,
    buildReplyKeyboardRemovePayload,
    buildTelegramGlobalCommands,
    buildLanguageSelectionPrompt,
    isUxFunnelStage,
    computeUxFunnelMetrics,
    splitName,
    hasValidClientName,
    hasValidClientPhone,
    hasValidClientEmail,
    listMissingContactFields,
    buildContactInfoRequestMessage,
};


