const crypto = require('crypto');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {getNext14Days,calculateAvailableSlotsForDay,DEFAULT_LUNCH_BREAK_START,DEFAULT_LUNCH_BREAK_END,isLunchBreakOverlap,} = require('../utils/slot');
const { parseAppointmentNotes } = require('../utils/appointmentNotes');

// ================= CONFIG =================

const CONVERSATION_TIMEOUT_MINUTES = Number(process.env.TELEGRAM_CONVERSATION_TIMEOUT_MINUTES || 30);
const DEFAULT_SLOT_DURATION_MINUTES = Number(process.env.APPOINTMENT_SLOT_DURATION_MINUTES || 60);
const APPOINTMENT_MANAGE_LOCK_HOURS = Number(process.env.TELEGRAM_APPOINTMENT_MANAGE_LOCK_HOURS || 12);
const TIME_SUGGESTION_GRANULARITY_MINUTES = Number(process.env.TELEGRAM_TIME_SUGGESTION_GRANULARITY_MINUTES || 60);
const MAX_TIME_SUGGESTIONS = Number(process.env.TELEGRAM_MAX_TIME_SUGGESTIONS || 5);
const TELEGRAM_START_TOKEN_TTL_MINUTES = Number(process.env.TELEGRAM_START_TOKEN_TTL_MINUTES || 15);
const BOOKING_TIMEZONE =String(process.env.BOOKING_TIMEZONE || process.env.TZ || 'Africa/Tunis').trim() ||'Africa/Tunis';

const GOOGLE_MEET_DURATION_MINUTES = Math.max(5,Number(process.env.N8N_GOOGLE_MEET_DURATION_MINUTES || 20));
const GOOGLE_MEET_BUFFER_BEFORE_VISIT_MINUTES = Math.max(0,Number(process.env.N8N_GOOGLE_MEET_BUFFER_BEFORE_VISIT_MINUTES || 10));
const GOOGLE_MEET_PROPOSAL_STEP_MINUTES = Math.max(10,Number(process.env.N8N_GOOGLE_MEET_PROPOSAL_STEP_MINUTES || 30));
const GOOGLE_MEET_PROPOSAL_COUNT = Math.min(3,Math.max(2, Number(process.env.N8N_GOOGLE_MEET_PROPOSAL_COUNT || 3)));
const AI_SERVICE_URL = String(
  process.env.AI_SERVICE_URL ||
  (process.env.AI_INTENT_SERVICE_HOSTPORT
    ? `http://${String(process.env.AI_INTENT_SERVICE_HOSTPORT).trim().replace(/^https?:\/\//i, '')}`
    : 'http://127.0.0.1:8001')
).trim().replace(/\/+$/, '');

const AI_MODE_CONFIDENCE_THRESHOLD = Number(process.env.AI_MODE_CONFIDENCE_THRESHOLD || 0.6);
const AI_MAX_CLARIFICATION_ATTEMPTS = Number(process.env.AI_MAX_CLARIFICATION_ATTEMPTS || 3);

const START_TOKEN_PREFIX = 'visit_t1_';
const SIDE_EFFECTS_WEBHOOK_PATH = 'appointment-side-effects';

const REMINDER_WINDOW_TOLERANCE_MINUTES = 15;

const REMINDER_CONFIG_BY_HOURS_LEGACY = {
  24: {
    minutesBefore: 24 * 60,
    sentField: 'reminder_sent_24h',
  },
  12: {
    minutesBefore: 12 * 60,
    sentField: 'reminder_sent_12h',
    askTelegramPhone:'Ù‚Ø¨Ù„ Ø§Ù„Ù…ØªØ§Ø¨Ø¹Ø©ØŒ ÙŠØ±Ø¬Ù‰ Ù…Ø´Ø§Ø±ÙƒØ© Ø±Ù‚Ù… Ù‡Ø§ØªÙÙƒ Ù…Ù† Telegram Ø¨Ø§Ø³ØªØ®Ø¯Ø§Ù… Ø§Ù„Ø²Ø± Ø£Ø¯Ù†Ø§Ù‡ØŒ Ø£Ùˆ Ø§ÙƒØªØ¨Ù‡ Ù‡Ù†Ø§.',
    sharePhoneButton:'Ù…Ø´Ø§Ø±ÙƒØ© Ø±Ù‚Ù…ÙŠ',
    phoneSaved:'Ø´ÙƒØ±Ø§. ØªÙ… Ø­ÙØ¸ Ø±Ù‚Ù… Ù‡Ø§ØªÙÙƒ.',
    invalidTelegramContact:'ÙŠØ±Ø¬Ù‰ Ù…Ø´Ø§Ø±ÙƒØ© Ø±Ù‚Ù…Ùƒ Ø§Ù„Ø®Ø§Øµ Ù…Ù† Ù‡Ø°Ø§ Ø§Ù„Ø­Ø³Ø§Ø¨ Ø¹Ù„Ù‰ TelegramØŒ Ø£Ùˆ Ø§ÙƒØªØ¨Ù‡ ÙŠØ¯ÙˆÙŠØ§.',
    invalidTelegramPhone:'Ù„Ù… Ø£ØªÙ…ÙƒÙ† Ø¨Ø¹Ø¯ Ù…Ù† Ù‚Ø±Ø§Ø¡Ø© Ø±Ù‚Ù… ØªÙˆÙ†Ø³ÙŠ ØµØ§Ù„Ø­. ÙŠØ±Ø¬Ù‰ Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ù…Ø­Ø§ÙˆÙ„Ø© Ø¨Ø²Ø± Telegram Ø£Ùˆ Ø¨ÙƒØªØ§Ø¨ØªÙ‡ ÙŠØ¯ÙˆÙŠØ§.',
  },
};

const REMINDER_CONFIG_BY_HOURS = {
  24: {
    minutesBefore: 24 * 60,
    sentField: 'reminder_sent_24h',
  },
  12: {
    minutesBefore: 12 * 60,
    sentField: 'reminder_sent_12h',
  },
};

const TELEGRAM_DEFAULT_LANGUAGE = 'en';
const TELEGRAM_SUPPORTED_LANGUAGES = new Set(['en', 'fr', 'ar']);

const TELEGRAM_LOCALE_BY_LANGUAGE = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-TN',
};

const DURATION_OPTIONS = [30, 60, 90, 120];
const TUNISIA_CC = '216';
const TUNISIAN_TELEPHONY_FIRST_DIGIT_REGEX = /^[234579]/;
const PHONE_CANDIDATE_REGEX = /(?:\+|00)?\d[\d\s().-]{6,}\d/g;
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

function getTelegramSendMaxAttempts() {
  return Math.max(1, Number(process.env.TELEGRAM_SEND_MAX_ATTEMPTS || 3));
}

function getTelegramSendRetryDelayMs() {
  return Math.max(0, Number(process.env.TELEGRAM_SEND_RETRY_DELAY_MS || 350));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ================= N8N URL RESOLUTION =================

function isN8NInTestMode() {
  const raw = String(process.env.n8ntest || '').trim().toLowerCase();
  return raw === 'true';
}

// Normalizes http url candidate.
function normalizeHttpUrlCandidate(rawValue) {
  const value = String(rawValue || '').trim().replace(/^["']|["']$/g, '');

  if (!value) return null;
  if (/^(undefined|null)$/i.test(value)) return null;
  if (!/^https?:\/\//i.test(value)) return null;

  try {
    const parsed = new URL(value);
    return parsed.href.replace(/\/+$/, '');
  } 
  catch {return null;}
}

// Builds side effects webhook url from base.
function buildSideEffectsWebhookUrlFromBase(baseUrl, testMode) {
  const normalizedBase = normalizeHttpUrlCandidate(baseUrl);
  if (!normalizedBase) return null;

  if (normalizedBase.endsWith(`/${SIDE_EFFECTS_WEBHOOK_PATH}`)) {return normalizedBase;}

  if (/\/webhook(?:-test)?$/i.test(normalizedBase)) {return `${normalizedBase}/${SIDE_EFFECTS_WEBHOOK_PATH}`;}

  const webhookType = testMode ? 'webhook-test' : 'webhook';
  return `${normalizedBase}/${webhookType}/${SIDE_EFFECTS_WEBHOOK_PATH}`;
}

// Resolves n8 n side effects webhook url.
function resolveN8NSideEffectsWebhookUrl(env = process.env) {
  const testMode = String(env.n8ntest || '').trim().toLowerCase() === 'true';

  const explicitUrl = normalizeHttpUrlCandidate(env.N8N_SIDE_EFFECTS_WEBHOOK_URL);
  if (explicitUrl) return explicitUrl;

  const baseCandidates = [
    env.N8N_WEBHOOK_BASE_URL,
    env.N8N_BASE_URL,
    env.NGROK_URL,
    env.WEBHOOK_URL,
  ];

  for (const baseCandidate of baseCandidates) {
    const resolved = buildSideEffectsWebhookUrlFromBase(baseCandidate, testMode);
    if (resolved) return resolved;
  }

  return null;
}

const N8N_SIDE_EFFECTS_WEBHOOK_URL = resolveN8NSideEffectsWebhookUrl(process.env);

// ================= LANGUAGE / TEXT =================

function normalizeTelegramLanguage(language, fallback = TELEGRAM_DEFAULT_LANGUAGE) {
  const raw = String(language || '').trim().toLowerCase();

  if (!raw) return fallback;
  if (raw.startsWith('fr')) return 'fr';
  if (raw.startsWith('ar')) return 'ar';
  if (raw.startsWith('en')) return 'en';
  if (TELEGRAM_SUPPORTED_LANGUAGES.has(raw)) return raw;

  return fallback;
}

// Returns locale for telegram language.
function getLocaleForTelegramLanguage(language) {
  const normalized = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  return TELEGRAM_LOCALE_BY_LANGUAGE[normalized] || TELEGRAM_LOCALE_BY_LANGUAGE.en;
}

// Normalizes workflow state.
function normalizeWorkflowState(workflowState) {
  if (!workflowState || typeof workflowState !== 'object' || Array.isArray(workflowState)) {return {};}
  return workflowState;
}

// Returns workflow language.
function getWorkflowLanguage(workflowState, fallback = TELEGRAM_DEFAULT_LANGUAGE) {
  const state = normalizeWorkflowState(workflowState);
  return normalizeTelegramLanguage(state.language, fallback);
}

// Resolves preferred telegram language.
function resolvePreferredTelegramLanguage({
  message = null,
  workflowState = null,
  aiLanguage = null,
  fallback = TELEGRAM_DEFAULT_LANGUAGE,
} = {}) {
  const fromAi = normalizeTelegramLanguage(aiLanguage, '');
  if (fromAi) return fromAi;

  const fromTelegram = normalizeTelegramLanguage(message?.from?.language_code, '');
  if (fromTelegram) return fromTelegram;

  return getWorkflowLanguage(workflowState, fallback);
}

const I18N = {
  en: {
    greeting: 'Hello. Welcome to Hestia Estate.',
    startFromProperty:'Please start from the property page so I know which visit you want to schedule.',
    invalidLink:'This booking link is invalid or expired. Please restart from the website.',
    noConversation:'No active booking session found. Please start from the property link.',
    sessionExpired:'Session expired. Please restart from the property page.',
    alreadyCompleted:'This booking session is already completed. Please start again from the property page if you want a new booking.',
    unknownState:'Your booking session is in an unknown state. Please restart from the property page.',
    missingProperty:'Property or agent information was not found. Please restart from the website.',
    missingAppointment:'Property or appointment information was not found. Please restart from the website.',
    lowConfidence:'I am not fully sure what you want yet. Do you want to book, reschedule, or cancel?',
    lowConfidenceExamples:'Examples:\n- Book a visit tomorrow at 15:30 for 1 hour\n- Reschedule my appointment to Friday at 14:00\n- Cancel my appointment',
    askMode:'Do you want to book a new visit, reschedule an existing appointment, or cancel it?',
    askDayTime:'Please tell me the day and time you want. Example: Friday at 15:30.',
    askDay:'Please tell me the day you want. Examples: tomorrow, Friday, next Monday.',
    askTime:'Please tell me the time you want. Examples: 15:30, 14:00.',
    askDuration:'Please tell me the duration. Examples: 30 minutes, 1 hour, 1h30.',
    askNote:'Would you like to add a note for the agent? You can write the note now, or say no.',
    askNoteWrite:'Please type your note for the agent, or reply no to skip.',
    bookingConfirmed:'Your visit is confirmed.',
    rescheduleConfirmed:'Your appointment has been rescheduled.',
    cancelConfirmed:'Your appointment has been cancelled.',
    cancellationAborted:'Cancellation aborted. Your appointment was kept unchanged.',
    confirmationAborted:'No problem. I did not make any changes.',
    noUpcomingAppointment:'I could not find an upcoming appointment for this property that can be managed.',
    appointmentLocked24h:`Sorry, this appointment cannot be cancelled or rescheduled less than ${APPOINTMENT_MANAGE_LOCK_HOURS} hours before it starts.`,
    unavailablePast:'That requested time is already in the past.',
    unavailableOverlap:'That requested time overlaps with another appointment.',
    unavailableHours:'That requested time is outside the agent working hours.',
    unavailableLunch:'That requested time overlaps with the agent lunch break.',
    chooseAnotherSlot:'Please choose another day or time.',
    noWorkingDays:'No working days are configured for this property right now. Please try again later.',
    fallbackCouldNotParse:'I still could not fully understand your message. Please answer with a clearer sentence.',
    askTelegramPhone:'Before we continue, please share your phone number from Telegram using the button below, or type it in this chat.',
    sharePhoneButton:'Share my phone number',
    phoneSaved:'Thank you. Your phone number has been saved.',
    invalidTelegramContact:'Please share your own phone number from this Telegram account, or type it manually.',
    invalidTelegramPhone:'I could not read a valid Tunisian phone number yet. Please try again with the Telegram contact button or type it manually.',
    askMeetOptIn:'Google Meet interview is optional. Do you want to add one? Reply yes or no.',
    meetOptInInvalidChoice:'Please reply yes to add Google Meet, or no to skip it.',
    meetSkippedConfirmed:'Okay, we will keep your appointment without Google Meet. Invitations are being sent now.',
    meetNoSlotsContinueWithout:'No suitable Google Meet slot is available right now. We will continue without Google Meet.',
    meetSlotHint:'You can reply with the number, the time, or words like first / second / third.',
    meetSlotInvalidChoice:'Please choose one of the proposed Google Meet slots.',
    meetSavedButFailed:'We saved your Meet slot choice, but invitations failed to send automatically. Our team will retry shortly.',
  },

  fr: {
    greeting: 'Bonjour. Bienvenue chez Hestia Estate.',
    startFromProperty:'Veuillez démarrer depuis la page du bien afin que je sache quelle visite vous souhaitez planifier.',
    invalidLink:'Ce lien de réservation est invalide ou expiré. Veuillez recommencer depuis le site.',
    noConversation:'Aucune session de réservation active trouvée. Veuillez commencer depuis le lien du bien.',
    sessionExpired:'La session a expiré. Veuillez recommencer depuis la page du bien.',
    alreadyCompleted:'Cette session est déjà terminée. Recommencez depuis la page du bien pour une nouvelle réservation.',
    unknownState:'Votre session est dans un état inconnu. Veuillez recommencer depuis la page du bien.',
    missingProperty:'Informations du bien ou de l’agent introuvables. Veuillez recommencer depuis le site.',
    missingAppointment:'Informations du bien ou du rendez-vous introuvables. Veuillez recommencer depuis le site.',
    lowConfidence:'Je ne suis pas encore sûre de votre demande. Voulez-vous réserver, reprogrammer ou annuler ?',
    lowConfidenceExamples:'Exemples :\n- Je veux réserver une visite demain à 15:30 pour 1 heure\n- Je veux reprogrammer mon rendez-vous à vendredi 14:00\n- Je veux annuler mon rendez-vous',
    askMode:'Voulez-vous réserver une nouvelle visite, reprogrammer un rendez-vous existant ou l’annuler ?',
    askDayTime:'Merci de préciser le jour et l’heure souhaités. Exemple : vendredi à 15:30.',
    askDay:'Merci de préciser le jour souhaité. Exemples : demain, vendredi, lundi prochain.',
    askTime:'Merci de préciser l’heure souhaitée. Exemples : 15:30, 14:00.',
    askDuration:'Merci de préciser la durée. Exemples : 30 minutes, 1 heure, 1h30.',
    askNote:'Souhaitez-vous ajouter une note pour l’agent ? Vous pouvez écrire la note maintenant, ou dire non.',
    askNoteWrite:'Merci d’écrire votre note pour l’agent, ou répondez non pour ignorer.',
    bookingConfirmed:'Votre visite est confirmée.',
    rescheduleConfirmed:'Votre rendez-vous a été reprogrammé.',
    cancelConfirmed:'Votre rendez-vous a été annulé.',
    cancellationAborted:'Annulation abandonnée. Votre rendez-vous est conservé.',
    confirmationAborted:'D’accord. Je n’ai effectué aucun changement.',
    noUpcomingAppointment:'Je n’ai pas trouvé de rendez-vous à venir pour ce bien pouvant être géré.',
    appointmentLocked24h:`Désolé, ce rendez-vous ne peut pas être annulé ou reprogrammé moins de ${APPOINTMENT_MANAGE_LOCK_HOURS} heures avant son début.`,
    unavailablePast:'L’horaire demandé est déjà passé.',
    unavailableOverlap:'L’horaire demandé chevauche un autre rendez-vous.',
    unavailableHours:'L’horaire demandé est en dehors des heures de travail de l’agent.',
    unavailableLunch:'L’horaire demandé chevauche la pause déjeuner de l’agent.',
    chooseAnotherSlot:'Merci de choisir un autre jour ou une autre heure.',
    noWorkingDays:'Aucun jour de travail n’est configuré pour ce bien actuellement. Veuillez réessayer plus tard.',
    fallbackCouldNotParse:'Je n’ai toujours pas bien compris votre message. Merci d’écrire une phrase plus claire.',
    askMeetOptIn:'L’entretien Google Meet est optionnel. Voulez-vous en ajouter un ? Répondez oui ou non.',
    meetOptInInvalidChoice:'Veuillez répondre oui pour ajouter Google Meet, ou non pour l’ignorer.',
    meetSkippedConfirmed:'D’accord, nous gardons votre rendez-vous sans Google Meet. Les invitations sont en cours d’envoi.',
    meetNoSlotsContinueWithout:'Aucun créneau Google Meet adapté n’est disponible pour le moment. Nous continuons sans Google Meet.',
    meetSlotHint:'Vous pouvez répondre avec le numéro, l’heure, ou des mots comme premier / deuxième / troisième.',
    meetSlotInvalidChoice:'Veuillez choisir l’un des créneaux Google Meet proposés.',
    meetSavedButFailed:'Nous avons enregistré votre choix Meet, mais l’envoi automatique des invitations a échoué. Notre équipe réessaiera bientôt.',
    askTelegramPhone:'Avant de continuer, merci de partager votre numero de telephone via Telegram avec le bouton ci-dessous, ou ecrivez-le dans ce chat.',
    sharePhoneButton:'Partager mon numero',
    phoneSaved:'Merci. Votre numero de telephone a bien ete enregistre.',
    invalidTelegramContact:'Merci de partager votre propre numero depuis ce compte Telegram, ou ecrivez-le manuellement.',
    invalidTelegramPhone:'Je n ai pas encore pu lire un numero tunisien valide. Merci de reessayer avec le bouton Telegram ou de l ecrire manuellement.',
  },

  ar: {
    greeting: 'مرحباً. أهلاً بك في Hestia Estate.',
    startFromProperty:'يرجى البدء من صفحة العقار حتى أعرف الزيارة التي تريد حجزها.',
    invalidLink:'رابط الحجز غير صالح أو منتهي الصلاحية. يرجى إعادة البدء من الموقع.',
    noConversation:'لم يتم العثور على جلسة حجز نشطة. يرجى البدء من رابط العقار.',
    sessionExpired:'انتهت الجلسة. يرجى إعادة البدء من صفحة العقار.',
    alreadyCompleted:'جلسة الحجز هذه مكتملة بالفعل. ابدأ من جديد من صفحة العقار إذا كنت تريد حجزاً جديداً.',
    unknownState:'جلسة الحجز في حالة غير معروفة. يرجى إعادة البدء من صفحة العقار.',
    missingProperty:'تعذر العثور على معلومات العقار أو الوكيل. يرجى إعادة البدء من الموقع.',
    missingAppointment:'تعذر العثور على معلومات العقار أو الموعد. يرجى إعادة البدء من الموقع.',
    lowConfidence:'لست متأكدة تماماً مما تريد. هل تريد الحجز، إعادة الجدولة، أو الإلغاء؟',
    lowConfidenceExamples:'أمثلة:\n- نحب نحجز زيارة غدوة مع 15:30 لمدة ساعة\n- نحب نبدل الموعد للجمعة مع 14:00\n- نحب نلغي الموعد',
    askMode:'هل تريد حجز زيارة جديدة، إعادة جدولة موعد موجود، أو إلغاءه؟',
    askDayTime:'يرجى تحديد اليوم والوقت المطلوبين. مثال: غدوة مع 15:30.',
    askDay:'يرجى تحديد اليوم المطلوب. أمثلة: غدوة، الجمعة، الاثنين القادم.',
    askTime:'يرجى تحديد الوقت المطلوب. أمثلة: 15:30، 14:00.',
    askDuration:'يرجى تحديد مدة الموعد. أمثلة: 30 دقيقة، ساعة، ساعة ونصف.',
    askNote:'هل تريد إضافة ملاحظة للوكيل؟ يمكنك كتابة الملاحظة الآن، أو قول لا.',
    askNoteWrite:'يرجى كتابة ملاحظتك للوكيل، أو أجب بلا للتخطي.',
    bookingConfirmed:'تم تأكيد زيارتك.',
    rescheduleConfirmed:'تمت إعادة جدولة موعدك.',
    cancelConfirmed:'تم إلغاء موعدك.',
    cancellationAborted:'تم إلغاء عملية الإلغاء. تم الإبقاء على موعدك.',
    confirmationAborted:'حسناً. لم أقم بأي تغييرات.',
    noUpcomingAppointment:'لم أجد موعداً قادماً لهذا العقار يمكن إدارته.',
    appointmentLocked24h:`عذراً، لا يمكن إلغاء هذا الموعد أو إعادة جدولته قبل أقل من ${APPOINTMENT_MANAGE_LOCK_HOURS} ساعة من بدايته.`,
    unavailablePast:'الوقت المطلوب أصبح في الماضي.',
    unavailableOverlap:'الوقت المطلوب يتداخل مع موعد آخر.',
    unavailableHours:'الوقت المطلوب خارج ساعات عمل الوكيل.',
    unavailableLunch:'الوقت المطلوب يتداخل مع استراحة الغداء للوكيل.',
    chooseAnotherSlot:'يرجى اختيار يوم أو وقت آخر.',
    noWorkingDays:'لا توجد أيام عمل مهيأة لهذا العقار حالياً. يرجى المحاولة لاحقاً.',
    fallbackCouldNotParse:'لم أفهم الرسالة جيداً بعد. يرجى إرسال جملة أوضح.',
    askMeetOptIn:'مقابلة Google Meet اختيارية. هل تريد إضافتها؟ أجب بنعم أو لا.',
    meetOptInInvalidChoice:'يرجى الرد بنعم لإضافة Google Meet، أو لا لتخطيه.',
    meetSkippedConfirmed:'حسناً، سنُبقي الموعد بدون Google Meet. يتم الآن إرسال الدعوات.',
    meetNoSlotsContinueWithout:'لا يوجد وقت مناسب حالياً لـ Google Meet. سنكمل بدون Google Meet.',
    meetSlotHint:'يمكنك الرد بالرقم، أو الوقت، أو كلمات مثل الأول / الثاني / الثالث.',
    meetSlotInvalidChoice:'يرجى اختيار أحد أوقات Google Meet المقترحة.',
    meetSavedButFailed:'تم حفظ اختيار Google Meet، لكن فشل إرسال الدعوات تلقائياً. سيعيد الفريق المحاولة قريباً.',
  },
};

// Handles t.
function t(language, key) {
  const lang = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  return I18N[lang]?.[key] || I18N.en[key] || key;
}

function normalizeDigits(value) {
  return String(value || '')
    .replace(/[\u0660-\u0669]/g, (digit) => ARABIC_INDIC_DIGITS[digit] || digit)
    .replace(/[\u06F0-\u06F9]/g, (digit) => EASTERN_ARABIC_INDIC_DIGITS[digit] || digit);
}

function normalizeTunisianPhone(raw) {
  if (!raw) return null;

  const digits = normalizeDigits(raw).replace(/\D+/g, '');
  if (!digits) return null;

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

function extractPhone(text) {
  const candidates = String(text || '').match(new RegExp(PHONE_CANDIDATE_REGEX.source, 'g')) || [];
  for (const candidate of candidates) {
    const normalized = normalizeTunisianPhone(candidate);
    if (normalized) return normalized;
  }

  return null;
}

function hasValidClientPhone(client) {
  return Boolean(normalizeTunisianPhone(client?.phone));
}

function extractPhoneFromTelegramMessage(message) {
  const senderTelegramId = String(message?.from?.id || '').trim();
  const contact = message?.contact || null;

  if (contact?.phone_number) {
    const contactUserId = String(contact.user_id || '').trim();
    if (contactUserId && senderTelegramId && contactUserId !== senderTelegramId) {
      return { phone: null, source: 'contact', error: 'contact_user_mismatch' };
    }

    const normalizedContactPhone = normalizeTunisianPhone(contact.phone_number);
    if (normalizedContactPhone) {
      return { phone: normalizedContactPhone, source: 'contact', error: null };
    }

    return { phone: null, source: 'contact', error: 'invalid_phone' };
  }

  const textPhone = extractPhone(message?.text);
  if (textPhone) {
    return { phone: textPhone, source: 'text', error: null };
  }

  return { phone: null, source: null, error: null };
}

// Handles strip emoji characters.
function stripEmojiCharacters(value) {
  return String(value || '').replace(/\p{Extended_Pictographic}+/gu, '');
}

// Handles has leading greeting.
function hasLeadingGreeting(value, language = TELEGRAM_DEFAULT_LANGUAGE) {
  const lang = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  const trimmed = String(value || '').trim();

  if (!trimmed) return false;
  if (lang === 'fr') return /^(bonjour|bienvenue|salut)/iu.test(trimmed);
  if (lang === 'ar') return /^(مرحبا|مرحباً|أهلا|اهلا|سلام)/iu.test(trimmed);

  return /^(hello|welcome|hi)/iu.test(trimmed);
}

// Formats professional telegram text.
function formatProfessionalTelegramText(value, language = TELEGRAM_DEFAULT_LANGUAGE, options = {}) {

  const lang = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  const normalized = String(value || '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const sanitized = stripEmojiCharacters(normalized).trim();
  const includeGreeting = Boolean(options.includeGreeting);

  if (!sanitized) return t(lang, 'greeting');
  if (hasLeadingGreeting(sanitized, lang)) return sanitized;
  if (!includeGreeting) return sanitized;

  return `${t(lang, 'greeting')}\n\n${sanitized}`;
}

// ================= TELEGRAM SEND / LOG =================

function getTelegramBotToken() {
  return (process.env.TELEGRAM_BOT_TOKEN || '').trim().replace(/^["']|["']$/g, '');
}

// Returns telegram api base.
function getTelegramApiBase() {
  const token = getTelegramBotToken();
  if (!token) throw new Error('Missing TELEGRAM_BOT_TOKEN');
  return `https://api.telegram.org/bot${token}`;
}

function buildPhoneRequestReplyMarkup(language = TELEGRAM_DEFAULT_LANGUAGE) {
  return {
    keyboard: [[{ text: t(language, 'sharePhoneButton'), request_contact: true }]],
    resize_keyboard: true,
    one_time_keyboard: true,
  };
}

function buildRemoveKeyboardReplyMarkup() {
  return {
    remove_keyboard: true,
  };
}

function isRetryableTelegramStatus(statusCode) {
  return statusCode === 429 || statusCode >= 500;
}

function extractTelegramRetryAfterMs(rawResponseText) {
  try {
    const parsed = JSON.parse(String(rawResponseText || ''));
    const retryAfterSeconds = Number(parsed?.parameters?.retry_after);
    if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
      return retryAfterSeconds * 1000;
    }
  } 
  catch {}

  return null;
}

function buildTelegramDeliveryError(message, options = {}) {
  const error = new Error(message);
  error.statusCode = options.statusCode || null;
  error.retryable = Boolean(options.retryable);
  error.retryAfterMs = Number.isFinite(options.retryAfterMs) ? options.retryAfterMs : null;
  if (options.cause) {error.cause = options.cause;}
  return error;
}

function getTelegramRetryDelayMs(attemptNumber, retryAfterMs = null) {
  if (Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    return retryAfterMs;
  }

  return getTelegramSendRetryDelayMs() * Math.max(1, attemptNumber);
}

// Sends telegram message.
async function sendTelegramMessage(chatId, text, options = {}) {
  const language = normalizeTelegramLanguage(options.language, TELEGRAM_DEFAULT_LANGUAGE);
  const messageText = formatProfessionalTelegramText(text, language, {includeGreeting: Boolean(options.includeGreeting)});
  const payload = {
    chat_id: chatId,
    text: messageText,
  };

  if (options.replyMarkup && typeof options.replyMarkup === 'object') {
    payload.reply_markup = options.replyMarkup;
  }

  const maxAttempts = getTelegramSendMaxAttempts();

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response;

    try {
      response = await fetch(`${getTelegramApiBase()}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } 
    catch (error) {
      const deliveryError = buildTelegramDeliveryError(
        `Telegram sendMessage failed: ${error?.message || 'Network error'}`,
        { retryable: true, cause: error }
      );

      if (attempt < maxAttempts) {
        console.warn(`Telegram sendMessage transient failure on attempt ${attempt}/${maxAttempts}; retrying...`);
        await sleep(getTelegramRetryDelayMs(attempt));
        continue;
      }

      throw deliveryError;
    }

    const raw = await response.text();
    if (response.ok) {
      return JSON.parse(raw);
    }

    const retryAfterMs = extractTelegramRetryAfterMs(raw);
    const deliveryError = buildTelegramDeliveryError(
      `Telegram sendMessage failed: ${raw || `HTTP ${response.status}`}`,
      {
        statusCode: response.status,
        retryable: isRetryableTelegramStatus(response.status),
        retryAfterMs,
      }
    );

    if (deliveryError.retryable && attempt < maxAttempts) {
      console.warn(`Telegram sendMessage API error on attempt ${attempt}/${maxAttempts}; retrying...`);
      await sleep(getTelegramRetryDelayMs(attempt, retryAfterMs));
      continue;
    }

    throw deliveryError;
  }

  throw new Error('Telegram sendMessage failed after exhausting retries');
}

// Handles log message.
async function logMessage(conversationId, senderType, content) {
  return prisma.message.create({
    data: {
      conversation_id: conversationId,
      sender_type: senderType,
      content,
    },
  });
}

// Sends and log bot message.
async function sendAndLogBotMessage(conversationId, chatId, text, options = {}) {
  let language = normalizeTelegramLanguage(options.language, '');

  if (!language) {
    try {
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { workflow_state: true },
      });

      language = getWorkflowLanguage(conversation?.workflow_state, TELEGRAM_DEFAULT_LANGUAGE);
    } 
    catch {language = TELEGRAM_DEFAULT_LANGUAGE;}
  }

  language = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);

  const messageText = formatProfessionalTelegramText(text, language, {includeGreeting: Boolean(options.includeGreeting)});

  try {
    const result = await sendTelegramMessage(chatId, text, {
      language,
      includeGreeting: Boolean(options.includeGreeting),
      replyMarkup: options.replyMarkup,
    });

    await logMessage(conversationId, 'BOT', messageText);
    return result;
  } 
  catch (error) {
    console.error('sendAndLogBotMessage delivery error:', {
      conversationId,
      chatId,
      message: error?.message || String(error),
      statusCode: error?.statusCode || null,
      retryable: Boolean(error?.retryable),
    });
    throw error;
  }
}

// ================= START TOKEN HELPERS =================

function normalizeTelegramBotUsername(username) {
  return String(username || '').replace(/^@/, '').trim();
}

// Builds deep link from start token.
function buildDeepLinkFromStartToken(startToken, telegramBotUsername) {
  const username = normalizeTelegramBotUsername(telegramBotUsername);
  if (!username) return null;
  return `https://t.me/${username}?start=${startToken}`;
}

// Generates opaque start token.
function generateOpaqueStartToken() {
  return crypto.randomBytes(18).toString('base64url');
}

// Builds telegram start token.
function buildTelegramStartToken(opaqueToken) {
  return `${START_TOKEN_PREFIX}${opaqueToken}`;
}

// Handles extract opaque token from start token.
function extractOpaqueTokenFromStartToken(startToken) {
  const value = String(startToken || '').trim();
  if (!value.startsWith(START_TOKEN_PREFIX)) return null;
  return value.slice(START_TOKEN_PREFIX.length) || null;
}

// Builds expiry date.
function buildExpiryDate(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

// Handles cleanup expired telegram start tokens.
async function cleanupExpiredTelegramStartTokens() {
  try { await prisma.telegramStartToken.deleteMany({where: {expires_at: {lt: new Date()}}});} 
  catch (error) {console.error('cleanupExpiredTelegramStartTokens failed:', error.message);}
}

// Creates telegram start link.
async function createTelegramStartLink(input) {
  const propertyId = typeof input?.propertyId === 'string' ? input.propertyId.trim() : '';
  const clientId = typeof input?.clientId === 'string' ? input.clientId.trim() : '';
  const telegramBotUsername = typeof input?.telegramBotUsername === 'string' ? input.telegramBotUsername.trim() : '';
  const language = normalizeTelegramLanguage(input?.language || input?.languageHint || input?.siteLanguage, TELEGRAM_DEFAULT_LANGUAGE);

  if (!propertyId) throw new Error('Missing required field: propertyId');
  if (!clientId) throw new Error('Missing required field: clientId');
  if (!telegramBotUsername) throw new Error('Missing required field: telegramBotUsername');

  const [client, property] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, email: true },
    }),
    prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        title: true,
        address: true,
        agent_id: true,
      },
    }),
  ]);

  if (!client) throw new Error(`Client not found for id ${clientId}`);
  if (!property) throw new Error(`Property not found for id ${propertyId}`);

  await cleanupExpiredTelegramStartTokens();

  const opaqueToken = generateOpaqueStartToken();
  const startToken = buildTelegramStartToken(opaqueToken);
  const expiresAt = buildExpiryDate(TELEGRAM_START_TOKEN_TTL_MINUTES);

  await prisma.telegramStartToken.create({
    data: {
      token: opaqueToken,
      client_id: clientId,
      property_id: propertyId,
      expires_at: expiresAt,
      metadata: {
        propertyTitle: input?.propertyTitle || property.title || null,
        propertyAddress: input?.propertyAddress || property.address || null,
        agentId: input?.agentId || property.agent_id || null,
        agentEmail: input?.agentEmail || null,
        agentCalendarId: input?.agentCalendarId || null,
        language,
      },
    },
  });

  return {
    startToken,
    deepLink: buildDeepLinkFromStartToken(startToken, telegramBotUsername),
    expiresAt: expiresAt.toISOString(),
    tokenType: 'opaque',
    language,
  };
}

// Resolves telegram start token.
async function resolveTelegramStartToken(startToken) {
  const opaqueToken = extractOpaqueTokenFromStartToken(startToken);
  if (!opaqueToken) {throw new Error('Invalid Telegram start token format');}

  const tokenRecord = await prisma.telegramStartToken.findUnique({where: { token: opaqueToken }});

  if (!tokenRecord) throw new Error('Telegram booking link is invalid');
  if (tokenRecord.consumed_at) throw new Error('Telegram booking link was already used');

  if (new Date(tokenRecord.expires_at).getTime() < Date.now()) { throw new Error('Telegram booking link expired');}

  return tokenRecord;
}

// Handles consume telegram start token.
async function consumeTelegramStartToken(startToken, message) {

  const opaqueToken = extractOpaqueTokenFromStartToken(startToken);
  if (!opaqueToken) {throw new Error('Invalid Telegram start token format');}

  const tokenRecord = await resolveTelegramStartToken(startToken);

  const updated = await prisma.telegramStartToken.updateMany({
    where: {
      token: opaqueToken,
      consumed_at: null,
      expires_at: { gt: new Date() },
    },
    data: {
      consumed_at: new Date(),
      consumed_by_chat_id: String(message.chat.id),
      consumed_by_telegram_id: String(message.from.id),
    },
  });

  if (updated.count !== 1) {throw new Error('Telegram booking link is invalid or already used');}

  return tokenRecord;
}

// Resolves consumed start token for replay.
async function resolveConsumedStartTokenForReplay(startToken, message) {
  const opaqueToken = extractOpaqueTokenFromStartToken(startToken);
  if (!opaqueToken) return null;

  const tokenRecord = await prisma.telegramStartToken.findUnique({
    where: { token: opaqueToken },
  });

  if (!tokenRecord || !tokenRecord.consumed_at) return null;

  const messageTelegramId = String(message?.from?.id || '').trim();
  const consumedByTelegramId = String(tokenRecord.consumed_by_telegram_id || '').trim();

  if (!messageTelegramId || !consumedByTelegramId || messageTelegramId !== consumedByTelegramId) {
    return null;
  }

  if (new Date(tokenRecord.expires_at).getTime() <= Date.now()) return null;

  return tokenRecord;
}

// Finds latest start token for telegram user.
async function findLatestStartTokenForTelegramUser(message) {
  const telegramId = String(message?.from?.id || '').trim();
  if (!telegramId) return null;

  await cleanupExpiredTelegramStartTokens();

  const client = await prisma.client.findFirst({
    where: {
      telegram_id: telegramId,
      deleted_at: null,
    },
    select: { id: true },
  });

  if (!client) return null;

  const tokenRecord = await prisma.telegramStartToken.findFirst({
    where: {
      client_id: client.id,
      consumed_at: null,
      expires_at: { gt: new Date() },
    },
    orderBy: { created_at: 'desc' },
  });

  if (!tokenRecord) return null;

  return {
    startToken: buildTelegramStartToken(tokenRecord.token),
    tokenRecord,
  };
}

// ================= START PAYLOAD =================

function extractStartPayload(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();

  const startCommandMatch = trimmed.match(/^\/start(?:@[A-Za-z0-9_]+)?(?:\s+(.+))?$/i);
  if (!startCommandMatch) return null;

  const rawArg = String(startCommandMatch[1] || '').trim();
  const firstArgToken = rawArg ? rawArg.split(/\s+/)[0].trim() : '';

  if (!firstArgToken) {
    return {
      propertyId: null,
      clientId: null,
      startToken: null,
      raw: trimmed,
      kind: 'plain_start',
    };
  }

  const tokenMatch = firstArgToken.match(/^(visit_t1_[A-Za-z0-9_-]{16,128})$/i);
  if (tokenMatch) {
    return {
      propertyId: null,
      clientId: null,
      startToken: tokenMatch[1],
      raw: trimmed,
      kind: 'token_deep_link',
    };
  }

  const canonicalMatch = firstArgToken.match(/^visit_([0-9a-fA-F-]{36})__([0-9a-fA-F-]{36})$/i);
  if (canonicalMatch) {
    return {
      propertyId: canonicalMatch[1],
      clientId: canonicalMatch[2],
      startToken: null,
      raw: trimmed,
      kind: 'deep_link',
    };
  }

  const altMatch = firstArgToken.match(/^visit_([0-9a-fA-F-]{36})_client_([0-9a-fA-F-]{36})$/i);
  if (altMatch) {
    return {
      propertyId: altMatch[1],
      clientId: altMatch[2],
      startToken: null,
      raw: trimmed,
      kind: 'deep_link',
    };
  }

  const singleUnderscoreMatch = firstArgToken.match(/^visit_([0-9a-fA-F-]{36})_([0-9a-fA-F-]{36})$/i);
  if (singleUnderscoreMatch) {
    return {
      propertyId: singleUnderscoreMatch[1],
      clientId: singleUnderscoreMatch[2],
      startToken: null,
      raw: trimmed,
      kind: 'deep_link',
    };
  }

  const oldMatch = firstArgToken.match(/^visit_([0-9a-fA-F-]{36})$/i);
  if (oldMatch) {
    return {
      propertyId: oldMatch[1],
      clientId: null,
      startToken: null,
      raw: trimmed,
      kind: 'old_deep_link',
    };
  }

  return null;
}

// Handles extract property id from start.
function extractPropertyIdFromStart(text) {
  const payload = extractStartPayload(text);
  return payload ? payload.propertyId : null;
}

// Handles extract client id from start.
function extractClientIdFromStart(text) {
  const payload = extractStartPayload(text);
  return payload ? payload.clientId : null;
}

// ================= GENERIC HELPERS =================

function isConversationExpired(lastInteractionAt) {
  const now = Date.now();
  const last = new Date(lastInteractionAt).getTime();
  return (now - last) / 60000 > CONVERSATION_TIMEOUT_MINUTES;
}

// Handles add minutes.
function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

// Handles overlaps range.
function overlapsRange(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

// Parses time parts for date time.
function parseTimePartsForDateTime(timeInput) {
  if (timeInput instanceof Date && !Number.isNaN(timeInput.getTime())) {
    return {
      hour: timeInput.getHours(),
      minute: timeInput.getMinutes(),
    };
  }

  if (typeof timeInput === 'object' && timeInput !== null) {
    const rawHour = timeInput.hour ?? timeInput.hours;
    const rawMinute = timeInput.minute ?? timeInput.minutes;

    if (rawHour !== undefined || rawMinute !== undefined) {
      const hour = Number(rawHour ?? 0);
      const minute = Number(rawMinute ?? 0);

      if (Number.isFinite(hour) && Number.isFinite(minute)) {
        return { hour, minute };
      }
    }
  }

  const raw = String(timeInput ?? '').trim();
  const match = raw.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);

  if (match) {
    return {
      hour: Number(match[1]),
      minute: Number(match[2]),
    };
  }

  throw new TypeError(`Invalid time value: ${raw || typeof timeInput}`);
}

// Normalizes working hour.
function normalizeWorkingHour(value, fallback) {
  try {
    const parsed = parseTimePartsForDateTime(value || fallback);

    const hours = Math.max(0, Math.min(23, Number(parsed.hour || 0)));
    const minutes = Math.max(0, Math.min(59, Number(parsed.minute || 0)));

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  } catch {
    return fallback;
  }
}

// Normalizes working days.
function normalizeWorkingDays(workingDays) {
  if (!Array.isArray(workingDays) || !workingDays.length) return [1, 2, 3, 4, 5];

  const normalized = workingDays
    .map((entry) => Number(entry))
    .filter((entry) => Number.isInteger(entry) && entry >= 0 && entry <= 6);

  if (!normalized.length) return [1, 2, 3, 4, 5];

  return Array.from(new Set(normalized));
}

// Builds date time from date and time.
function buildDateTimeFromDateAndTime(dayIso, timeString) {
  const { hour, minute } = parseTimePartsForDateTime(timeString);
  const date = new Date(dayIso);
  date.setHours(hour, minute, 0, 0);
  return date;
}

// Parses numeric choice.
function parseNumericChoice(text, max) {
  const value = Number(String(text || '').trim());
  if (!Number.isInteger(value) || value < 1 || value > max) {return null;}
  return value;
}

// Normalizes appointment note.
function normalizeAppointmentNote(text) {
  const value = String(text || '').trim();
  if (!value) return null;
  if (value.length > 1000) return value.slice(0, 1000);
  return value;
}

// Returns appointment status.
function getAppointmentStatus(appointment) {
  return String(appointment?.status || '').trim().toUpperCase();
}

// Handles is cancelled appointment.
function isCancelledAppointment(appointment) {
  return getAppointmentStatus(appointment) === 'CANCELLED';
}

// Handles is appointment already happened.
function isAppointmentAlreadyHappened(appointment) {
  if (!appointment?.end_time) return false;
  return new Date(appointment.end_time).getTime() <= Date.now();
}

// Handles is appointment within24 hours.
function isAppointmentWithin24Hours(appointment) {
  if (!appointment?.start_time) return false;
  const diffMs = new Date(appointment.start_time).getTime() - Date.now();
  const lockMs = APPOINTMENT_MANAGE_LOCK_HOURS * 60 * 60 * 1000;
  return diffMs < lockMs;
}

// Formats date dd mm yyyy.
function formatDateDdMmYyyy(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear());
  return `${day}/${month}/${year}`;
}

const WEEKDAY_SHORT_BY_LANGUAGE = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
};

const WEEKDAY_ALIASES = [
  ['sunday', 'dimanche', 'a7ad', 'Ø§Ù„Ø£Ø­Ø¯', 'Ø§Ù„Ø§Ø­Ø¯'],
  ['monday', 'lundi', 'thnin', 'ithnin', 'Ø§Ù„Ø¥Ø«Ù†ÙŠÙ†', 'Ø§Ù„Ø§Ø«Ù†ÙŠÙ†'],
  ['tuesday', 'mardi', 'tlet', 'thletha', 'Ø§Ù„Ø«Ù„Ø§Ø«Ø§Ø¡'],
  ['wednesday', 'mercredi', 'larb3a', 'Ø§Ù„Ø£Ø±Ø¨Ø¹Ø§Ø¡', 'Ø§Ù„Ø§Ø±Ø¨Ø¹Ø§Ø¡'],
  ['thursday', 'jeudi', 'khmis', 'Ø§Ù„Ø®Ù…ÙŠØ³'],
  ['friday', 'vendredi', 'jem3a', 'jom3a', 'Ø§Ù„Ø¬Ù…Ø¹Ø©'],
  ['saturday', 'samedi', 'sebt', 'Ø§Ù„Ø³Ø¨Øª'],
];

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsDayAlias(text, aliases = []) {
  const value = String(text || '').trim().toLowerCase();
  if (!value) return false;

  return aliases.some((alias) => {
    const normalizedAlias = String(alias || '').trim().toLowerCase();
    if (!normalizedAlias) return false;

    if (/^[a-z0-9]+$/i.test(normalizedAlias)) {
      return new RegExp(`\\b${escapeRegExp(normalizedAlias)}\\b`, 'i').test(value);
    }

    return value.includes(normalizedAlias);
  });
}

// Returns relative day label.
function getRelativeDayLabel(date, language = TELEGRAM_DEFAULT_LANGUAGE) {
  const lang = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (diffDays === 0) {
    if (lang === 'fr') return 'Aujourd’hui';
    if (lang === 'ar') return 'اليوم';
    return 'Today';
  }

  if (diffDays === 1) {
    if (lang === 'fr') return 'Demain';
    if (lang === 'ar') return 'غداً';
    return 'Tomorrow';
  }

  return null;
}

// Formats display date localized.
function formatDisplayDateLocalized(date, language = TELEGRAM_DEFAULT_LANGUAGE) {
  const lang = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  const d = new Date(date);

  const weekdayPool = WEEKDAY_SHORT_BY_LANGUAGE[lang] || WEEKDAY_SHORT_BY_LANGUAGE.en;
  const weekday = weekdayPool[d.getDay()] || weekdayPool[0];

  const relative = getRelativeDayLabel(d, lang);
  const baseDate = formatDateDdMmYyyy(d);

  if (relative) return `${relative} (${weekday}, ${baseDate})`;

  return `${weekday}, ${baseDate}`;
}

// Formats display time localized.
function formatDisplayTimeLocalized(date, language = TELEGRAM_DEFAULT_LANGUAGE) {
  return new Date(date).toLocaleTimeString(getLocaleForTelegramLanguage(language), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// ================= AI NORMALIZATION HELPERS =================

function normalizeAiDateToDayIso(value) {
  if (!value) return null;

  const raw = String(value).trim();
  if (!raw) return null;

  const localizedDateMatch = raw.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/);
  if (localizedDateMatch) {
    const day = Number(localizedDateMatch[1]);
    const month = Number(localizedDateMatch[2]);
    const year = Number(localizedDateMatch[3]);
    const d = new Date(year, month - 1, day);

    if (
      !Number.isNaN(d.getTime()) &&
      d.getFullYear() === year &&
      d.getMonth() === month - 1 &&
      d.getDate() === day
    ) {
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = new Date(`${raw}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
  }

  const d = new Date(raw);

  if (!Number.isNaN(d.getTime())) {
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }

  return null;
}

// Normalizes ai time.
function normalizeAiTime(value) {
  if (!value) return null;
  const raw = String(value).trim().replace('h', ':');
  const match = raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);

  if (!match) return null;
  return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
}

// Normalizes ai duration.
function normalizeAiDuration(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;

  const minutes = Math.round(n);
  if (minutes < 5 || minutes > 8 * 60) return null;
  return minutes;
}

// Builds telegram client patch.
function buildTelegramClientPatch(message) {
  const phoneResult = extractPhoneFromTelegramMessage(message);
  return {
    telegram_id: String(message.from.id),
    first_name: message.from.first_name || null,
    last_name: message.from.last_name || null,
    phone: phoneResult.phone,
  };
}

// ================= AI STATE HELPERS =================

function buildInitialAiWorkflowState({
  propertyId,
  clientId,
  language,
  appointmentId = null,
}) {
  return computeDerivedState({
    step: 'ai_mode',
    language: normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE),
    clarificationCount: 0,
    mode: null,
    modeConfidence: 0,
    subIntent: null,
    notePrompted: false,
    slots: {
      propertyId: propertyId || null,
      clientId: clientId || null,
      appointmentId: appointmentId || null,
      selectedDay: null,
      selectedTime: null,
      durationMinutes: null,
      note: null,
    },
    derived: {
      missingFields: [],
      readyToValidate: false,
      readyToExecute: false,
    },
  });
}

// Builds expired workflow state.
function buildExpiredWorkflowState(previousState = {}) {
  return {
    ...normalizeWorkflowState(previousState),
    step: 'expired',
    expiredAt: new Date().toISOString(),
  };
}

// Returns required fields for mode.
function getRequiredFieldsForMode(mode, slots = {}) {
  if (mode === 'BOOK') {
    const fields = ['propertyId', 'clientId', 'selectedDay', 'selectedTime'];
    if (slots.selectedDay && slots.selectedTime) {fields.push('durationMinutes');}

    return fields;
  }

  if (mode === 'RESCHEDULE') {
    return ['propertyId', 'clientId', 'appointmentId', 'selectedDay', 'selectedTime'];
  }

  if (mode === 'CANCEL') {
    return ['propertyId', 'clientId', 'appointmentId'];
  }

  return [];
}

// Handles compute derived state.
function computeDerivedState(state) {
  const mode = state?.mode || 'UNKNOWN';
  const slots = state?.slots || {};
  const requiredFields = getRequiredFieldsForMode(mode, slots);

  const missingFields = requiredFields.filter((field) => {
    const value = slots[field];
    return value == null || value === '';
  });

  return {
    ...state,
    derived: {
      missingFields,
      readyToValidate: ['BOOK', 'RESCHEDULE', 'CANCEL'].includes(mode) && missingFields.length === 0,
      readyToExecute: false,
    },
  };
}

// Handles merge ai state.
function mergeAiState({
  previousState,
  trustedSlots,
  aiResult,
  fallbackExtracted = {},
  language,
}) {
  const prev = normalizeWorkflowState(previousState);
  const prevSlots = prev.slots || {};

  const aiExtracted = aiResult?.extracted || {};
  const extracted = {
    ...aiExtracted,
    ...fallbackExtracted,
  };

  const selectedDay = normalizeAiDateToDayIso(extracted.selectedDay) ?? prevSlots.selectedDay ?? null;

  const selectedDayWasChanged = extracted.selectedDay != null && normalizeAiDateToDayIso(extracted.selectedDay) !== prevSlots.selectedDay;

  const selectedTime = normalizeAiTime(extracted.selectedTime) ?? (selectedDayWasChanged ? null : prevSlots.selectedTime) ?? null;

  const durationMinutes = normalizeAiDuration(extracted.durationMinutes) ?? prevSlots.durationMinutes ?? null;

  const note = extracted.note != null ? normalizeAppointmentNote(extracted.note) : prevSlots.note ?? null;

  const mode = aiResult?.mode && aiResult.mode !== 'UNKNOWN' ? aiResult.mode : prev.mode || null;

  const nextState = {
    ...prev,
    step: prev.step === 'awaiting_confirmation' ? 'awaiting_confirmation' : 'ai_mode',
    language: normalizeTelegramLanguage( language || aiResult?.language || prev.language, TELEGRAM_DEFAULT_LANGUAGE),
    clarificationCount: Number(prev.clarificationCount || 0),
    notePrompted:
      mode === 'BOOK'
        ? (extracted.note != null ? true : Boolean(prev.notePrompted))
        : false,
    mode,
    modeConfidence: typeof aiResult?.mode_confidence === 'number' ? aiResult.mode_confidence : Number(prev.modeConfidence || 0),
    subIntent: aiResult?.sub_intent || prev.subIntent || null,
    slots: {
      propertyId: trustedSlots.propertyId || prevSlots.propertyId || null,
      clientId: trustedSlots.clientId || prevSlots.clientId || null,
      appointmentId: trustedSlots.appointmentId || prevSlots.appointmentId || null,
      selectedDay,
      selectedTime,
      durationMinutes,
      note,
    },
  };

  return computeDerivedState(nextState);
}

// Handles with clarification increment.
function withClarificationIncrement(state) {
  const current = normalizeWorkflowState(state);
  return {
    ...current,
    clarificationCount: Number(current.clarificationCount || 0) + 1,
  };
}

// Handles with clarification reset.
function withClarificationReset(state) {
  const current = normalizeWorkflowState(state);
  return {
    ...current,
    clarificationCount: 0,
  };
}

// Sends note prompt.
async function sendNotePrompt(conversation, chatId, state = null) {
  const activeState = normalizeWorkflowState(state || conversation.workflow_state);
  const language = getWorkflowLanguage(activeState, TELEGRAM_DEFAULT_LANGUAGE);
  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askNote'), { language });
}

// ================= AI SERVICE CALL =================

async function callAiInterpreter({
  text,
  currentMode,
  currentStep,
  knownSlots,
  availableChoices,
  languageHint,
}) {
  const response = await fetch(`${AI_SERVICE_URL}/interpret`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      text,
      current_mode: currentMode || null,
      current_step: currentStep || 'ai_mode',
      known_slots: knownSlots || {},
      available_choices: availableChoices || [],
      language_hint: languageHint || 'en',
    }),
  });

  const raw = await response.text();

  if (!response.ok) { throw new Error(`AI interpret failed: ${response.status} ${raw}`);}
  return JSON.parse(raw);
}

// ================= FALLBACK LANGUAGE / INTENT / EXTRACTION =================

function fallbackDetectLanguage(text, fallback = 'en') {
  const value = String(text || '').toLowerCase();

  if (/[\u0600-\u06ff]/.test(value)) return 'ar';

  if (/\b(je|veux|réserver|reserver|rendez|annuler|reprogrammer|demain|vendredi|merci|bonjour|oui|non)\b/i.test(value)) {
    return 'fr';}

  if (/\b(n7eb|nheb|ghodwa|jom3a|jem3a|sa3a|wa9t|nbadel|nlghi|rdv)\b/i.test(value)) {
    return 'ar';}

  return fallback;
}

// Handles fallback detect mode.
function fallbackDetectMode(text, currentMode = null) {
  const value = String(text || '').trim().toLowerCase();

  const cancelWords = [
    'cancel',
    'annuler',
    'delete',
    'remove',
    'forget it',
    'never mind',
    'batalt',
    'manich jey',
    'menich jey',
    'machni jey',
    'mechni jey',
    'ma3adech n7eb',
    'nlghi',
    'إلغاء',
    'الغاء',
    'نلغي',
    'يلغي',
  ];

  const rescheduleWords = [
    'reschedule',
    'change',
    'move',
    'postpone',
    'another time',
    'another slot',
    'nbdl',
    'nbadel',
    'ngayar',
    'n8ayer',
    'wa9t e5er',
    'reporter',
    'déplacer',
    'deplacer',
    'changer',
    'بدل',
    'نغير',
  ];

  const bookWords = [
    'book',
    'visit',
    'schedule',
    'reserve',
    'appointment',
    'réserver',
    'reserver',
    'visite',
    'rendez-vous',
    'rdv',
    'visita',
    'n7eb nchouf',
    'nlawej',
    'احجز',
    'زيارة',
    'نحب نحجز',
  ];

  if (cancelWords.some((word) => value.includes(word))) {return { mode: 'CANCEL', confidence: 0.55 };}
  if (rescheduleWords.some((word) => value.includes(word))) {return { mode: 'RESCHEDULE', confidence: 0.55 };}
  if (bookWords.some((word) => value.includes(word))) {return { mode: 'BOOK', confidence: 0.55 };}
  if (currentMode) {return { mode: currentMode, confidence: 0.4 };}

  return { mode: 'UNKNOWN', confidence: 0.2 };
}

// Handles fallback extract time.
function fallbackExtractTime(text) {
  const value = String(text || '').trim().toLowerCase().replace(/،/g, ':').replace(/\s+/g, ' ');
  const compact = value.replace(/\s+/g, '');
  let match = value.match(/\b([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)\b/);

  if (match) {return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;}

  match = compact.match(/\b([1-9]|1[0-2])(am|pm)\b/);
  if (match) {
    let hour = Number(match[1]);
    const meridiem = match[2];

    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;

    return `${String(hour).padStart(2, '0')}:00`;
  }

  match = value.match(/\b([1-9]|1[0-2])\s*(am|pm)\b/);
  if (match) {
    let hour = Number(match[1]);
    const meridiem = match[2];

    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;

    return `${String(hour).padStart(2, '0')}:00`;
  }

  const writtenHourMap = [
    { words: ['one', 'une', 'un', 'الواحدة'], hour: 1 },
    { words: ['two', 'deux', 'الثانية'], hour: 2 },
    { words: ['three', 'trois', 'الثالثة'], hour: 3 },
    { words: ['four', 'quatre', 'الرابعة'], hour: 4 },
    { words: ['five', 'cinq', 'الخامسة'], hour: 5 },
    { words: ['six', 'ستة', 'السادسة'], hour: 6 },
    { words: ['seven', 'sept', 'السابعة'], hour: 7 },
    { words: ['eight', 'huit', 'الثامنة'], hour: 8 },
    { words: ['nine', 'neuf', 'التاسعة'], hour: 9 },
    { words: ['ten', 'dix', 'العاشرة'], hour: 10 },
    { words: ['eleven', 'onze', 'الحادية عشرة', 'الحادية عشر'], hour: 11 },
    { words: ['twelve', 'douze', 'الثانية عشرة', 'الثانية عشر'], hour: 12 },
  ];

  for (const entry of writtenHourMap) {
    if (entry.words.some((word) => value.includes(word))) {

      let hour = entry.hour;
      const isPm = /\b(pm|evening|afternoon|soir|après-midi|apres-midi)\b/i.test(value) || /مساء|المساء|بعد الظهر/.test(value);
      const isAm = /\b(am|morning|matin)\b/i.test(value) || /صباح|الصباح/.test(value);

      if (isPm && hour < 12) hour += 12;
      if (isAm && hour === 12) hour = 0;

      return `${String(hour).padStart(2, '0')}:00`;
    }
  }

  const hourOnly = value.match(/\b([1-9]|1[0-9]|2[0-3])\b/);

  if (hourOnly && /\b(at|à|a|pick|choose|want|heure|sa3a|m3a|مع|الساعة|ساعة|نحب|أريد|اريد)\b/i.test(value)) {

    let hour = Number(hourOnly[1]);
    const isPm = /\b(pm|evening|afternoon|soir|après-midi|apres-midi)\b/i.test(value) || /مساء|المساء|بعد الظهر/.test(value);
    const isAm = /\b(am|morning|matin)\b/i.test(value) || /صباح|الصباح/.test(value);

    if (isPm && hour >= 1 && hour < 12) hour += 12;
    if (isAm && hour === 12) hour = 0;

    return `${String(hour).padStart(2, '0')}:00`;
  }

  return null;
}

// Handles fallback extract duration.
function fallbackExtractDuration(text) {
  const value = String(text || '').trim().toLowerCase();

  let match = value.match(/\b(\d{1,2})h(\d{1,2})\b/i);
  if (match) { return Number(match[1]) * 60 + Number(match[2]);}

  match = value.match(/\b(\d{1,2})\s*(h|hour|hours|heure|heures|ساعة|ساعات|sa3a)\b/i);
  if (match) { return Number(match[1]) * 60;}

  match = value.match(/\b(\d{1,3})\s*(min|mins|minute|minutes|mn|دقيقة|دقايق|dkika|d9i9a)\b/i);
  if (match) { return Number(match[1]);}

  if (/\b(half an hour|demi-heure|demi heure|نص ساعة|nos sa3a)\b/i.test(value)) { return 30;}
  if (/\b(one hour|une heure|ساعة|sa3a)\b/i.test(value)) { return 60;}

  return null;
}

// Handles fallback extract day.
function fallbackExtractDay(text) {
  const value = String(text || '').trim().toLowerCase();
  const now = new Date();

  const explicitDateIso = normalizeAiDateToDayIso(value);
  if (explicitDateIso) {
    return explicitDateIso;
  }

  const aliases = {
    today: 0,
    "aujourd'hui": 0,
    aujourdhui: 0,
    اليوم: 0,
    lyoum: 0,

    tomorrow: 1,
    demain: 1,
    غدوة: 1,
    غدا: 1,
    ghodwa: 1,
    ghadwa: 1,
  };

  for (const [word, offset] of Object.entries(aliases)) {
    if (value.includes(word)) {
      const d = new Date(now);
      d.setDate(now.getDate() + offset);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
  }

  const weekdays = [
    { names: ['monday', 'lundi', 'الإثنين', 'الاثنين', 'thnin', 'ithnin'], day: 1 },
    { names: ['tuesday', 'mardi', 'الثلاثاء', 'tlet', 'thletha'], day: 2 },
    { names: ['wednesday', 'mercredi', 'الأربعاء', 'الاربعاء', 'larb3a'], day: 3 },
    { names: ['thursday', 'jeudi', 'الخميس', 'khmis'], day: 4 },
    { names: ['friday', 'vendredi', 'الجمعة', 'jem3a', 'jom3a'], day: 5 },
    { names: ['saturday', 'samedi', 'السبت', 'sebt'], day: 6 },
    { names: ['sunday', 'dimanche', 'الأحد', 'الاحد', 'a7ad'], day: 0 },
  ];

  for (const entry of weekdays) {
    if (entry.names.some((name) => value.includes(name))) {
      const d = new Date(now);
      const current = d.getDay();

      let daysAhead = entry.day - current;

      if (daysAhead <= 0) {
        daysAhead += 7;
      }

      d.setDate(now.getDate() + daysAhead);
      d.setHours(0, 0, 0, 0);

      return d.toISOString();
    }
  }

  return null;
}

// Handles fallback extract note.
function fallbackExtractNote(text, mode) {

  const raw = String(text || '').trim();
  if (!raw || mode !== 'BOOK') return null;
  const lowered = raw.toLowerCase();

  const markers = [
    'note',
    'message for the agent',
    'tell the agent',
    'inform the agent',
    'remarque',
    'message pour agent',
    'message pour l’agent',
    'قول للوكيل',
    'ملاحظة',
  ];

  if (markers.some((marker) => lowered.includes(marker))) {return raw;}
  return null;
}

// Handles fallback extract all.
function fallbackExtractAll(text, mode) {
  const extracted = {
    selectedDay: fallbackExtractDay(text),
    selectedTime: fallbackExtractTime(text),
    durationMinutes: fallbackExtractDuration(text),
    note: fallbackExtractNote(text, mode),
  };

  return Object.fromEntries(Object.entries(extracted).filter(([, value]) => value != null));
}

// Handles is affirmative.
function isAffirmative(text) {
  const value = String(text || '').trim().toLowerCase();

  return [
    'yes',
    'y',
    'yeah',
    'yep',
    'confirm',
    'ok',
    'okay',
    'oui',
    'o',
    'daccord',
    "d'accord",
    'نعم',
    'اي',
    'أجل',
    'اجل',
    'صحيح',
    'باهي',
  ].includes(value);
}

// Handles is negative.
function isNegative(text) {
  const value = String(text || '').trim().toLowerCase();

  return [
    'no',
    'n',
    'nope',
    'cancel',
    'non',
    'لا',
    'le',
    'annuler',
    'batalt',
  ].includes(value);
}

// ================= GOOGLE MEET CHOICE HELPERS =================

function buildMeetSlotChoices(visitStart, language = TELEGRAM_DEFAULT_LANGUAGE, options = {}) {
  const visitStartDate = new Date(visitStart);
  if (Number.isNaN(visitStartDate.getTime())) return [];

  const workingHoursStart = normalizeWorkingHour(options.agentWorkingHoursStart, '09:00');
  const workingHoursEnd = normalizeWorkingHour(options.agentWorkingHoursEnd, '18:00');
  const workingDays = normalizeWorkingDays(options.agentWorkingDays);

  // Handles is working day.
  const isWorkingDay = (date) => workingDays.includes(date.getDay());
  const nowThresholdMs = Date.now() + 2 * 60 * 1000;
  const seen = new Set();

  // Handles to choice.
  const toChoice = (slot, source) => ({
    type: 'MEET_SLOT',
    source,
    startIso: slot.start.toISOString(),
    endIso: slot.end.toISOString(),
    label: `${formatDisplayTimeLocalized(slot.start, language)} - ${formatDisplayTimeLocalized(slot.end, language)}`,
    diffMs: Math.abs(slot.start.getTime() - visitStartDate.getTime()),
  });

  // Handles collect slots for date.
  const collectSlotsForDate = (date) => {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);

    if (!isWorkingDay(day)) return [];

    const rawSlots = calculateAvailableSlotsForDay({
      date: day,
      workingHoursStart,
      workingHoursEnd,
      existingAppointments: [],
      slotDurationMinutes: GOOGLE_MEET_DURATION_MINUTES,
      lunchBreakStart: DEFAULT_LUNCH_BREAK_START,
      lunchBreakEnd: DEFAULT_LUNCH_BREAK_END,
    }).filter((slot) => slot.start.getTime() > nowThresholdMs);

    const stride = Math.max(
      1,
      Math.round(GOOGLE_MEET_PROPOSAL_STEP_MINUTES / GOOGLE_MEET_DURATION_MINUTES)
    );

    if (stride === 1) return rawSlots;

    return rawSlots.filter((_, index) => index % stride === 0);
  };

  const firstPreferredEnd = visitStartDate.getTime() - GOOGLE_MEET_BUFFER_BEFORE_VISIT_MINUTES * 60 * 1000;

  const sameDaySlots = collectSlotsForDate(visitStartDate);
  const sameDayPreVisit = sameDaySlots
    .filter((slot) => slot.end.getTime() <= firstPreferredEnd)
    .sort((a, b) => b.end.getTime() - a.end.getTime())
    .map((slot) => toChoice(slot, 'same_day_previsit'));

  const sameDayClosest = sameDaySlots
    .map((slot) => toChoice(slot, 'same_day_closest'))
    .sort((a, b) => {
      if (a.diffMs !== b.diffMs) return a.diffMs - b.diffMs;
      return new Date(a.startIso).getTime() - new Date(b.startIso).getTime();
    });

  const choices = [];
  // Handles push choice.
  const pushChoice = (choice) => {
    if (!choice || choices.length >= GOOGLE_MEET_PROPOSAL_COUNT) return;
    if (seen.has(choice.startIso)) return;
    seen.add(choice.startIso);
    choices.push({
      type: 'MEET_SLOT',
      source: choice.source,
      index: choices.length + 1,
      startIso: choice.startIso,
      endIso: choice.endIso,
      label: choice.label,
    });
  };

  for (const candidate of sameDayPreVisit) {
    pushChoice(candidate);
  }

  if (!choices.length) {
    for (const candidate of sameDayClosest) {
      pushChoice(candidate);
    }
  }

  if (choices.length < GOOGLE_MEET_PROPOSAL_COUNT) {
    const nearby = [];

    for (let offset = 1; offset <= 14; offset += 1) {
      const previousDay = new Date(visitStartDate);
      previousDay.setDate(previousDay.getDate() - offset);

      const nextDay = new Date(visitStartDate);
      nextDay.setDate(nextDay.getDate() + offset);

      for (const slot of collectSlotsForDate(previousDay)) {
        nearby.push(toChoice(slot, 'closest_working_slot'));
      }

      for (const slot of collectSlotsForDate(nextDay)) {
        nearby.push(toChoice(slot, 'closest_working_slot'));
      }
    }

    nearby.sort((a, b) => {
      if (a.diffMs !== b.diffMs) return a.diffMs - b.diffMs;
      return new Date(a.startIso).getTime() - new Date(b.startIso).getTime();
    });

    for (const candidate of nearby) {
      pushChoice(candidate);
      if (choices.length >= GOOGLE_MEET_PROPOSAL_COUNT) break;
    }
  }

  if (choices.length) return choices;

  for (let dayOffset = 0; dayOffset <= 30; dayOffset += 1) {
    const candidateDate = new Date();
    candidateDate.setDate(candidateDate.getDate() + dayOffset);

    const daySlots = collectSlotsForDate(candidateDate);
    if (!daySlots.length) continue;

    const fallback = toChoice(daySlots[0], 'next_working_slot_fallback');
    pushChoice(fallback);
    break;
  }

  return choices;
}

// Parses ordinal choice.
function parseOrdinalChoice(text, max) {
  const value = String(text || '').trim().toLowerCase();

  const candidates = [
    {
      index: 1,
      words: [
        'first',
        '1st',
        'one',
        'premier',
        'première',
        'premiere',
        'الأول',
        'الاول',
        'الأولى',
        'الاولى',
        'loula',
        'lowla',
      ],
    },
    {
      index: 2,
      words: [
        'second',
        '2nd',
        'two',
        'deuxième',
        'deuxieme',
        'الثاني',
        'الثانية',
        'thenya',
        'thaniya',
      ],
    },
    {
      index: 3,
      words: [
        'third',
        '3rd',
        'three',
        'troisième',
        'troisieme',
        'الثالث',
        'الثالثة',
        'theltha',
      ],
    },
  ];

  for (const candidate of candidates) {
    if (candidate.index <= max && candidate.words.some((word) => value.includes(word)) ) {
      return candidate.index;}
  }

  return null;
}

// Chooses meet slot from text.
function chooseMeetSlotFromText(text, meetSlotChoices, aiResult = null) {

  const choices = Array.isArray(meetSlotChoices) ? meetSlotChoices : [];
  if (!choices.length) return null;

  const numericChoice = parseNumericChoice(text, choices.length);
  if (numericChoice) {
    return choices[numericChoice - 1];}

  const aiIndex = Number( aiResult?.extracted?.selectedChoiceIndex || aiResult?.extracted?.choiceIndex || 0 );
  if (Number.isInteger(aiIndex) && aiIndex >= 1 && aiIndex <= choices.length) {
    return choices[aiIndex - 1];}

  const ordinalChoice = parseOrdinalChoice(text, choices.length);
  if (ordinalChoice) {
    return choices[ordinalChoice - 1];}

  const requestedTime = normalizeAiTime(aiResult?.extracted?.selectedTime) || fallbackExtractTime(text);
  if (!requestedTime) return null;

  return (
    choices.find((choice) => {
      const start = new Date(choice.startIso);
      const localTime = `${String(start.getHours()).padStart(2, '0')}:${String( start.getMinutes() ).padStart(2, '0')}`;

      return choice.label.includes(requestedTime) || localTime === requestedTime;
    }) || null
  );
}

// Formats numbered choices.
function formatNumberedChoices(prefix, choices) {
  return `${prefix}\n\n${choices.map((choice, index) => `${index + 1}. ${choice.label}`).join('\n')}`;
}

// ================= CLIENT / DATA HELPERS =================

async function validateTelegramClientLink(message, explicitClientId = null) {

  if (!explicitClientId) { throw new Error('Missing clientId. Clients must exist before Telegram interaction.');}

  const telegramId = String(message.from.id);

  const existingClient = await prisma.client.findUnique({where: { id: explicitClientId },});
  if (!existingClient) { throw new Error(`Client not found for id ${explicitClientId}`);}

  const conflict = await prisma.client.findFirst({
    where: {
      telegram_id: telegramId,
      NOT: { id: explicitClientId },
    },
    select: {
      id: true,
      email: true,
      first_name: true,
      last_name: true,
      telegram_id: true,
    },
  });

  if (conflict) {
    const error = new Error('This Telegram account is already linked to another client.');
    error.code = 'TELEGRAM_ALREADY_LINKED';
    error.conflictClient = conflict;
    throw error;
  }

  return existingClient;
}

// Updates client from telegram.
async function updateClientFromTelegram(message, explicitClientId = null) {

  if (!explicitClientId) { throw new Error('Missing clientId. Clients must exist before Telegram interaction.');}

  const telegramPatch = buildTelegramClientPatch(message);

  const existingClient = await prisma.client.findUnique({where: { id: explicitClientId },});
  if (!existingClient) { throw new Error(`Client not found for id ${explicitClientId}`);}

  const conflict = await prisma.client.findFirst({
    where: {
      telegram_id: telegramPatch.telegram_id,
      NOT: { id: explicitClientId },
    },
  });

  if (conflict) { throw new Error('This Telegram account is already linked to another client.');}

  return prisma.client.update({
    where: { id: explicitClientId },
    data: {
      telegram_id: telegramPatch.telegram_id,
      first_name: telegramPatch.first_name || existingClient.first_name,
      last_name: telegramPatch.last_name || existingClient.last_name,
      phone: telegramPatch.phone || existingClient.phone,
    },
  });
}

// Handles force relink telegram client.
async function forceRelinkTelegramClient(message, explicitClientId = null) {
  if (!explicitClientId) { throw new Error('Missing clientId. Clients must exist before Telegram interaction.');}

  const telegramPatch = buildTelegramClientPatch(message);
  const telegramId = String(telegramPatch.telegram_id || '').trim();
  if (!telegramId) { throw new Error('Missing telegram id from message');}

  const existingClient = await prisma.client.findUnique({ where: { id: explicitClientId } });
  if (!existingClient) { throw new Error(`Client not found for id ${explicitClientId}`);}

  return prisma.$transaction(async (tx) => {
    await tx.client.updateMany({
      where: {
        telegram_id: telegramId,
        NOT: { id: explicitClientId },
      },
      data: {
        telegram_id: null,
      },
    });

    return tx.client.update({
      where: { id: explicitClientId },
      data: {
        telegram_id: telegramId,
        first_name: telegramPatch.first_name || existingClient.first_name,
        last_name: telegramPatch.last_name || existingClient.last_name,
        phone: telegramPatch.phone || existingClient.phone,
      },
    });
  });
}

// Returns property with agent.
async function getPropertyWithAgent(propertyId) {
  return prisma.property.findUnique({
    where: { id: propertyId },
    include: { agent: true },
  });
}

// Returns client by id.
async function getClientById(clientId) {
  if (!clientId) return null;

  return prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true,
      email: true,
      phone: true,
      first_name: true,
      last_name: true,
      telegram_id: true,
    },
  });
}

function buildIncomingTelegramLogText(message) {
  const text = String(message?.text || '').trim();
  if (text) return text;
  if (message?.contact) return '[telegram contact shared]';
  return '[telegram non-text message]';
}

async function requestTelegramPhoneShare({
  conversation,
  chatId,
  state = null,
  language = null,
  includeGreeting = false,
} = {}) {
  const baseState = normalizeWorkflowState(state || conversation?.workflow_state);
  const resolvedLanguage = normalizeTelegramLanguage(
    language || baseState.language,
    TELEGRAM_DEFAULT_LANGUAGE
  );
  const nextState = computeDerivedState({
    ...baseState,
    step: 'awaiting_phone_share',
    language: resolvedLanguage,
  });

  await sendAndLogBotMessage(
    conversation.id,
    chatId,
    t(resolvedLanguage, 'askTelegramPhone'),
    {
      language: resolvedLanguage,
      includeGreeting: Boolean(includeGreeting),
      replyMarkup: buildPhoneRequestReplyMarkup(resolvedLanguage),
    }
  );

  return updateConversationState(conversation.id, nextState);
}

async function handleAwaitingPhoneShare(message, conversation) {
  const state = normalizeWorkflowState(conversation.workflow_state);
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);
  const chatId = message.chat.id;
  const clientId = state.slots?.clientId || conversation.client_id || null;
  const phoneResult = extractPhoneFromTelegramMessage(message);

  if (!clientId) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'unknownState'), { language });
    return {
      ok: false,
      reason: 'missing_client_for_phone_capture',
    };
  }

  if (phoneResult.error === 'contact_user_mismatch') {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'invalidTelegramContact'), {
      language,
      replyMarkup: buildPhoneRequestReplyMarkup(language),
    });
    return {
      ok: true,
      action: 'awaiting_phone_share_invalid_contact',
    };
  }

  if (!phoneResult.phone) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'invalidTelegramPhone'), {
      language,
      replyMarkup: buildPhoneRequestReplyMarkup(language),
    });
    return {
      ok: true,
      action: 'awaiting_phone_share_retry',
    };
  }

  await updateClientFromTelegram(message, clientId);

  const nextState = computeDerivedState({
    ...state,
    step: 'ai_mode',
  });
  const updatedConversation = await updateConversationState(conversation.id, nextState);

  await sendAndLogBotMessage(updatedConversation.id, chatId, t(language, 'phoneSaved'), {
    language,
    replyMarkup: buildRemoveKeyboardReplyMarkup(),
  });
  await sendAndLogBotMessage(updatedConversation.id, chatId, t(language, 'askMode'), { language });

  return {
    ok: true,
    action: 'phone_saved_from_telegram',
    conversationId: updatedConversation.id,
  };
}

// Returns latest relevant appointment for client property.
async function getLatestRelevantAppointmentForClientProperty(clientId, propertyId) {
  return prisma.appointment.findFirst({
    where: {
      client_id: clientId,
      property_id: propertyId,
      NOT: [{ status: 'CANCELLED' }],
    },
    orderBy: { start_time: 'desc' },
  });
}

// Returns upcoming manageable appointment for client property.
async function getUpcomingManageableAppointmentForClientProperty(clientId, propertyId) {
  const now = new Date();
  return prisma.appointment.findFirst({
    where: {
      client_id: clientId,
      property_id: propertyId,
      end_time: { gt: now },
      status: {
        not: 'CANCELLED',
      },
    },
    orderBy: { start_time: 'asc' },
  });
}

// Returns existing appointments for agent on day.
async function getExistingAppointmentsForAgentOnDay(agentId, selectedDate, options = {}) {
  const dayStart = new Date(selectedDate);
  dayStart.setHours(0, 0, 0, 0);

  const dayEnd = new Date(selectedDate);
  dayEnd.setHours(23, 59, 59, 999);

  const excludeAppointmentId = options.excludeAppointmentId || null;

  return prisma.appointment.findMany({
    where: {
      agent_id: agentId,
      start_time: {
        gte: dayStart,
        lte: dayEnd,
      },
      ...(excludeAppointmentId ? { NOT: { id: excludeAppointmentId } } : {}),
    },
    orderBy: { start_time: 'asc' },
  });
}

// Returns existing appointments for client on day.
async function getExistingAppointmentsForClientOnDay(clientId, selectedDate, options = {}) {
  if (!clientId) return [];

  const dayStart = new Date(selectedDate);
  dayStart.setHours(0, 0, 0, 0);

  const dayEnd = new Date(selectedDate);
  dayEnd.setHours(23, 59, 59, 999);

  const excludeAppointmentId = options.excludeAppointmentId || null;

  return prisma.appointment.findMany({
    where: {
      client_id: clientId,
      start_time: {
        gte: dayStart,
        lte: dayEnd,
      },
      status: {
        not: 'CANCELLED',
      },
      ...(excludeAppointmentId ? { NOT: { id: excludeAppointmentId } } : {}),
    },
    orderBy: { start_time: 'asc' },
  });
}

function mergeAvailabilityAppointments(...appointmentLists) {
  const merged = [];
  const seen = new Set();

  for (const list of appointmentLists) {
    for (const appointment of Array.isArray(list) ? list : []) {
      const key = appointment?.id
        ? `id:${appointment.id}`
        : `range:${new Date(appointment?.start_time || 0).toISOString()}-${new Date(appointment?.end_time || 0).toISOString()}-${appointment?.agent_id || ''}-${appointment?.client_id || ''}`;

      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(appointment);
    }
  }

  return merged.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
}

async function getExistingAppointmentsForAvailabilityOnDay({
  agentId,
  clientId = null,
  selectedDate,
  excludeAppointmentId = null,
} = {}) {
  const [agentAppointments, clientAppointments] = await Promise.all([
    getExistingAppointmentsForAgentOnDay(agentId, selectedDate, { excludeAppointmentId }),
    getExistingAppointmentsForClientOnDay(clientId, selectedDate, { excludeAppointmentId }),
  ]);

  return mergeAvailabilityAppointments(agentAppointments, clientAppointments);
}

// Validates requested slot.
function validateRequestedSlot({
  selectedDayIso,
  timeString,
  durationMinutes,
  workingHoursStart,
  workingHoursEnd,
  existingAppointments,
  lunchBreakStart = DEFAULT_LUNCH_BREAK_START,
  lunchBreakEnd = DEFAULT_LUNCH_BREAK_END,
}) {
  const proposedStart = buildDateTimeFromDateAndTime(selectedDayIso, timeString);
  const proposedEnd = addMinutes(proposedStart, durationMinutes);

  const workStart = buildDateTimeFromDateAndTime(selectedDayIso, workingHoursStart);
  const workEnd = buildDateTimeFromDateAndTime(selectedDayIso, workingHoursEnd);

  const now = new Date();

  if (proposedStart <= now) {
    return {
      ok: false,
      reason: 'past_time',
      proposedStart,
      proposedEnd,
    };
  }

  if (proposedStart < workStart || proposedEnd > workEnd) {
    return {
      ok: false,
      reason: 'outside_working_hours',
      proposedStart,
      proposedEnd,
    };
  }

  const overlapsLunch = typeof isLunchBreakOverlap === 'function'
    ? isLunchBreakOverlap({
        slotStart: proposedStart,
        slotEnd: proposedEnd,
        date: new Date(selectedDayIso),
        lunchBreakStart,
        lunchBreakEnd,
      })
    : false;

  if (overlapsLunch) {
    return {
      ok: false,
      reason: 'lunch_break',
      proposedStart,
      proposedEnd,
    };
  }

  const overlappingAppointment = existingAppointments.find((appointment) =>
    overlapsRange(
      proposedStart,
      proposedEnd,
      new Date(appointment.start_time),
      new Date(appointment.end_time)
    )
  );

  if (overlappingAppointment) {
    return {
      ok: false,
      reason: 'overlap',
      proposedStart,
      proposedEnd,
    };
  }

  return {
    ok: true,
    proposedStart,
    proposedEnd,
  };
}

// Builds day choices.
function buildDayChoices(days, language = TELEGRAM_DEFAULT_LANGUAGE) {
  return days.map((day) => ({
    dateIso: day.toISOString(),
    label: formatDisplayDateLocalized(day, language),
  }));
}

// Builds bookable day choices for agent.
async function buildBookableDayChoicesForAgent(agent, language = TELEGRAM_DEFAULT_LANGUAGE, options = {}) {
  if (!agent?.id) return [];

  const days = getNext14Days(agent.working_days || []);
  if (!days.length) return [];

  const slotDurationRaw = Number(options.slotDurationMinutes);
  const slotDurationMinutes = Number.isFinite(slotDurationRaw) && slotDurationRaw > 0 ? slotDurationRaw : TIME_SUGGESTION_GRANULARITY_MINUTES;
  const excludeAppointmentId = options.excludeAppointmentId || null;
  const clientId = options.clientId || null;

  const availabilityChecks = await Promise.all(
    days.map(async (day) => {
      const existingAppointments = await getExistingAppointmentsForAvailabilityOnDay({
        agentId: agent.id,
        clientId,
        selectedDate: day,
        excludeAppointmentId,
      });

      const availableSlots = calculateAvailableSlotsForDay({
        date: new Date(day),
        workingHoursStart: agent.working_hours_start || '09:00',
        workingHoursEnd: agent.working_hours_end || '18:00',
        existingAppointments,
        slotDurationMinutes,
      });

      return {
        day,
        hasSlots: availableSlots.length > 0,
      };
    })
  );

  const availableDays = availabilityChecks
    .filter((entry) => entry.hasSlots)
    .map((entry) => entry.day);

  return buildDayChoices(availableDays, language);
}

// Builds time choices.
function buildTimeChoices(slots, language = TELEGRAM_DEFAULT_LANGUAGE) {
  return slots.slice(0, MAX_TIME_SUGGESTIONS).map((slot) => ({
    startIso: slot.start.toISOString(),
    endIso: slot.end.toISOString(),
    time: formatDisplayTimeLocalized(slot.start, language),
    label: formatDisplayTimeLocalized(slot.start, language),
  }));
}

// Returns choice index from text.
function getChoiceIndexFromText(text, max) {
  const numericChoice = parseNumericChoice(text, max);
  if (numericChoice) return numericChoice;

  const ordinalChoice = parseOrdinalChoice(text, max);
  if (ordinalChoice) return ordinalChoice;

  return null;
}

// Handles is another day request.
function isAnotherDayRequest(text) {
  const value = String(text || '').trim().toLowerCase();
  return /\b(another day|other day|change day|different day|new day|autre jour|un autre jour|changer le jour|jour différent|nhar ekher|youm ekher|نهار آخر|يوم آخر)\b/i.test(value);
}

// Chooses day from text.
function chooseDayFromText(text, dayChoices = []) {
  const choices = Array.isArray(dayChoices) ? dayChoices : [];
  if (!choices.length) return null;

  const index = getChoiceIndexFromText(text, choices.length);
  if (index) return choices[index - 1];

  const weekdayChoice = choices.find((choice) => {
    const choiceDate = new Date(choice.dateIso);
    return containsDayAlias(text, WEEKDAY_ALIASES[choiceDate.getDay()] || []);
  });
  if (weekdayChoice) return weekdayChoice;

  const extractedDay = fallbackExtractDay(text);
  if (!extractedDay) return null;

  const extractedDate = new Date(extractedDay);
  extractedDate.setHours(0, 0, 0, 0);

  return (
    choices.find((choice) => {
      const choiceDate = new Date(choice.dateIso);
      choiceDate.setHours(0, 0, 0, 0);
      return choiceDate.getTime() === extractedDate.getTime();
    }) || null
  );
}

// Chooses time from text.
function chooseTimeFromText(text, timeChoices = [], aiResult = null) {
  const choices = Array.isArray(timeChoices) ? timeChoices : [];
  if (!choices.length) return null;

  const index = getChoiceIndexFromText(text, choices.length);
  if (index) return choices[index - 1];

  const requestedTime = normalizeAiTime(aiResult?.extracted?.selectedTime) || fallbackExtractTime(text);
  if (!requestedTime) return null;

  return (
    choices.find((choice) => {
      const choiceStart = new Date(choice.startIso);
      const choiceTime = `${String(choiceStart.getHours()).padStart(2, '0')}:${String(choiceStart.getMinutes()).padStart(2, '0')}`;

      return choice.time === requestedTime || choice.label.includes(requestedTime) || choiceTime === requestedTime;
    }) || null
  );
}

// Builds available days message.
function buildAvailableDaysMessage(language, dayChoices) {
  let message;

  if (language === 'fr') { message = 'Quel jour souhaitez-vous visiter ? Voici les jours disponibles :\n\n';} 
  else if (language === 'ar') { message = 'أي يوم تريد الزيارة؟ هذه الأيام المتاحة:\n\n';} 
  else { message = 'Which day would you like to visit? Here are available days:\n\n';}

  message += dayChoices.slice(0, 7).map((choice, index) => `${index + 1}. ${choice.label}`).join('\n');
  return message;
}

// Builds available times message.
function buildAvailableTimesMessage(language, timeChoices, introKey = 'available') {
  let message;

  if (introKey === 'invalid') {
    if (language === 'fr') { message = 'Cet horaire n’est pas disponible. Voici les horaires disponibles :\n\n';} 
    else if (language === 'ar') { message = 'هذا الوقت غير متاح. هذه الأوقات المتاحة:\n\n';} 
    else { message = 'That time is not available. Here are available times:\n\n'; }
  } 
  else if (language === 'fr') { message = 'Voici les heures disponibles :\n\n';} 
  else if (language === 'ar') { message = 'هذه الأوقات المتاحة:\n\n';} 
  else { message = 'Here are available times:\n\n';}

  message += timeChoices.map((choice, index) => `${index + 1}. ${choice.label}`).join('\n');
  return message;
}

// Formats duration label.
function formatDurationLabel(minutes, language = TELEGRAM_DEFAULT_LANGUAGE) {
  const n = Number(minutes);

  if (language === 'fr') {
    if (n === 60) return '1 heure';
    if (n === 90) return '1 heure 30';
    return `${n} minutes`;
  }

  if (language === 'ar') {
    if (n === 60) return 'ساعة';
    if (n === 90) return 'ساعة ونصف';
    return `${n} دقيقة`;
  }

  if (n === 60) return '1 hour';
  if (n === 90) return '1 hour 30';
  return `${n} minutes`;
}

// Builds duration choices message.
function buildDurationChoicesMessage(language) {
  let message;

  if (language === 'fr') { message = 'Combien de temps voulez-vous pour la visite ?\n\n';} 
  else if (language === 'ar') { message = 'كم تريد أن تكون مدة الزيارة؟\n\n';} 
  else { message = 'How long would you like the property visit to be?\n\n';}

  message += DURATION_OPTIONS.map((duration, index) => `${index + 1}. ${formatDurationLabel(duration, language)}`).join('\n');
  return message;
}

// Chooses duration from text.
function chooseDurationFromText(text, language = TELEGRAM_DEFAULT_LANGUAGE) {
  const index = getChoiceIndexFromText(text, DURATION_OPTIONS.length);
  if (index) return DURATION_OPTIONS[index - 1];

  const extractedDuration = fallbackExtractDuration(text);
  if (extractedDuration && DURATION_OPTIONS.includes(extractedDuration)) {return extractedDuration;}

  const value = String(text || '').trim().toLowerCase();

  if (/\b(half hour|half an hour|demi heure|demi-heure|نص ساعة|نصف ساعة)\b/i.test(value)) {return 30;}
  if (/\b(one hour|1 hour|une heure|1 heure|ساعة)\b/i.test(value)) {return 60;}
  if (/\b(1h30|one hour thirty|une heure trente|ساعة ونصف)\b/i.test(value)) {return 90;}

  return null;
}

// Returns unavailable message.
function getUnavailableMessage(language, reason) {
  if (reason === 'past_time') return t(language, 'unavailablePast');
  if (reason === 'outside_working_hours') return t(language, 'unavailableHours');
  if (reason === 'lunch_break') return t(language, 'unavailableLunch');
  if (reason === 'overlap') return t(language, 'unavailableOverlap');

  return t(language, 'chooseAnotherSlot');
}

// ================= CONVERSATION HELPERS =================

function isConversationFinalStep(step) {
  return step === 'completed' || step === 'cancelled' || step === 'expired';
}

// Creates conversation.
async function createConversation({
  chatId,
  propertyId,
  clientId,
  language,
  appointmentId = null,
}) {
  return prisma.conversation.create({
    data: {
      telegram_chat: String(chatId),
      property_id: propertyId,
      client_id: clientId,
      workflow_state: buildInitialAiWorkflowState({
        propertyId,
        clientId,
        language,
        appointmentId,
      }),
      last_interaction_at: new Date(),
    },
  });
}

// Returns latest conversation by chat.
async function getLatestConversationByChat(chatId) {
  return prisma.conversation.findFirst({
    where: { telegram_chat: String(chatId)},
    orderBy: { last_interaction_at: 'desc'},
  });
}

// Returns latest conversation by chat property client.
async function getLatestConversationByChatPropertyClient(chatId, propertyId, clientId) {
  return prisma.conversation.findFirst({
    where: {
      telegram_chat: String(chatId),
      property_id: propertyId,
      client_id: clientId,
    },
    orderBy: { last_interaction_at: 'desc'},
  });
}

// Marks conversation expired.
async function markConversationExpired(conversationId, previousState = {}) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: {
      workflow_state: buildExpiredWorkflowState(previousState),
      last_interaction_at: new Date(),
    },
  });
}

// Returns or create active conversation.
async function getOrCreateActiveConversation({
  chatId,
  propertyId,
  clientId,
  language,
  appointmentId = null,
}) {
  const normalizedLanguage = normalizeTelegramLanguage(language, TELEGRAM_DEFAULT_LANGUAGE);
  const existing = await getLatestConversationByChatPropertyClient(chatId, propertyId, clientId);

  if (!existing) {
    return createConversation({
      chatId,
      propertyId,
      clientId,
      language: normalizedLanguage,
      appointmentId,
    });
  }

  const state = normalizeWorkflowState(existing.workflow_state);
  const step = state.step || null;

  if (isConversationExpired(existing.last_interaction_at)) {
    await markConversationExpired(existing.id, state);

    return createConversation({
      chatId,
      propertyId,
      clientId,
      language: normalizedLanguage,
      appointmentId,
    });
  }

  if (isConversationFinalStep(step)) {
    return createConversation({
      chatId,
      propertyId,
      clientId,
      language: normalizedLanguage,
      appointmentId,
    });
  }

  if (state.language !== normalizedLanguage) {
    return updateConversationState(existing.id, {
      ...state,
      language: normalizedLanguage,
    });
  }

  return existing;
}

// Updates conversation state.
async function updateConversationState(conversationId, workflowState) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: {
      workflow_state: workflowState,
      last_interaction_at: new Date(),
    },
  });
}

// Touches conversation.
async function touchConversation(conversationId) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: { last_interaction_at: new Date() },
  });
}

// ================= EMAIL / CALENDAR / N8N PAYLOAD HELPERS =================

function firstNonEmptyString(...values) {
  for (const value of values) {
    const normalized = String(value || '').trim();
    if (normalized) return normalized;
  }
  
  return '';
}

// Normalizes calendar id.
function normalizeCalendarId(value, options = {}) {
  const { allowEmail = false } = options;

  const normalized = String(value || '').trim();

  if (!normalized) return '';
  if (normalized.toLowerCase() === 'primary') return 'primary';
  if (normalized.includes('@') && !allowEmail) return '';

  return normalized;
}

// Resolves agent calendar id.
function resolveAgentCalendarId(property) {
  return (
    firstNonEmptyString(
      normalizeCalendarId(property?.agent?.google_calendar_id),
      normalizeCalendarId(process.env.N8N_GOOGLE_CALENDAR_ID, { allowEmail: true })
    ) || 'primary'
  );
}

// Detects calendar action from event.
function detectCalendarActionFromEvent(event) {
  const normalized = String(event || '').trim().toLowerCase();

  if (normalized === 'appointment_cancelled') return 'DELETE';
  if (normalized === 'appointment_rescheduled') return 'UPDATE';

  return 'CREATE';
}

// Normalizes meet code.
function normalizeMeetCode(value) {
  const raw = String(value || '').trim().toLowerCase();

  if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(raw)) return raw;
  return '';
}

// Handles extract meet code from link.
function extractMeetCodeFromLink(link) {
  const normalized = String(link || '').trim();
  if (!normalized) return '';

  const match = normalized.match(/\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[/?#]|$)/i);
  return match ? String(match[1]).toLowerCase() : '';
}

// Finds meet link in object.
function findMeetLinkInObject(value) {
  if (!value || typeof value !== 'object') return '';

  if (Array.isArray(value)) {
    for (const item of value) {
      const link = findMeetLinkInObject(item);
      if (link) return link;
    }

    return '';
  }

  const direct = firstNonEmptyString(
    value.meetLink,
    value.hangoutLink,
    value.meetingLink
  );

  if (direct) return direct;

  const conference = value.conferenceData;

  if (conference && Array.isArray(conference.entryPoints)) {
    for (const entry of conference.entryPoints) {
      const entryType = String(entry?.entryPointType || '').toLowerCase();
      const uri = String(entry?.uri || '').trim();

      if (entryType === 'video' && uri) return uri;
    }
  }

  for (const nested of Object.values(value)) {
    const link = findMeetLinkInObject(nested);

    if (link) return link;
  }

  return '';
}

// Handles extract meet info from side effects result.
function extractMeetInfoFromSideEffectsResult(sideEffectsResult) {
  const responseText = String(sideEffectsResult?.responseText || '').trim();

  if (!responseText) return null;

  try {
    const parsed = JSON.parse(responseText);
    const link = findMeetLinkInObject(parsed);

    if (!link) return null;

    return {
      link,
      code: extractMeetCodeFromLink(link),
    };
  } 
  catch { return null;}
}

// Handles sync appointment google event.
async function syncAppointmentGoogleEvent(appointmentId, payload = {}) {
  const googleEventIdRaw = typeof payload === 'string' 
    ? payload 
    : payload?.google_event_id||payload?.googleEventId;

  const meetLinkRaw = typeof payload === 'string' 
    ? '' 
    : payload?.meet_link||payload?.meetLink||'';

  const meetCodeRaw = typeof payload === 'string' 
    ? '' 
    : payload?.meet_code||payload?.meetCode||'';

  const normalizedEventId = typeof googleEventIdRaw === 'string' && googleEventIdRaw.trim() 
    ? googleEventIdRaw.trim()
    : null;

  const normalizedMeetLink = typeof meetLinkRaw === 'string' && meetLinkRaw.trim()
    ? meetLinkRaw.trim()
    : null;

  const normalizedMeetCode = normalizeMeetCode(meetCodeRaw) || extractMeetCodeFromLink(normalizedMeetLink) || null;

  return prisma.appointment.update({
    where: { id: appointmentId },
    data: {
      google_event_id: normalizedEventId,
      meet_link: normalizedMeetLink,
      meet_code: normalizedMeetCode,
    },
  });
}

// Handles attach google event id.
async function attachGoogleEventId(appointmentId, payload = {}) {
  if (!appointmentId) { throw ApiError.badRequest('Missing required field: appointmentId');}

  const googleEventId = typeof (payload?.google_event_id || payload?.googleEventId || '') === 'string'
    ? (payload.google_event_id || payload.googleEventId || '').trim()
    : '';

  const meetLink = typeof (payload?.meet_link || payload?.meetLink || '') === 'string'
    ? (payload.meet_link || payload.meetLink || '').trim()
    : '';

  const meetCode = typeof (payload?.meet_code || payload?.meetCode || '') === 'string'
    ? (payload.meet_code || payload.meetCode || '').trim()
    : '';

  if (!googleEventId && !meetLink && !meetCode) { throw ApiError.badRequest('Missing required field: google_event_id (or meet_link / meet_code)');}

  return syncAppointmentGoogleEvent(appointmentId, {
    google_event_id: googleEventId || null,
    meet_link: meetLink || null,
    meet_code: meetCode || null,
  });
}

// Builds calendar description.
function buildCalendarDescription({
  event,
  appointment,
  property,
  client,
  notes,
}) {
  const actionMap = {
    appointment_created: 'created',
    appointment_rescheduled: 'rescheduled',
    appointment_cancelled: 'cancelled',
  };

  const action = actionMap[event] || 'updated';

  const lines = [
    `Appointment ${action} by Telegram booking flow`,
    `Appointment ID: ${appointment.id}`,
  ];

  if (client) {
    lines.push(
      `Client: ${
        [client.first_name, client.last_name].filter(Boolean).join(' ') ||
        client.email ||
        client.id
      }`
    );

    if (client.email) {
      lines.push(`Client Email: ${client.email}`);
    }
  }

  if (property?.title) lines.push(`Property: ${property.title}`);
  if (property?.address) lines.push(`Address: ${property.address}`);
  if (notes) lines.push(`Notes: ${notes}`);

  return lines.join('\n');
}

// Returns appointment email meta.
function getAppointmentEmailMeta(event) {
  if (event === 'appointment_created') {
    return {
      key: 'scheduled',
      agentPrefix: 'New property visit scheduled',
      clientPrefix: 'Visit confirmed',
      agentHeadline: 'A new visit has been scheduled',
      clientHeadline: 'Your visit is confirmed',
      startLabel: 'Start',
      endLabel: 'End',
      badgeText: 'Scheduled',
    };
  }

  if (event === 'appointment_rescheduled') {
    return {
      key: 'rescheduled',
      agentPrefix: 'Property visit rescheduled',
      clientPrefix: 'Visit rescheduled',
      agentHeadline: 'A visit has been rescheduled',
      clientHeadline: 'Your visit has been rescheduled',
      startLabel: 'New Start',
      endLabel: 'New End',
      badgeText: 'Rescheduled',
    };
  }

  if (event === 'appointment_cancelled') {
    return {
      key: 'cancelled',
      agentPrefix: 'Property visit cancelled',
      clientPrefix: 'Visit cancelled',
      agentHeadline: 'A visit has been cancelled',
      clientHeadline: 'Your visit has been cancelled',
      startLabel: 'Previous Start',
      endLabel: 'Previous End',
      badgeText: 'Cancelled',
    };
  }

  return {
    key: 'updated',
    agentPrefix: 'Property visit updated',
    clientPrefix: 'Visit updated',
    agentHeadline: 'A visit has been updated',
    clientHeadline: 'Your visit has been updated',
    startLabel: 'Start',
    endLabel: 'End',
    badgeText: 'Updated',
  };
}

// Escapes html.
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Formats email date time.
function formatEmailDateTime(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const datePart = date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const timePart = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${datePart} at ${timePart}`;
}

// Formats email date.
function formatEmailDate(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Formats email time.
function formatEmailTime(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Builds client feedback url.
function buildClientFeedbackUrl({ appointment, property }) {
  const baseUrl = String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) return '';

  const query = new URLSearchParams();

  if (appointment?.id) query.set('appointmentId', String(appointment.id));
  if (property?.id) query.set('propertyId', String(property.id));

  const qs = query.toString();

  return `${baseUrl}/client-portal/dashboard${qs ? `?${qs}` : ''}#feedback`;
}

// Builds appointment email links.
function buildAppointmentEmailLinks({ appointment, property, calendarId = '' }) {
  const resolvedCalendarId = firstNonEmptyString(
    calendarId,
    property?.agent?.google_calendar_id,
    'primary'
  );

  const googleEventId = firstNonEmptyString(appointment?.google_event_id, appointment?.googleEventId);
  const calendarLink = googleEventId ? buildGoogleCalendarEventLink(googleEventId, resolvedCalendarId) : '';

  const meetCode = normalizeMeetCode(
    firstNonEmptyString(
      appointment?.meet_code,
      appointment?.meetCode,
      extractMeetCodeFromLink(firstNonEmptyString(appointment?.meet_link, appointment?.meetLink))
    )
  );

  const meetLink = firstNonEmptyString(
    appointment?.meet_link,
    appointment?.meetLink,
    meetCode ? `https://meet.google.com/${meetCode}` : ''
  );

  const location = firstNonEmptyString(property?.address, appointment?.location);
  const mapLink = location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
    : '';

  return {
    calendarId: resolvedCalendarId,
    googleEventId,
    calendarLink,
    meetCode,
    meetLink,
    mapLink,
  };
}

// Builds appointment email subject.
function buildAppointmentEmailSubject({
  event,
  propertyTitle,
  recipientType = 'agent',
}) {
  const meta = getAppointmentEmailMeta(event);
  const safeTitle = propertyTitle || 'Property';
  const prefix = recipientType === 'client' ? meta.clientPrefix : meta.agentPrefix;

  return `${prefix} - ${safeTitle}`;
}

// Builds appointment email text.
function buildAppointmentEmailText({
  event,
  appointment,
  property,
  client,
  notes,
  calendarId = '',
  recipientType = 'agent',
}) {
  const meta = getAppointmentEmailMeta(event);

  const start = formatEmailDateTime(appointment?.start_time);
  const end = formatEmailDateTime(appointment?.end_time);

  const scheduleDate = formatEmailDate(appointment?.start_time) || '-';
  const scheduleStart = formatEmailTime(appointment?.start_time) || '--:--';
  const scheduleEnd = formatEmailTime(appointment?.end_time) || '--:--';

  const propertyTitle = property?.title || 'Property';
  const clientName = [client?.first_name, client?.last_name].filter(Boolean).join(' ') || 'Client';
  const clientEmail = client?.email || null;
  const clientPhone = client?.phone || 'Not provided';

  const feedbackUrl = buildClientFeedbackUrl({ appointment, property });
  const links = buildAppointmentEmailLinks({ appointment, property, calendarId });

  const intro = recipientType === 'client'
    ? meta.clientHeadline
    : meta.agentHeadline;

  const lines = [
    `${intro}.`,
    '',
    `Property: ${propertyTitle}`,
    property?.address ? `Address: ${property.address}` : null,
    `Scheduled Date: ${scheduleDate}`,
    `Scheduled Time: ${scheduleStart} - ${scheduleEnd}`,
    recipientType === 'agent' ? `Client: ${clientName}` : null,
    recipientType === 'agent' && clientEmail ? `Client Email: ${clientEmail}` : null,
    recipientType === 'agent' ? `Client Phone: ${clientPhone}` : null,
    `${meta.startLabel}: ${start || '-'}`,
    `${meta.endLabel}: ${end || '-'}`,
    notes ? `Note: ${notes}` : null,
  ];

  lines.push(
    '',
    'Visit Details & Links:',
    `Google Meet Link: ${links.meetLink || 'Not available'}`,
    `Google Meet Code: ${links.meetCode || 'Not available'}`,
    `Google Calendar: ${links.calendarLink || 'Not available'}`,
    `Property Map: ${links.mapLink || 'Not available'}`
  );

  if (recipientType === 'client') {
    lines.push(
      '',
      'Feedback Zone:',
      'After your visit, please share your feedback about the property and the agent.'
    );

    if (feedbackUrl) { lines.push(`Feedback link: ${feedbackUrl}`); }
    lines.push('You can also reply directly to this email with your rating (1-5) and comment.');
  } else {
    lines.push(
      '',
      'Agent Action:',
      'Review client contact details and join the meeting 5 minutes before the scheduled start.'
    );
  }

  lines.push('', 'Hestia Estate');

  return lines.filter(Boolean).join('\n');
}

// Builds appointment email html.
function buildAppointmentEmailHtml({
  event,
  appointment,
  property,
  client,
  notes,
  calendarId = '',
  recipientType = 'agent',
}) {
  const meta = getAppointmentEmailMeta(event);

  const start = formatEmailDateTime(appointment?.start_time) || '-';
  const end = formatEmailDateTime(appointment?.end_time) || '-';

  const scheduleDate = formatEmailDate(appointment?.start_time) || '-';
  const scheduleStart = formatEmailTime(appointment?.start_time) || '--:--';
  const scheduleEnd = formatEmailTime(appointment?.end_time) || '--:--';

  const propertyTitle = property?.title || 'Property';
  const propertyAddress = property?.address || '-';

  const clientName = [client?.first_name, client?.last_name].filter(Boolean).join(' ') || 'Client';

  const clientEmail = client?.email || '-';
  const clientPhone = client?.phone || 'Not provided';

  const headline = recipientType === 'client'
    ? meta.clientHeadline
    : meta.agentHeadline;

  const feedbackUrl = buildClientFeedbackUrl({ appointment, property });
  const links = buildAppointmentEmailLinks({ appointment, property, calendarId });

  const clientRows = recipientType === 'agent'
    ? `
      <tr>
        <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
          <strong style="color:#2d2b28;">Client:</strong> ${escapeHtml(clientName)}
        </td>
      </tr>
      <tr>
        <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
          <strong style="color:#2d2b28;">Client Email:</strong> ${
            clientEmail && clientEmail !== '-'
              ? `<a href="mailto:${escapeHtml(clientEmail)}" style="color:#2f6b3b;text-decoration:underline;">${escapeHtml(clientEmail)}</a>`
              : '-'
          }
        </td>
      </tr>
      <tr>
        <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
          <strong style="color:#2d2b28;">Client Phone:</strong> ${escapeHtml(clientPhone)}
        </td>
      </tr>
    `
    : '';

  const noteBlock = notes
    ? `
      <tr>
        <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
          <strong style="color:#2d2b28;">Note:</strong> ${escapeHtml(notes)}
        </td>
      </tr>
    `
    : '';

  const feedbackBlock = recipientType === 'client'
    ? `
      <div style="margin-top:18px;border:1px solid #d8c6a5;background:linear-gradient(135deg, rgba(85,107,87,0.08), rgba(184,111,82,0.08));border-radius:14px;padding:14px 16px;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#6a645b;margin-bottom:8px;">Feedback Zone</div>
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#5e5b56;">
          After your visit, please share your feedback about the property and the agent.
        </div>
        ${
          feedbackUrl
            ? `<div style="margin-top:10px;"><a href="${escapeHtml(feedbackUrl)}" style="display:inline-block;padding:10px 14px;border-radius:10px;background:#2f6b3b;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;">Open Feedback Zone</a></div>`
            : ''
        }
      </div>
    `
    : '';

  const meetLinkRow = links.meetLink
    ? `<a href="${escapeHtml(links.meetLink)}" target="_blank" rel="noopener noreferrer" style="color:#2f6b3b;text-decoration:underline;">Open Google Meet</a>`
    : 'Not available';

  const calendarLinkRow = links.calendarLink
    ? `<a href="${escapeHtml(links.calendarLink)}" target="_blank" rel="noopener noreferrer" style="color:#2f6b3b;text-decoration:underline;">Open in Google Calendar</a>`
    : 'Not available';

  const mapLinkRow = links.mapLink
    ? `<a href="${escapeHtml(links.mapLink)}" target="_blank" rel="noopener noreferrer" style="color:#2f6b3b;text-decoration:underline;">Open in Google Maps</a>`
    : 'Not available';

  const recipientNote = recipientType === 'agent'
    ? 'Please review client contact details and join the meeting 5 minutes before start.'
    : 'Need to change this visit? Reply to this email or use the client portal to reschedule.';

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0;padding:0;background:#f7f3ec;">
      <tr><td align="center" style="padding:28px 14px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:680px;background:#ffffff;border:1px solid #d8c6a5;border-radius:20px;overflow:hidden;">
          <tr><td style="padding:0;">
            <div style="background:radial-gradient(circle at top left, rgba(85,107,87,0.22), transparent 60%), radial-gradient(circle at 85% 10%, rgba(184,111,82,0.20), transparent 56%), #f7f3ec; padding:24px 26px; border-bottom:1px solid #d8c6a5;">
              <div style="display:inline-block;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#6a645b;padding:6px 12px;border:1px solid #d8c6a5;border-radius:999px;background:#ffffff;">Hestia Estate</div>
              <h1 style="margin:14px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.15;color:#2b2a28;font-weight:700;">${escapeHtml(headline)}</h1>
              <p style="margin:10px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#6a645b;">${escapeHtml(recipientNote)}</p>
            </div>
          </td></tr>
          <tr><td style="padding:24px 26px;">
            <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#fff5e8;color:#9a5b25;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(meta.badgeText)}</div>
            <div style="margin-top:14px;border:1px solid #d8c6a5;background:linear-gradient(135deg, rgba(85,107,87,0.08), rgba(184,111,82,0.08));border-radius:14px;padding:14px 16px;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Scheduled Date:</strong> ${escapeHtml(scheduleDate)}</div>
              <div style="margin-top:6px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Scheduled Time:</strong> ${escapeHtml(scheduleStart)} - ${escapeHtml(scheduleEnd)}</div>
            </div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:14px;">
              <tr>
                <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
                  <strong style="color:#2d2b28;">Property:</strong> ${escapeHtml(propertyTitle)}
                </td>
              </tr>
              <tr>
                <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
                  <strong style="color:#2d2b28;">Address:</strong> ${escapeHtml(propertyAddress)}
                </td>
              </tr>
              ${clientRows}
              <tr>
                <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
                  <strong style="color:#2d2b28;">${escapeHtml(meta.startLabel)}:</strong> ${escapeHtml(start)}
                </td>
              </tr>
              <tr>
                <td style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5e5b56;">
                  <strong style="color:#2d2b28;">${escapeHtml(meta.endLabel)}:</strong> ${escapeHtml(end)}
                </td>
              </tr>
              ${noteBlock}
            </table>
            <div style="margin-top:14px;border:1px solid #d8c6a5;background:linear-gradient(135deg, rgba(85,107,87,0.08), rgba(184,111,82,0.08));border-radius:14px;padding:14px 16px;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#6a645b;margin-bottom:6px;">Visit Details & Links</div>
              <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Google Meet Link:</strong> ${meetLinkRow}</div>
              <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Google Meet Code:</strong> ${escapeHtml(links.meetCode || 'Not available')}</div>
              <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Google Calendar:</strong> ${calendarLinkRow}</div>
              <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;"><strong style="color:#2d2b28;">Property Map:</strong> ${mapLinkRow}</div>
            </div>
            ${feedbackBlock}
            <div style="margin-top:20px;padding-top:14px;border-top:1px solid #efe4d2;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6a645b;">Hestia Estate - Premium Real Estate Experience</div>
          </td></tr>
        </table>
      </td></tr>
    </table>
  `;
}

// Builds agent email subject.
function buildAgentEmailSubject(event, propertyTitle) {
  return buildAppointmentEmailSubject({
    event,
    propertyTitle,
    recipientType: 'agent',
  });
}

// Builds client email subject.
function buildClientEmailSubject(event, propertyTitle) {
  return buildAppointmentEmailSubject({
    event,
    propertyTitle,
    recipientType: 'client',
  });
}

// Builds agent email text.
function buildAgentEmailText(args) {
  return buildAppointmentEmailText({
    ...args,
    recipientType: 'agent',
  });
}

// Builds agent email html.
function buildAgentEmailHtml(args) {
  return buildAppointmentEmailHtml({
    ...args,
    recipientType: 'agent',
  });
}

// Builds client email text.
function buildClientEmailText(args) {
  return buildAppointmentEmailText({
    ...args,
    recipientType: 'client',
  });
}

// Builds client email html.
function buildClientEmailHtml(args) {
  return buildAppointmentEmailHtml({
    ...args,
    recipientType: 'client',
  });
}

// Handles trigger appointment side effects.
async function triggerAppointmentSideEffects({
  appointment,
  property,
  clientId,
  client = null,
  event = 'appointment_created',
  sideEffectsOptions = {},
}) {
  if (!N8N_SIDE_EFFECTS_WEBHOOK_URL) {
    return {
      ok: true,
      skipped: true,
      reason: 'missing_webhook_url',
      hint: 'Set N8N_SIDE_EFFECTS_WEBHOOK_URL or N8N_WEBHOOK_BASE_URL or NGROK_URL.',
    };
  }

  let resolvedClient = client || null;

  if (!resolvedClient && clientId) {
    resolvedClient = await getClientById(clientId);}

  if (!resolvedClient && appointment?.client_id) {
    resolvedClient = await getClientById(appointment.client_id);}

  const notes = parseAppointmentNotes(appointment?.notes).clientNote || null;

  const clientFirstName = firstNonEmptyString(
    resolvedClient?.first_name,
    appointment?.client?.first_name,
    appointment?.clientFirstName,
    appointment?.client_first_name
  );

  const clientLastName = firstNonEmptyString(
    resolvedClient?.last_name,
    appointment?.client?.last_name,
    appointment?.clientLastName,
    appointment?.client_last_name
  );

  const clientName = firstNonEmptyString(
    [clientFirstName, clientLastName].filter(Boolean).join(' ').trim(),
    resolvedClient?.email,
    appointment?.client?.email,
    'Client'
  );

  const clientPhone = firstNonEmptyString(
    resolvedClient?.phone,
    appointment?.client?.phone,
    appointment?.clientPhone,
    appointment?.client_phone
  );

  const feedbackUrl = buildClientFeedbackUrl({ appointment, property });
  const agentEmail = firstNonEmptyString( property?.agent?.email, appointment?.agent?.email, appointment?.agentEmail, appointment?.agent_email) || '';
  let clientEmail = firstNonEmptyString( resolvedClient?.email, appointment?.client?.email, appointment?.clientEmail, appointment?.client_email) || '';

  if ( clientEmail && agentEmail && clientEmail.trim().toLowerCase() === agentEmail.trim().toLowerCase()) { 
    clientEmail = '';}

  const calendarId = resolveAgentCalendarId(property);
  const appointmentLinks = buildAppointmentEmailLinks({ appointment, property, calendarId });
  const emailSubject = buildAgentEmailSubject(event, property.title);

  const emailText = buildAgentEmailText({
    event,
    appointment,
    property,
    client: resolvedClient,
    notes,
    calendarId,
  });

  const emailHtml = buildAgentEmailHtml({
    event,
    appointment,
    property,
    client: resolvedClient,
    notes,
    calendarId,
  });

  const clientEmailSubject = buildClientEmailSubject(event, property.title);

  const clientEmailText = buildClientEmailText({
    event,
    appointment,
    property,
    client: resolvedClient,
    notes,
    calendarId,
  });

  const clientEmailHtml = buildClientEmailHtml({
    event,
    appointment,
    property,
    client: resolvedClient,
    notes,
    calendarId,
  });
  const calendarAction = detectCalendarActionFromEvent(event);
  const agentWorkingDays = normalizeWorkingDays(property?.agent?.working_days);

  const agentWorkingHoursStart = normalizeWorkingHour(property?.agent?.working_hours_start, '09:00');
  const agentWorkingHoursEnd = normalizeWorkingHour(property?.agent?.working_hours_end, '18:00');
  const agentTimeZone = firstNonEmptyString(property?.agent?.timezone, BOOKING_TIMEZONE);

  const attendees = Array.from(
    new Set([agentEmail, clientEmail]
      .map((value) => String(value || '').trim())
      .filter(Boolean)
    )
  );

  const startTimeIso = appointment.start_time ? new Date(appointment.start_time).toISOString() : '';
  const endTimeIso = appointment.end_time ? new Date(appointment.end_time).toISOString() : '';

  const createGoogleMeet = sideEffectsOptions.createGoogleMeet !== false;

  const preferredMeetStartTime = firstNonEmptyString( sideEffectsOptions.preferredMeetStartTime);
  const preferredMeetEndTime = firstNonEmptyString( sideEffectsOptions.preferredMeetEndTime);
  const meetSelectionSource = firstNonEmptyString( sideEffectsOptions.meetSelectionSource);

  const description = buildCalendarDescription({
    event,
    appointment,
    property,
    client: resolvedClient,
    notes,
  });

  const summary = `Property Visit - ${property.title || 'Property'}`;

  const payload = {
    event,
    calendarAction,

    appointmentId: appointment.id,
    propertyId: property.id,
    clientId,

    googleEventId: appointment.google_event_id || '',
    meetLink: appointmentLinks.meetLink || '',
    meetCode: appointmentLinks.meetCode || '',
    calendarLink: appointmentLinks.calendarLink || '',
    mapLink: appointmentLinks.mapLink || '',

    agentEmail,
    clientEmail,
    clientFirstName,
    clientLastName,
    clientName,
    clientPhone,

    feedbackUrl,

    agentWorkingDays,
    agentWorkingHoursStart,
    agentWorkingHoursEnd,
    agentTimeZone,

    attendees,
    calendarId,

    summary,
    description,
    location: property.address || '',

    startTime: startTimeIso,
    endTime: endTimeIso,
    timeZone: BOOKING_TIMEZONE,

    sendUpdates: 'all',

    createGoogleMeet,
    preferredMeetStartTime,
    preferredMeetEndTime,
    meetSelectionSource,

    emailSubject,
    emailText,
    emailHtml,

    clientEmailSubject,
    clientEmailText,
    clientEmailHtml,

    visit: {
      event,
      appointmentId: appointment.id,
      propertyId: property.id,
      clientId,
      schedule: {
        startTime: startTimeIso,
        endTime: endTimeIso,
        displayDate: formatEmailDate(appointment?.start_time) || '-',
        displayStartTime: formatEmailTime(appointment?.start_time) || '--:--',
        displayEndTime: formatEmailTime(appointment?.end_time) || '--:--',
        timeZone: BOOKING_TIMEZONE,
      },
      property: {
        title: property?.title || 'Property',
        address: property?.address || '',
      },
      links: {
        googleEventId: appointment.google_event_id || '',
        meetLink: appointmentLinks.meetLink || '',
        meetCode: appointmentLinks.meetCode || '',
        calendarLink: appointmentLinks.calendarLink || '',
        mapLink: appointmentLinks.mapLink || '',
      },
    },

    recipients: {
      agent: {
        email: agentEmail,
        subject: emailSubject,
        text: emailText,
        html: emailHtml,
      },
      client: {
        email: clientEmail,
        firstName: clientFirstName,
        lastName: clientLastName,
        name: clientName,
        phone: clientPhone,
        feedbackUrl,
        subject: clientEmailSubject,
        text: clientEmailText,
        html: clientEmailHtml,
      },
    },

    calendar: {
      action: calendarAction,
      calendarId,
      eventId: appointment.google_event_id || '',
      start: startTimeIso,
      end: endTimeIso,
      summary,
      description,
      location: property.address || '',
      clientEmail,
      agentEmail,
      attendees,
      sendUpdates: 'all',
      timeZone: BOOKING_TIMEZONE,
      agentWorkingDays,
      agentWorkingHoursStart,
      agentWorkingHoursEnd,
      agentTimeZone,
      createGoogleMeet,
      preferredMeetStartTime,
      preferredMeetEndTime,
      meetSelectionSource,
    },

    notification: {
      agentEmail,
      subject: emailSubject,
      text: emailText,
      html: emailHtml,

      clientEmail,
      clientFirstName,
      clientLastName,
      clientName,
      clientPhone,
      feedbackUrl,

      clientSubject: clientEmailSubject,
      clientText: clientEmailText,
      clientHtml: clientEmailHtml,

      agent: {
        email: agentEmail,
        subject: emailSubject,
        text: emailText,
        html: emailHtml,
      },
      client: {
        email: clientEmail,
        firstName: clientFirstName,
        lastName: clientLastName,
        name: clientName,
        phone: clientPhone,
        feedbackUrl,
        subject: clientEmailSubject,
        text: clientEmailText,
        html: clientEmailHtml,
      },
    },
  };

  try {
    const response = await fetch(N8N_SIDE_EFFECTS_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const text = await response.text().catch(() => '');

    return {
      ok: response.ok,
      status: response.status,
      responseText: text,
      webhookUrl: N8N_SIDE_EFFECTS_WEBHOOK_URL,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown side effects error',
      webhookUrl: N8N_SIDE_EFFECTS_WEBHOOK_URL,
    };
  }
}

// ================= REMINDERS =================

function buildGoogleCalendarEventLink(eventId, calendarId = 'primary') {
  const safeEventId = String(eventId || '').trim();
  const safeCalendarId = String(calendarId || '').trim();

  if (!safeEventId || !safeCalendarId) return '';

  const token = Buffer.from(`${safeEventId} ${safeCalendarId}`, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  return `https://www.google.com/calendar/event?eid=${token}`;
}

// Maps appointment to reminder candidate.
function mapAppointmentToReminderCandidate(appointment) {

  const clientFullName = [appointment?.client?.first_name, appointment?.client?.last_name].filter(Boolean).join(' ').trim();
  const googleEventId = String(appointment?.google_event_id || '').trim();
  const calendarId = firstNonEmptyString( appointment?.agent?.google_calendar_id, 'primary');
  const calendarLink = buildGoogleCalendarEventLink(googleEventId, calendarId);
  const feedbackUrl = buildClientFeedbackUrl({appointment, property: appointment?.property});

  return {
    appointment_id: appointment.id,
    start_time: appointment.start_time ? new Date(appointment.start_time).toISOString() : null,
    end_time: appointment.end_time ? new Date(appointment.end_time).toISOString() : null,
    client_name: clientFullName || 'Client',
    client_email: appointment?.client?.email || null,
    client_phone: appointment?.client?.phone || null,
    agent_email: appointment?.agent?.email || null,
    property_title: appointment?.property?.title || null,
    property_address: appointment?.property?.address || null,
    google_event_id: googleEventId || null,
    calendar_link: calendarLink || null,
    meet_link: firstNonEmptyString( appointment?.meet_link, appointment?.meetLink) || null,
    meet_code:
      normalizeMeetCode( firstNonEmptyString(appointment?.meet_code, appointment?.meetCode)) ||
      extractMeetCodeFromLink( firstNonEmptyString(appointment?.meet_link, appointment?.meetLink)) ||
      null,
    feedback_url: feedbackUrl || null,
  };
}

// Resolves reminder config.
function resolveReminderConfig(hoursBefore) {
  const normalizedHours = Number(hoursBefore);
  const reminderConfig = REMINDER_CONFIG_BY_HOURS[normalizedHours];

  if (!reminderConfig) {throw ApiError.badRequest('Unsupported reminder window');}
  return reminderConfig;
}

// Builds reminder window.
function buildReminderWindow(referenceTime, minutesBefore) {
  return {
    lowerBound: addMinutes(referenceTime, minutesBefore - REMINDER_WINDOW_TOLERANCE_MINUTES),
    upperBound: addMinutes(referenceTime, minutesBefore + REMINDER_WINDOW_TOLERANCE_MINUTES),
  };
}

// Returns due reminder candidates.
async function getDueReminderCandidates({ hoursBefore, referenceTime = new Date() }) {
  const { minutesBefore, sentField } = resolveReminderConfig(hoursBefore);

  const now = new Date(referenceTime);
  const { lowerBound, upperBound } = buildReminderWindow(now, minutesBefore);

  const appointments = await prisma.appointment.findMany({
    where: {
      status: { in: ['SCHEDULED', 'CONFIRMED'] },
      [sentField]: false,
      start_time: {
        gte: lowerBound,
        lte: upperBound,
      },
    },
    include: {
      client: {
        select: {
          first_name: true,
          last_name: true,
          email: true,
          phone: true,
        },
      },
      agent: {
        select: {
          email: true,
          google_calendar_id: true,
        },
      },
      property: {
        select: {
          id: true,
          title: true,
          address: true,
        },
      },
    },
    orderBy: {start_time: 'asc'},
  });

  return appointments.map(mapAppointmentToReminderCandidate);
}

// Returns due24h reminder candidates.
async function getDue24hReminderCandidates(referenceTime = new Date()) {
  return getDueReminderCandidates( {hoursBefore: 24, referenceTime} );
}

// Returns due12h reminder candidates.
async function getDue12hReminderCandidates(referenceTime = new Date()) {
  return getDueReminderCandidates({hoursBefore: 12, referenceTime} );
}

// Marks reminder sent.
async function markReminderSent(appointmentId, hoursBefore) {
  if (!appointmentId) { throw ApiError.badRequest('Missing required field: appointmentId');}

  const { sentField } = resolveReminderConfig(hoursBefore);

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: { id: true },
  });

  if (!appointment) { throw ApiError.notFound('Appointment not found');}

  return prisma.appointment.update({
    where: { id: appointmentId },
    data: { [sentField]: true},
    select: {
      id: true,
      [sentField]: true,
      updated_at: true,
    },
  });
}

// Marks reminder24h sent.
async function markReminder24hSent(appointmentId) {
  return markReminderSent(appointmentId, 24);
}

// Marks reminder12h sent.
async function markReminder12hSent(appointmentId) {
  return markReminderSent(appointmentId, 12);
}

// ================= USER-FACING PROMPTS =================

function buildCurrentAppointmentLabel(appointment, language) {
  if (!appointment?.start_time) {
    if (language === 'fr') return 'Heure inconnue';
    if (language === 'ar') return 'وقت غير معروف';
    return 'Unknown time';
  }

  return `${formatDisplayDateLocalized(new Date(appointment.start_time), language)} ${
    language === 'fr' ? 'à' : language === 'ar' ? 'الساعة' : 'at'
  } ${formatDisplayTimeLocalized(new Date(appointment.start_time), language)}`;
}

// Builds confirmation message.
function buildConfirmationMessage({
  language,
  mode,
  property,
  appointment = null,
  proposedStart = null,
  proposedEnd = null,
  note = null,
}) {
  const propertyTitle = property?.title || 'Property';

  if (mode === 'CANCEL') {
    const current = buildCurrentAppointmentLabel(appointment, language);

    if (language === 'fr') {
      return (
        `Confirmez-vous l’annulation de votre rendez-vous pour ${propertyTitle} ?\n` +
        `Rendez-vous actuel : ${current}\n\n` +
        `Répondez oui pour annuler ou non pour le garder.`
      );
    }

    if (language === 'ar') {
      return (
        `هل أنت متأكد من إلغاء موعدك لهذا العقار: ${propertyTitle}؟\n` +
        `الموعد الحالي: ${current}\n\n` +
        `أجب بنعم للإلغاء أو لا للإبقاء عليه.`
      );
    }

    return (
      `Are you sure you want to cancel your appointment for ${propertyTitle}?\n` +
      `Current appointment: ${current}\n\n` +
      `Reply yes to cancel or no to keep it.`
    );
  }

  const durationMinutes = Math.round((new Date(proposedEnd).getTime() - new Date(proposedStart).getTime()) / 60000);
  const dayLabel = formatDisplayDateLocalized(proposedStart, language);
  const timeLabel = formatDisplayTimeLocalized(proposedStart, language);

  if (mode === 'RESCHEDULE') {
    if (language === 'fr') {
      return (
        `Veuillez confirmer le nouveau rendez-vous :\n\n` +
        `Bien : ${propertyTitle}\n` +
        `Jour : ${dayLabel}\n` +
        `Heure : ${timeLabel}\n` +
        `Durée : ${durationMinutes} minutes\n\n` +
        `Répondez oui pour confirmer, non pour annuler, ou envoyez une correction.`
      );
    }

    if (language === 'ar') {
      return (
        `يرجى تأكيد الموعد الجديد:\n\n` +
        `العقار: ${propertyTitle}\n` +
        `اليوم: ${dayLabel}\n` +
        `الوقت: ${timeLabel}\n` +
        `المدة: ${durationMinutes} دقيقة\n\n` +
        `أجب بنعم للتأكيد، لا للإلغاء، أو أرسل تصحيحاً.`
      );
    }

    return (
      `Please confirm the new appointment time:\n\n` +
      `Property: ${propertyTitle}\n` +
      `Day: ${dayLabel}\n` +
      `Time: ${timeLabel}\n` +
      `Duration: ${durationMinutes} minutes\n\n` +
      `Reply yes to confirm, no to cancel, or send a corrected day/time.`
    );
  }

  if (language === 'fr') {
    let message =
      `Veuillez confirmer cette demande de visite :\n\n` +
      `Bien : ${propertyTitle}\n` +
      `Jour : ${dayLabel}\n` +
      `Heure : ${timeLabel}\n` +
      `Durée : ${durationMinutes} minutes`;

    if (note) message += `\nNote : ${note}`;

    message +=`\n\nRépondez oui pour confirmer, non pour annuler, ou envoyez une correction du jour/de l’heure/de la durée.`;
    return message;
  }

  if (language === 'ar') {
    let message =
      `يرجى تأكيد طلب الزيارة:\n\n` +
      `العقار: ${propertyTitle}\n` +
      `اليوم: ${dayLabel}\n` +
      `الوقت: ${timeLabel}\n` +
      `المدة: ${durationMinutes} دقيقة`;

    if (note) message += `\nملاحظة: ${note}`;

    message += `\n\nأجب بنعم للتأكيد، لا للإلغاء، أو أرسل تصحيحاً لليوم/الوقت/المدة.`;
    return message;
  }

  let message =
    `Please confirm this visit request:\n\n` +
    `Property: ${propertyTitle}\n` +
    `Day: ${dayLabel}\n` +
    `Time: ${timeLabel}\n` +
    `Duration: ${durationMinutes} minutes`;

  if (note) message += `\nNote: ${note}`;

  message +=`\n\nReply yes to confirm, no to cancel, or send a corrected day/time/duration.`;
  return message;
}

// Sends meet slot prompt.
async function sendMeetSlotPrompt(conversation, chatId, state = null) {
  const activeState = normalizeWorkflowState(state || conversation.workflow_state);
  const language = getWorkflowLanguage(activeState, TELEGRAM_DEFAULT_LANGUAGE);

  const meetSlotChoices = Array.isArray(activeState.meetSlotChoices) ? activeState.meetSlotChoices : [];
  const propertyTitle = activeState.propertyTitle || 'Property';

  let title;

  if (language === 'fr') {title = `Choisissez votre créneau Google Meet avant visite pour ${propertyTitle}.`;} 
  else if (language === 'ar') {title = `اختر وقت Google Meet قبل الزيارة لهذا العقار: ${propertyTitle}.`;} 
  else {title = `Choose your Google Meet pre-visit slot for ${propertyTitle}.`;}

  const prompt = formatNumberedChoices(`${title}\n${t(language, 'meetSlotHint')}`, meetSlotChoices);

  await sendAndLogBotMessage(conversation.id, chatId, prompt, { language });
}

// Sends meet opt in prompt.
async function sendMeetOptInPrompt(conversation, chatId, state = null) {
  const activeState = normalizeWorkflowState(state || conversation.workflow_state);
  const language = getWorkflowLanguage(activeState, TELEGRAM_DEFAULT_LANGUAGE);
  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askMeetOptIn'), { language });
}

// Handles ask for missing fields.
async function askForMissingFields(conversation, chatId, state) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);
  const missing = state.derived?.missingFields || [];

  const propertyId = state.slots?.propertyId || conversation.property_id;
  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingProperty'), {language});
    return;
  }

  const durationForAvailability = state.slots?.durationMinutes || DEFAULT_SLOT_DURATION_MINUTES;

  if (missing.includes('appointmentId')) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noUpcomingAppointment'), {language});
    return;
  }

  if (missing.includes('selectedDay')) {
    const dayChoices = await buildBookableDayChoicesForAgent(property.agent, language, {
      slotDurationMinutes: durationForAvailability,
      clientId: state.slots?.clientId || conversation.client_id || null,
      excludeAppointmentId: state.mode === 'RESCHEDULE' ? state.slots?.appointmentId : null,
    });

    if (!dayChoices.length) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noWorkingDays'), {language});
      return;
    }

    const nextState = computeDerivedState({
      ...state,
      availableDayChoices: dayChoices,
      availableTimeChoices: [],
      slots: {
        ...state.slots,
        selectedDay: null,
        selectedTime: null,
        durationMinutes: state.slots?.durationMinutes || null,
      },
    });

    await updateConversationState(conversation.id, nextState);

    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      buildAvailableDaysMessage(language, dayChoices),
      { language }
    );

    return;
  }

  if (missing.includes('selectedTime') && state.slots?.selectedDay) {
    const existingAppointments = await getExistingAppointmentsForAvailabilityOnDay({
      agentId: property.agent.id,
      clientId: state.slots?.clientId || conversation.client_id || null,
      selectedDate: new Date(state.slots.selectedDay),
      excludeAppointmentId: state.mode === 'RESCHEDULE' ? state.slots.appointmentId : null,
    });

    const availableSlots = calculateAvailableSlotsForDay({
      date: new Date(state.slots.selectedDay),
      workingHoursStart: property.agent.working_hours_start || '09:00',
      workingHoursEnd: property.agent.working_hours_end || '18:00',
      existingAppointments,
      slotDurationMinutes: durationForAvailability,
    });

    const timeChoices = buildTimeChoices(availableSlots, language);

    if (!timeChoices.length) {
      const resetState = computeDerivedState({
        ...state,
        availableTimeChoices: [],
        slots: {
          ...state.slots,
          selectedTime: null,
          durationMinutes: state.slots?.durationMinutes || null,
        },
      });

      await updateConversationState(conversation.id, resetState);
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'chooseAnotherSlot'), {language});

      return;
    }

    const nextState = computeDerivedState({
      ...state,
      availableTimeChoices: timeChoices,
      slots: {
        ...state.slots,
        selectedTime: null,
        durationMinutes: state.slots?.durationMinutes || null,
      },
    });

    await updateConversationState(conversation.id, nextState);

    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      buildAvailableTimesMessage(language, timeChoices),
      { language }
    );

    return;
  }

  if (missing.includes('durationMinutes')) {
    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      buildDurationChoicesMessage(language),
      { language }
    );
    return;
  }

  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askDayTime'), {
    language,
  });
}

// Handles ask for confirmation.
async function askForConfirmation({
  conversation,
  chatId,
  state,
  property,
  appointment = null,
  proposedStart = null,
  proposedEnd = null,
}) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const message = buildConfirmationMessage({
    language,
    mode: state.mode,
    property,
    appointment,
    proposedStart,
    proposedEnd,
    note: state.slots?.note || null,
  });

  const nextState = {
    ...state,
    step: 'awaiting_confirmation',
    pendingValidation: proposedStart && proposedEnd
      ? {
          proposedStart: proposedStart.toISOString(),
          proposedEnd: proposedEnd.toISOString(),
        }
      : null,
  };

  await updateConversationState(conversation.id, nextState);
  await sendAndLogBotMessage(conversation.id, chatId, message, { language });

  return {
    ok: true,
    action: 'awaiting_confirmation',
  };
}

// ================= VALIDATE AI STATE BEFORE EXECUTION =================

async function validateAndPrepareExecution({ conversation, chatId, state }) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const propertyId = state.slots.propertyId || conversation.property_id;
  const clientId = state.slots.clientId || conversation.client_id;

  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingProperty'), {language});

    return {
      ok: false,
      reason: 'property_or_agent_missing',
    };
  }

  if (state.mode === 'CANCEL') {
    const appointment = await prisma.appointment.findUnique({where: { id: state.slots.appointmentId }});

    if (!appointment || isCancelledAppointment(appointment) || isAppointmentAlreadyHappened(appointment)) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noUpcomingAppointment'), {language});

      return {
        ok: true,
        action: 'cancel_unavailable',
      };
    }

    if (isAppointmentWithin24Hours(appointment)) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'appointmentLocked24h'), {language});

      return {
        ok: true,
        action: 'cancel_blocked_under_24h',
      };
    }

    return askForConfirmation({
      conversation,
      chatId,
      state,
      property,
      appointment,
    });
  }

  const selectedDayIso = state.slots.selectedDay;
  const selectedTime = state.slots.selectedTime;

  let durationMinutes =
    state.slots.durationMinutes || DEFAULT_SLOT_DURATION_MINUTES;

  let existingAppointment = null;

  if (state.mode === 'RESCHEDULE') {
    existingAppointment = await prisma.appointment.findUnique({
      where: { id: state.slots.appointmentId },
    });

    if (
      !existingAppointment ||
      isCancelledAppointment(existingAppointment) ||
      isAppointmentAlreadyHappened(existingAppointment)
    ) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noUpcomingAppointment'), {
        language,
      });

      return {
        ok: true,
        action: 'reschedule_unavailable',
      };
    }

    if (isAppointmentWithin24Hours(existingAppointment)) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'appointmentLocked24h'), {
        language,
      });

      return {
        ok: true,
        action: 'reschedule_blocked_under_24h',
      };
    }

    if (!durationMinutes) {
      durationMinutes =
        Math.max(
          DEFAULT_SLOT_DURATION_MINUTES,
          Math.round(
            (new Date(existingAppointment.end_time).getTime() -
              new Date(existingAppointment.start_time).getTime()) /
              60000
          )
        ) || DEFAULT_SLOT_DURATION_MINUTES;
    }
  }

  const existingAppointments = await getExistingAppointmentsForAvailabilityOnDay({
    agentId: property.agent.id,
    clientId,
    selectedDate: new Date(selectedDayIso),
    excludeAppointmentId: state.mode === 'RESCHEDULE' ? state.slots.appointmentId : null,
  });

  const validation = validateRequestedSlot({
    selectedDayIso,
    timeString: selectedTime,
    durationMinutes,
    workingHoursStart: property.agent.working_hours_start || '09:00',
    workingHoursEnd: property.agent.working_hours_end || '18:00',
    existingAppointments,
  });

  if (!validation.ok) {
    const availableSlots = calculateAvailableSlotsForDay({
      date: new Date(selectedDayIso),
      workingHoursStart: property.agent.working_hours_start || '09:00',
      workingHoursEnd: property.agent.working_hours_end || '18:00',
      existingAppointments,
      slotDurationMinutes: durationMinutes || DEFAULT_SLOT_DURATION_MINUTES,
    });

    const timeChoices = buildTimeChoices(availableSlots, language);

    const resetState = computeDerivedState({
      ...state,
      step: 'ai_mode',
      availableTimeChoices: timeChoices,
      slots: {
        ...state.slots,
        selectedTime: null,
        durationMinutes: durationMinutes || DEFAULT_SLOT_DURATION_MINUTES,
      },
    });

    await updateConversationState(conversation.id, resetState);

    let message = `${getUnavailableMessage(language, validation.reason)}\n\n`;

    if (timeChoices.length) {
      message += buildAvailableTimesMessage(language, timeChoices, 'invalid');
    } else {
      message += t(language, 'chooseAnotherSlot');
    }

    await sendAndLogBotMessage(conversation.id, chatId, message, { language });

    return {
      ok: true,
      action: 'requested_time_not_available',
      availableTimeChoices: timeChoices,
    };
  }

  const preparedState = computeDerivedState({
    ...state,
    slots: {
      ...state.slots,
      durationMinutes,
    },
  });

  return askForConfirmation({
    conversation,
    chatId,
    state: preparedState,
    property,
    appointment: existingAppointment,
    proposedStart: validation.proposedStart,
    proposedEnd: validation.proposedEnd,
  });
}

// ================= FINAL APPOINTMENT ACTIONS =================

async function finalizeAppointmentBooking({
  conversation,
  chatId,
  state,
  property,
  clientId,
  proposedStart,
  proposedEnd,
  notes = null,
}) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);
  const propertyId = state.slots.propertyId || conversation.property_id;

  const appointment = await prisma.appointment.create({
    data: {
      agent_id: property.agent.id,
      client_id: clientId,
      property_id: propertyId,
      start_time: proposedStart,
      end_time: proposedEnd,
      notes,
    },
  });

  try {
    if (property.has_questionnaire) {
      const existingSubmission = await prisma.questionnaireSubmission.findFirst({
        where: {
          client_id: clientId,
          property_id: propertyId,
          appointment_id: null,
        },
        select: { id: true },
      });

      if (existingSubmission) {
        await prisma.questionnaireSubmission.update({
          where: { id: existingSubmission.id },
          data: { appointment_id: appointment.id },
        });
      }
    }
  } 
  catch (error) { console.error('[finalizeAppointmentBooking] Questionnaire link failed:', error);}

  const durationMinutes = Math.round( (proposedEnd.getTime() - proposedStart.getTime()) / 60000);

  const pendingMeetState = {
    ...state,
    step: 'awaiting_meet_opt_in',
    mode: 'BOOK',
    slots: {
      ...state.slots,
      appointmentId: appointment.id,
      note: notes || null,
    },
    appointmentId: appointment.id,
    bookedSlot: {
      startIso: proposedStart.toISOString(),
      endIso: proposedEnd.toISOString(),
      label: `${formatDisplayTimeLocalized(proposedStart, language)} - ${formatDisplayTimeLocalized(proposedEnd, language)}`,
    },
    meetSlotChoices: [],
    pendingSideEffectsEvent: 'appointment_created',
    propertyTitle: property.title || 'Property',
  };

  await updateConversationState(conversation.id, pendingMeetState);

  let confirmation =
    `${t(language, 'bookingConfirmed')}\n\n` +
    `Property: ${property.title || 'Property'}\n` +
    `Day: ${formatDisplayDateLocalized(proposedStart, language)}\n` +
    `Time: ${formatDisplayTimeLocalized(proposedStart, language)}\n` +
    `Duration: ${durationMinutes} minutes`;

  if (notes) confirmation += `\nNote: ${notes}`;

  await sendAndLogBotMessage(conversation.id, chatId, confirmation, { language });
  await sendMeetOptInPrompt({ ...conversation, workflow_state: pendingMeetState }, chatId, pendingMeetState);

  return {
    ok: true,
    action: 'awaiting_meet_opt_in',
    appointmentId: appointment.id,
    sideEffects: null,
  };
}

// Handles finalize appointment reschedule.
async function finalizeAppointmentReschedule({
  conversation,
  chatId,
  state,
  property,
  clientId,
  appointment,
  proposedStart,
  proposedEnd,
}) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const updatedAppointment = await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      start_time: proposedStart,
      end_time: proposedEnd,
      reminder_sent_24h: false,
      reminder_sent_12h: false,
      meet_link: null,
      meet_code: null,
    },
  });

  const durationMinutes = Math.round( (proposedEnd.getTime() - proposedStart.getTime()) / 60000);

  const pendingMeetState = {
    ...state,
    step: 'awaiting_meet_opt_in',
    mode: 'RESCHEDULE',
    slots: {
      ...state.slots,
      appointmentId: updatedAppointment.id,
      durationMinutes,
    },
    appointmentId: updatedAppointment.id,
    bookedSlot: {
      startIso: proposedStart.toISOString(),
      endIso: proposedEnd.toISOString(),
      label: `${formatDisplayTimeLocalized(proposedStart, language)} - ${formatDisplayTimeLocalized(proposedEnd, language)}`,
    },
    meetSlotChoices: [],
    pendingSideEffectsEvent: 'appointment_rescheduled',
    propertyTitle: property.title || 'Property',
    manageAction: 'rescheduled',
  };

  await updateConversationState(conversation.id, pendingMeetState);

  const confirmation =
    `${t(language, 'rescheduleConfirmed')}\n\n` +
    `Property: ${property.title || 'Property'}\n` +
    `Day: ${formatDisplayDateLocalized(proposedStart, language)}\n` +
    `Time: ${formatDisplayTimeLocalized(proposedStart, language)}\n` +
    `Duration: ${durationMinutes} minutes`;

  await sendAndLogBotMessage(conversation.id, chatId, confirmation, { language });
  await sendMeetOptInPrompt({ ...conversation, workflow_state: pendingMeetState }, chatId, pendingMeetState);

  return {
    ok: true,
    action: 'awaiting_meet_opt_in',
    appointmentId: updatedAppointment.id,
    sideEffects: null,
  };
}

// Handles finalize appointment cancellation.
async function finalizeAppointmentCancellation({
  conversation,
  chatId,
  state,
  property,
  clientId,
  appointment,
}) {
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const cancelledAppointment = await prisma.appointment.update({
    where: { id: appointment.id },
    data: { status: 'CANCELLED'},
  });

  const completedState = {
    ...state,
    step: 'completed',
    mode: 'CANCEL',
    slots: {
      ...state.slots,
      appointmentId: cancelledAppointment.id,
    },
    completedAction: 'appointment_cancelled',
  };

  await updateConversationState(conversation.id, completedState);

  const client = await getClientById(clientId);

  const sideEffectsResult = await triggerAppointmentSideEffects({
    appointment: cancelledAppointment,
    property,
    clientId,
    client,
    event: 'appointment_cancelled',
    sideEffectsOptions: { createGoogleMeet: false},
  });

  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'cancelConfirmed'), {language});

  if (!sideEffectsResult.ok) { console.error('Appointment cancellation side effects failed:', sideEffectsResult);}

  return {
    ok: true,
    action: 'appointment_cancelled',
    appointmentId: cancelledAppointment.id,
    sideEffects: sideEffectsResult,
  };
}

// Handles execute confirmed action.
async function executeConfirmedAction(message, conversation) {
  const chatId = message.chat.id;
  const state = normalizeWorkflowState(conversation.workflow_state);
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const propertyId = state.slots.propertyId || conversation.property_id;
  const clientId = state.slots.clientId || conversation.client_id;

  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingProperty'), {language});

    return {
      ok: false,
      reason: 'property_or_agent_missing',
    };
  }

  if (state.mode === 'CANCEL') {
    const appointment = await prisma.appointment.findUnique({where: { id: state.slots.appointmentId }});

    if (!appointment) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noUpcomingAppointment'), {language});

      return {
        ok: true,
        action: 'cancel_missing_appointment',
      };
    }

    return finalizeAppointmentCancellation({
      conversation,
      chatId,
      state,
      property,
      clientId,
      appointment,
    });
  }

  const pending = state.pendingValidation || null;

  if (!pending?.proposedStart || !pending?.proposedEnd) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'fallbackCouldNotParse'), {language});

    return {
      ok: true,
      action: 'missing_pending_validation',
    };
  }

  const proposedStart = new Date(pending.proposedStart);
  const proposedEnd = new Date(pending.proposedEnd);
  const durationMinutes = Math.max(
    5,
    Math.round((proposedEnd.getTime() - proposedStart.getTime()) / 60000)
  );
  const selectedTime = `${String(proposedStart.getHours()).padStart(2, '0')}:${String(proposedStart.getMinutes()).padStart(2, '0')}`;

  const currentAvailabilityAppointments = await getExistingAppointmentsForAvailabilityOnDay({
    agentId: property.agent.id,
    clientId,
    selectedDate: proposedStart,
    excludeAppointmentId: state.mode === 'RESCHEDULE' ? state.slots.appointmentId : null,
  });

  const currentValidation = validateRequestedSlot({
    selectedDayIso: proposedStart.toISOString(),
    timeString: selectedTime,
    durationMinutes,
    workingHoursStart: property.agent.working_hours_start || '09:00',
    workingHoursEnd: property.agent.working_hours_end || '18:00',
    existingAppointments: currentAvailabilityAppointments,
  });

  if (!currentValidation.ok) {
    const availableSlots = calculateAvailableSlotsForDay({
      date: proposedStart,
      workingHoursStart: property.agent.working_hours_start || '09:00',
      workingHoursEnd: property.agent.working_hours_end || '18:00',
      existingAppointments: currentAvailabilityAppointments,
      slotDurationMinutes: durationMinutes,
    });

    const timeChoices = buildTimeChoices(availableSlots, language);

    const resetState = computeDerivedState({
      ...state,
      step: 'ai_mode',
      pendingValidation: null,
      availableTimeChoices: timeChoices,
      slots: {
        ...state.slots,
        selectedDay: proposedStart.toISOString(),
        selectedTime: null,
        durationMinutes,
      },
    });

    await updateConversationState(conversation.id, resetState);

    let messageText = `${getUnavailableMessage(language, currentValidation.reason)}\n\n`;
    if (timeChoices.length) {
      messageText += buildAvailableTimesMessage(language, timeChoices, 'invalid');
    } else {
      messageText += t(language, 'chooseAnotherSlot');
    }

    await sendAndLogBotMessage(conversation.id, chatId, messageText, { language });

    return {
      ok: true,
      action: 'confirmed_slot_became_unavailable',
      availableTimeChoices: timeChoices,
    };
  }

  if (state.mode === 'RESCHEDULE') {
    const appointment = await prisma.appointment.findUnique({where: { id: state.slots.appointmentId }});

    if (!appointment) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'noUpcomingAppointment'), {language});

      return {
        ok: true,
        action: 'reschedule_missing_appointment',
      };
    }

    return finalizeAppointmentReschedule({
      conversation,
      chatId,
      state,
      property,
      clientId,
      appointment,
      proposedStart,
      proposedEnd,
    });
  }

  return finalizeAppointmentBooking({
    conversation,
    chatId,
    state,
    property,
    clientId,
    proposedStart,
    proposedEnd,
    notes: state.slots.note || null,
  });
}

// ================= STEP HANDLERS =================

async function handleAwaitingConfirmation(message, conversation) {
  const chatId = message.chat.id;
  const text = String(message.text || '').trim();

  const state = normalizeWorkflowState(conversation.workflow_state);
  const language = resolvePreferredTelegramLanguage({message, workflowState: state});

  if (isAffirmative(text)) {
    return executeConfirmedAction(message, conversation);
  }

  if (isNegative(text)) {
    if (state.mode === 'CANCEL') {
      const completedState = {
        ...state,
        step: 'completed',
        abortedAt: new Date().toISOString(),
      };

      await updateConversationState(conversation.id, completedState);

      await sendAndLogBotMessage(
        conversation.id,
        chatId,
        t(language, 'cancellationAborted'),
        { language }
      );

      return {
        ok: true,
        action: 'cancellation_aborted',
      };
    }

    const resetState = computeDerivedState({
      ...state,
      step: 'ai_mode',
      pendingValidation: null,
      availableDayChoices: [],
      availableTimeChoices: [],
      slots: {
        ...state.slots,
        selectedDay: null,
        selectedTime: null,
        durationMinutes: null,
      },
    });

    const updatedConversation = await updateConversationState(conversation.id, resetState);

    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      t(language, 'confirmationAborted'),
      { language }
    );

    await askForMissingFields(updatedConversation, chatId, resetState);

    return {
      ok: true,
      action: 'visit_confirmation_restarted',
    };
  }
  const resetState = {
    ...state,
    step: 'ai_mode',
    pendingValidation: null,
  };

  const updatedConversation = await updateConversationState(conversation.id, resetState);

  return processAiMessage(message, updatedConversation);
}

// Handles awaiting note input.
async function handleAwaitingNoteInput(message, conversation) {
  const chatId = message.chat.id;
  const text = String(message.text || '').trim();
  const state = normalizeWorkflowState(conversation.workflow_state);

  const language = resolvePreferredTelegramLanguage({
    message,
    workflowState: state,
    fallback: TELEGRAM_DEFAULT_LANGUAGE,
  });

  if (isAffirmative(text) && !fallbackExtractNote(text, 'BOOK')) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askNoteWrite'), { language });
    return {
      ok: true,
      action: 'awaiting_note_text',
    };
  }

  const normalizedNote = isNegative(text) ? null : normalizeAppointmentNote(text);

  if (!isNegative(text) && !normalizedNote) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askNoteWrite'), { language });
    return {
      ok: true,
      action: 'awaiting_note_text',
    };
  }

  const nextState = computeDerivedState({
    ...state,
    step: 'ai_mode',
    language,
    notePrompted: true,
    slots: {
      ...(state.slots || {}),
      note: normalizedNote,
    },
  });

  await updateConversationState(conversation.id, nextState);

  return validateAndPrepareExecution({
    conversation: {
      ...conversation,
      workflow_state: nextState,
    },
    chatId,
    state: nextState,
  });
}

// Handles complete appointment flow without meet.
async function completeAppointmentFlowWithoutMeet({
  conversation,
  chatId,
  state,
  property,
  clientId,
  language,
  skipConfirmationMessage = false,
}) {
  const appointmentId = state.appointmentId || state.slots?.appointmentId || null;
  const pendingEvent =
    String(
      state.pendingSideEffectsEvent ||
        (state.mode === 'RESCHEDULE'
          ? 'appointment_rescheduled'
          : 'appointment_created')
    ).trim().toLowerCase() ||
    'appointment_created';

  if (!appointmentId || !property?.id || !property?.agent || !clientId) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'unknownState'), { language });
    return {
      ok: false,
      reason: 'missing_state_before_meet_skip',
    };
  }

  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingAppointment'), { language });
    return {
      ok: false,
      reason: 'appointment_missing_before_meet_skip',
    };
  }

  const client = await getClientById(clientId);

  const sideEffectsResult = await triggerAppointmentSideEffects({
    appointment,
    property,
    clientId,
    client,
    event: pendingEvent,
    sideEffectsOptions: {
      createGoogleMeet: false,
      meetSelectionSource: 'client_skipped',
    },
  });

  const completedState = {
    ...state,
    language,
    step: 'completed',
    meetSlotChoices: [],
    pendingSideEffectsEvent: null,
    selectedMeetSlot: null,
    completedAction: pendingEvent,
  };

  await updateConversationState(conversation.id, completedState);

  if (!skipConfirmationMessage) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'meetSkippedConfirmed'), { language });
  }

  if (!sideEffectsResult.ok) {
    console.error('Meet-skipped side effects failed:', sideEffectsResult);
  }

  return {
    ok: true,
    action: 'meet_skipped',
    appointmentId: appointment.id,
    sideEffects: sideEffectsResult,
  };
}

// Handles awaiting meet opt in.
async function handleAwaitingMeetOptIn(message, conversation) {
  const chatId = message.chat.id;
  const text = String(message.text || '').trim();
  const state = normalizeWorkflowState(conversation.workflow_state);

  const language = resolvePreferredTelegramLanguage({
    message,
    workflowState: state,
    fallback: TELEGRAM_DEFAULT_LANGUAGE,
  });

  const propertyId = state.slots?.propertyId || conversation.property_id;
  const clientId = state.slots?.clientId || conversation.client_id;
  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingProperty'), { language });
    return {
      ok: false,
      reason: 'property_or_agent_missing_before_meet_opt_in',
    };
  }

  if (isNegative(text)) {
    return completeAppointmentFlowWithoutMeet({
      conversation,
      chatId,
      state,
      property,
      clientId,
      language,
    });
  }

  if (isAffirmative(text)) {
    const appointmentId = state.appointmentId || state.slots?.appointmentId || null;
    const appointment = appointmentId
      ? await prisma.appointment.findUnique({ where: { id: appointmentId } })
      : null;

    if (!appointment) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingAppointment'), { language });
      return {
        ok: false,
        reason: 'appointment_missing_before_meet_opt_in_accept',
      };
    }

    const meetSlotChoices = buildMeetSlotChoices(appointment.start_time, language, {
      agentWorkingHoursStart: property.agent.working_hours_start,
      agentWorkingHoursEnd: property.agent.working_hours_end,
      agentWorkingDays: property.agent.working_days,
    });

    if (!meetSlotChoices.length) {
      await sendAndLogBotMessage(conversation.id, chatId, t(language, 'meetNoSlotsContinueWithout'), { language });
      return completeAppointmentFlowWithoutMeet({
        conversation,
        chatId,
        state,
        property,
        clientId,
        language,
        skipConfirmationMessage: true,
      });
    }

    const nextState = {
      ...state,
      language,
      step: 'awaiting_meet_slot_choice',
      meetSlotChoices,
    };

    await updateConversationState(conversation.id, nextState);
    await sendMeetSlotPrompt({ ...conversation, workflow_state: nextState }, chatId, nextState);

    return {
      ok: true,
      action: 'awaiting_meet_slot_choice',
      appointmentId: appointment.id,
    };
  }

  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'meetOptInInvalidChoice'), { language });
  await sendMeetOptInPrompt(conversation, chatId, {
    ...state,
    language,
  });

  return {
    ok: true,
    action: 'invalid_meet_opt_in_choice',
  };
}

// Handles awaiting meet slot choice.
async function handleAwaitingMeetSlotChoice(message, conversation) {
  const chatId = message.chat.id;
  const text = String(message.text || '').trim();

  const state = normalizeWorkflowState(conversation.workflow_state);
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  const meetSlotChoices = Array.isArray(state.meetSlotChoices) ? state.meetSlotChoices : [];

  let aiResult = null;

  try {
    aiResult = await callAiInterpreter({
      text,
      currentMode: state.mode || null,
      currentStep: 'awaiting_meet_slot_choice',
      knownSlots: state.slots || {},
      availableChoices: meetSlotChoices,
      languageHint: language,
    });
  } 
  catch (error) { console.error('AI meet-slot interpretation failed, using fallback:', error.message);}

  const finalLanguage = resolvePreferredTelegramLanguage({
    message,
    workflowState: state,
    aiLanguage: aiResult?.language || null,
    fallback: language,
  });

  const selectedMeetSlot = chooseMeetSlotFromText(text, meetSlotChoices, aiResult);

  if (!selectedMeetSlot) {
    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      t(finalLanguage, 'meetSlotInvalidChoice'),
      { language: finalLanguage }
    );

    await sendMeetSlotPrompt(conversation, chatId, {
      ...state,
      language: finalLanguage,
    });

    return {
      ok: true,
      action: 'invalid_meet_slot_choice',
    };
  }

  const appointmentId = state.appointmentId || state.slots?.appointmentId || null;
  const propertyId = state.slots?.propertyId || conversation.property_id;
  const clientId = state.slots?.clientId || conversation.client_id;

  const pendingEvent =
    String(
      state.pendingSideEffectsEvent ||
        (state.mode === 'RESCHEDULE'
          ? 'appointment_rescheduled'
          : 'appointment_created')
    ).trim().toLowerCase() || 
    'appointment_created';

  if (!appointmentId || !propertyId || !clientId) {
    await sendAndLogBotMessage(conversation.id, chatId, t(finalLanguage, 'unknownState'), {language: finalLanguage});

    return {
      ok: false,
      reason: 'missing_state_before_meet_confirmation',
    };
  }

  const appointment = await prisma.appointment.findUnique({where: { id: appointmentId }});
  const property = await getPropertyWithAgent(propertyId);

  if (!appointment || !property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(finalLanguage, 'missingAppointment'), {language: finalLanguage});

    return {
      ok: false,
      reason: 'appointment_or_property_missing_before_meet_confirmation',
    };
  }

  const client = await getClientById(clientId);

  const sideEffectsResult = await triggerAppointmentSideEffects({
    appointment,
    property,
    clientId,
    client,
    event: pendingEvent,
    sideEffectsOptions: {
      createGoogleMeet: true,
      preferredMeetStartTime: selectedMeetSlot.startIso,
      preferredMeetEndTime: selectedMeetSlot.endIso,
      meetSelectionSource: 'client_choice',
    },
  });

  const meetInfo = extractMeetInfoFromSideEffectsResult(sideEffectsResult);

  if (meetInfo?.link) {
    try {
      await syncAppointmentGoogleEvent(appointment.id, {
        meet_link: meetInfo.link,
        meet_code: meetInfo.code,
      });
    } 
    catch (error) { console.error('Failed to persist Meet link from side effects:', error.message);}
  }

  const completedState = {
    ...state,
    language: finalLanguage,
    step: 'completed',
    meetSlotChoices: [],
    pendingSideEffectsEvent: null,
    selectedMeetSlot,
    completedAction: pendingEvent,
  };

  await updateConversationState(conversation.id, completedState);

  let confirmation;

  if (finalLanguage === 'fr') { confirmation = `Parfait. Nous planifions votre Google Meet à ${selectedMeetSlot.label}. Les invitations calendrier et email sont en cours d’envoi.`;} 
  else if (finalLanguage === 'ar') { confirmation = `ممتاز. سنبرمج Google Meet في ${selectedMeetSlot.label}. يتم الآن إرسال دعوات التقويم والبريد الإلكتروني.`;} 
  else { confirmation = `Great. We will schedule your Google Meet at ${selectedMeetSlot.label}. Calendar and email invitations are being sent now.`;}

  await sendAndLogBotMessage(conversation.id, chatId, confirmation, {language: finalLanguage});

  if (!sideEffectsResult.ok) {
    console.error('Meet confirmation side effects failed:', sideEffectsResult);

    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      t(finalLanguage, 'meetSavedButFailed'),
      { language: finalLanguage }
    );
  }

  return {
    ok: true,
    action: 'meet_slot_confirmed',
    appointmentId: appointment.id,
    sideEffects: sideEffectsResult,
  };
}

// ================= MAIN AI MESSAGE PROCESSOR =================

async function processAiMessage(message, conversation) {
  const chatId = message.chat.id;
  const text = String(message.text || '').trim();

  const previousState = normalizeWorkflowState(conversation.workflow_state);

  const currentMode = previousState.mode || null;
  const currentStep = previousState.step || 'ai_mode';

  const languageHint = resolvePreferredTelegramLanguage({
    message,
    workflowState: previousState,
    fallback: TELEGRAM_DEFAULT_LANGUAGE,
  });

  let aiResult = null;

  try {
    aiResult = await callAiInterpreter({
      text,
      currentMode,
      currentStep,
      knownSlots: previousState.slots || {},
      availableChoices: [],
      languageHint,
    });
  } 
  catch (error) { console.error('AI interpreter failed, using fallback:', error.message);}

  const fallbackMode = fallbackDetectMode(text, currentMode);

  const existingMode = previousState.mode && previousState.mode !== 'UNKNOWN'
    ? previousState.mode
    : null;

  const detectedMode = aiResult?.mode && aiResult.mode !== 'UNKNOWN'
    ? aiResult.mode
    : fallbackMode.mode;

  const confidence = typeof aiResult?.mode_confidence === 'number'
    ? aiResult.mode_confidence
    : fallbackMode.confidence;

  const isExplicitModeSwitch =
    existingMode &&
    detectedMode &&
    detectedMode !== 'UNKNOWN' &&
    detectedMode !== existingMode &&
    ['BOOK', 'RESCHEDULE', 'CANCEL'].includes(detectedMode) &&
    (confidence >= 0.5 || fallbackMode.mode === detectedMode);

  const mode = existingMode && currentStep === 'ai_mode' && !isExplicitModeSwitch
    ? existingMode
    : detectedMode;

  const detectedLanguage = aiResult?.language || fallbackDetectLanguage(text, languageHint);
  let fallbackExtracted = fallbackExtractAll(text, mode);

  if (isAnotherDayRequest(text)) {
    const resetForAnotherDay = computeDerivedState({
      ...previousState,
      step: 'ai_mode',
      availableDayChoices: [],
      availableTimeChoices: [],
      slots: {
        ...(previousState.slots || {}),
        selectedDay: null,
        selectedTime: null,
        durationMinutes: previousState.slots?.durationMinutes || DEFAULT_SLOT_DURATION_MINUTES,
      },
    });

    const updatedConversation = await updateConversationState(conversation.id, resetForAnotherDay);
    await askForMissingFields(updatedConversation, chatId, resetForAnotherDay);

    return {
      ok: true,
      action: 'asked_another_day',
    };
  }

  const selectedDayChoice = chooseDayFromText(text, previousState.availableDayChoices || []);
  if (selectedDayChoice) {
    fallbackExtracted = {
      ...fallbackExtracted,
      selectedDay: selectedDayChoice.dateIso,
      selectedTime: null,
    };
  }

  const selectedTimeChoice = chooseTimeFromText(text, previousState.availableTimeChoices || [], aiResult);
  if (selectedTimeChoice) {
    fallbackExtracted = {
      ...fallbackExtracted,
      selectedTime: selectedTimeChoice.time,
    };
  }
  
  const previousMissingFields = previousState.derived?.missingFields || [];

  if (previousMissingFields.includes('durationMinutes')) {
    const selectedDuration = chooseDurationFromText(text, languageHint);
    if (selectedDuration) {
      fallbackExtracted = {
        ...fallbackExtracted,
        durationMinutes: selectedDuration,
      };
    }
  }

  const propertyId = previousState.slots?.propertyId || conversation.property_id;
  const clientId = previousState.slots?.clientId || conversation.client_id;

  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(detectedLanguage, 'missingProperty'), {language: detectedLanguage});

    return {
      ok: false,
      reason: 'property_or_agent_missing',
    };
  }

  const upcomingAppointment = await getUpcomingManageableAppointmentForClientProperty(clientId, propertyId);

  if (!upcomingAppointment && ['RESCHEDULE', 'CANCEL'].includes(mode)) {
    const noAppointmentState = computeDerivedState({
      ...previousState,
      mode,
      language: detectedLanguage,
      slots: {
        ...(previousState.slots || {}),
        propertyId,
        clientId,
        appointmentId: null,
      },
    });

    await updateConversationState(conversation.id, noAppointmentState);

    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      t(detectedLanguage, 'noUpcomingAppointment'),
      { language: detectedLanguage }
    );

    return {
      ok: true,
      action: 'no_upcoming_appointment',
    };
  }

  let appointmentId = previousState.slots?.appointmentId || upcomingAppointment?.id || null;

  const mergedState = mergeAiState({
    previousState,
    trustedSlots: {
      propertyId,
      clientId,
      appointmentId,
    },
    aiResult: {
      ...(aiResult || {}),
      mode,
      mode_confidence: confidence,
    },
    fallbackExtracted,
    language: detectedLanguage,
  });

  if (confidence < AI_MODE_CONFIDENCE_THRESHOLD && !mergedState.mode) {
    const clarified = withClarificationIncrement(mergedState);

    await updateConversationState(conversation.id, clarified);

    const messageText = Number(clarified.clarificationCount || 0) >= AI_MAX_CLARIFICATION_ATTEMPTS
      ? t(detectedLanguage, 'fallbackCouldNotParse')
      : `${t(detectedLanguage, 'lowConfidence')}\n\n${t(detectedLanguage, 'lowConfidenceExamples')}`;

    await sendAndLogBotMessage(conversation.id, chatId, messageText, {language: detectedLanguage});

    return {
      ok: true,
      action: 'low_confidence_clarification',
    };
  }

  if (!mergedState.mode || mergedState.mode === 'UNKNOWN') {
    await updateConversationState(conversation.id, mergedState);
    await sendAndLogBotMessage(conversation.id, chatId, t(detectedLanguage, 'askMode'), {language: detectedLanguage});

    return {
      ok: true,
      action: 'asked_mode',
    };
  }

  if (
    mergedState.mode === 'BOOK' &&
    upcomingAppointment &&
    !isAppointmentAlreadyHappened(upcomingAppointment)
  ) {
    if (isAppointmentWithin24Hours(upcomingAppointment)) {
      await updateConversationState(conversation.id, mergedState);

      await sendAndLogBotMessage(
        conversation.id,
        chatId,
        t(detectedLanguage, 'appointmentLocked24h'),
        { language: detectedLanguage }
      );

      return {
        ok: true,
        action: 'existing_appointment_locked_under_24h',
        appointmentId: upcomingAppointment.id,
      };
    }

    let prompt;

    const current = buildCurrentAppointmentLabel(upcomingAppointment, detectedLanguage);

    if (detectedLanguage === 'fr') {
      prompt =
        `Vous avez déjà un rendez-vous à venir pour ${property.title || 'ce bien'}.\n` +
        `Rendez-vous actuel : ${current}\n\n` +
        `Vous pouvez dire reprogrammer, annuler, ou garder le rendez-vous.`;
    } 
    else if (detectedLanguage === 'ar') {
      prompt =
        `لديك موعد قادم بالفعل لهذا العقار: ${property.title || 'هذا العقار'}.\n` +
        `الموعد الحالي: ${current}\n\n` +
        `يمكنك قول إعادة الجدولة، الإلغاء، أو الإبقاء على الموعد.`;
    } 
    else {
      prompt =
        `You already have an upcoming appointment for ${property.title || 'this property'}.\n` +
        `Current appointment: ${current}\n\n` +
        `You can say reschedule, cancel, or keep it.`;
    }

    const nextState = computeDerivedState({
      ...mergedState,
      slots: {
        ...mergedState.slots,
        appointmentId: upcomingAppointment.id,
      },
    });

    await updateConversationState(conversation.id, nextState);
    await sendAndLogBotMessage(conversation.id, chatId, prompt, {language: detectedLanguage});

    return {
      ok: true,
      action: 'existing_appointment_prompt',
      appointmentId: upcomingAppointment.id,
    };
  }

  if (mergedState.mode === 'RESCHEDULE' || mergedState.mode === 'CANCEL') {
    if (!upcomingAppointment) {
      await updateConversationState(conversation.id, mergedState);

      await sendAndLogBotMessage(
        conversation.id,
        chatId,
        t(detectedLanguage, 'noUpcomingAppointment'),
        { language: detectedLanguage }
      );

      return {
        ok: true,
        action: 'no_upcoming_appointment',
      };
    }

    if (isAppointmentWithin24Hours(upcomingAppointment)) {
      await updateConversationState(conversation.id, mergedState);

      await sendAndLogBotMessage(
        conversation.id,
        chatId,
        t(detectedLanguage, 'appointmentLocked24h'),
        { language: detectedLanguage }
      );

      return {
        ok: true,
        action: 'appointment_locked_under_24h',
        appointmentId: upcomingAppointment.id,
      };
    }

    mergedState.slots.appointmentId = upcomingAppointment.id;

    if (mergedState.mode === 'RESCHEDULE' && !mergedState.slots.durationMinutes) {
      mergedState.slots.durationMinutes =
        Math.max(
          DEFAULT_SLOT_DURATION_MINUTES,
          Math.round(
            (new Date(upcomingAppointment.end_time).getTime() -
              new Date(upcomingAppointment.start_time).getTime()) /
              60000
          )
        ) || DEFAULT_SLOT_DURATION_MINUTES;
    }
  }

  const computed = computeDerivedState(withClarificationReset(mergedState));

  await updateConversationState(conversation.id, computed);

  if (!computed.derived.readyToValidate) {
    await askForMissingFields(conversation, chatId, computed);

    return {
      ok: true,
      action: 'asked_missing_fields',
      missingFields: computed.derived.missingFields,
    };
  }

  const hasNote = Boolean(String(computed.slots?.note || '').trim());
  if (
    computed.mode === 'BOOK' &&
    !hasNote &&
    computed.step !== 'awaiting_note_input' &&
    computed.notePrompted !== true
  ) {
    const noteState = {
      ...computed,
      step: 'awaiting_note_input',
      notePrompted: true,
    };

    await updateConversationState(conversation.id, noteState);
    await sendNotePrompt({ ...conversation, workflow_state: noteState }, chatId, noteState);

    return {
      ok: true,
      action: 'awaiting_note_input',
    };
  }

  return validateAndPrepareExecution({
    conversation: {
      ...conversation,
      workflow_state: computed,
    },
    chatId,
    state: computed,
  });
}

// ================= START BOOKING FLOW =================

async function startBookingFlow(message, propertyId, clientIdFromStart = null) {

  const chatId = message.chat.id;
  let language = resolvePreferredTelegramLanguage( {message, fallback:TELEGRAM_DEFAULT_LANGUAGE} );
  let client;

  try { client = await updateClientFromTelegram(message, clientIdFromStart);} 
  catch (error) {
    console.error('Client update error:', error.message);
    await sendTelegramMessage(chatId, t(language, 'invalidLink'), { language });

    return {
      ok: false,
      reason: 'client_link_failed',
    };
  }

  const conversation = await getOrCreateActiveConversation({
    chatId,
    propertyId,
    clientId: client.id,
    language,
  });

  await touchConversation(conversation.id);
  await logMessage(conversation.id, 'CLIENT', message.text);

  const property = await getPropertyWithAgent(propertyId);

  if (!property || !property.agent) {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'missingProperty'), {language});

    return {
      ok: false,
      reason: 'property_or_agent_missing',
    };
  }

  const upcomingAppointment = await getUpcomingManageableAppointmentForClientProperty(client.id, propertyId);

  const currentState = normalizeWorkflowState(conversation.workflow_state);

  const nextState = computeDerivedState({
    ...currentState,
    step: currentState.step && !isConversationFinalStep(currentState.step)
      ? currentState.step
      : 'ai_mode',
    propertyTitle: property.title || 'Property',
    language,
    slots: {
      ...(currentState.slots || {}),
      propertyId,
      clientId: client.id,
      appointmentId: upcomingAppointment?.id || currentState.slots?.appointmentId || null,
    },
  });

  const initialText = String(message.text || '').trim();
  const isOnlyStartCommand = /^\/start\s+/i.test(initialText);
  const refreshedClient = await getClientById(client.id);

  if (!hasValidClientPhone(refreshedClient)) {
    const phoneConversation = await requestTelegramPhoneShare({
      conversation,
      chatId,
      state: nextState,
      language,
      includeGreeting: isOnlyStartCommand,
    });

    return {
      ok: true,
      action: 'awaiting_phone_share',
      conversationId: phoneConversation.id,
    };
  }

  const updatedConversation = await updateConversationState(conversation.id, nextState);

  if (isOnlyStartCommand) {
    if (upcomingAppointment && !isAppointmentWithin24Hours(upcomingAppointment)) {
      
      const current = buildCurrentAppointmentLabel(upcomingAppointment, language);
      let prompt;

      if (language === 'fr') {
        prompt =
          `Vous avez déjà un rendez-vous à venir pour ${property.title || 'ce bien'}.\n` +
          `Rendez-vous actuel : ${current}\n\n` +
          `Vous pouvez dire reprogrammer, annuler, ou garder le rendez-vous.`;
      } else if (language === 'ar') {
        prompt =
          `لديك موعد قادم بالفعل لهذا العقار: ${property.title || 'هذا العقار'}.\n` +
          `الموعد الحالي: ${current}\n\n` +
          `يمكنك قول إعادة الجدولة، الإلغاء، أو الإبقاء على الموعد.`;
      } else {
        prompt =
          `You already have an upcoming appointment for ${property.title || 'this property'}.\n` +
          `Current appointment: ${current}\n\n` +
          `You can say reschedule, cancel, or keep it.`;
      }

      await sendAndLogBotMessage(updatedConversation.id, chatId, prompt, {language,includeGreeting: true});

      return {
        ok: true,
        action: 'existing_appointment_prompt',
        appointmentId: upcomingAppointment.id,
      };
    }

    await sendAndLogBotMessage(updatedConversation.id, chatId, t(language, 'askMode'), {language, includeGreeting: true});

    return {
      ok: true,
      action: 'started_ai_mode',
      conversationId: updatedConversation.id,
    };
  }

  return processAiMessage(message, updatedConversation);
}

// Handles start booking flow from token.
async function startBookingFlowFromToken(message, startToken) {
  let language = resolvePreferredTelegramLanguage({message, fallback: TELEGRAM_DEFAULT_LANGUAGE});
  let tokenRecord;

  try { tokenRecord = await resolveTelegramStartToken(startToken);} 
  catch (error) {
    const replayTokenRecord = await resolveConsumedStartTokenForReplay(startToken, message);

    if (replayTokenRecord) {
      const metadataLanguage = normalizeTelegramLanguage(replayTokenRecord?.metadata?.language, '');
      if (metadataLanguage) { language = metadataLanguage;}

      try { await validateTelegramClientLink(message, replayTokenRecord.client_id);} 
      catch (validationError) {
        if (validationError.code === 'TELEGRAM_ALREADY_LINKED') {
          try {
            await forceRelinkTelegramClient(message, replayTokenRecord.client_id);
          } catch (relinkError) {
            await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});
            return {
              ok: false,
              reason: 'client_relink_failed',
              message: relinkError.message,
            };
          }
        } else {
          await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});

          return {
            ok: false,
            reason: 'client_validation_failed',
            message: validationError.message,
          };
        }
      }

      return startBookingFlow(message, replayTokenRecord.property_id, replayTokenRecord.client_id);
    }

    await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});

    return {
      ok: false,
      reason: 'token_invalid_or_expired',
      message: error.message,
    };
  }

  const metadataLanguage = normalizeTelegramLanguage(tokenRecord?.metadata?.language, '');

  if (metadataLanguage) { language = metadataLanguage;}

  try { await validateTelegramClientLink(message, tokenRecord.client_id);} 
  catch (error) {
    if (error.code === 'TELEGRAM_ALREADY_LINKED') {
      try {
        await forceRelinkTelegramClient(message, tokenRecord.client_id);
      } catch (relinkError) {
        await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});
        return {
          ok: false,
          reason: 'client_relink_failed',
          message: relinkError.message,
        };
      }
    } else {
      await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});

      return {
        ok: false,
        reason: 'client_validation_failed',
        message: error.message,
      };
    }
  }

  try { await consumeTelegramStartToken(startToken, message);} 
  catch (error) {
    await sendTelegramMessage(message.chat.id, t(language, 'invalidLink'), {language});

    return {
      ok: false,
      reason: 'token_consume_failed',
      message: error.message,
    };
  }

  return startBookingFlow(message, tokenRecord.property_id, tokenRecord.client_id);
}

// ================= RESEND CURRENT PROMPT =================

async function resendCurrentPrompt(conversation, chatId) {
  const state = normalizeWorkflowState(conversation.workflow_state);
  const language = getWorkflowLanguage(state, TELEGRAM_DEFAULT_LANGUAGE);

  if (state.step === 'awaiting_phone_share') {
    await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askTelegramPhone'), {
      language,
      replyMarkup: buildPhoneRequestReplyMarkup(language),
    });
    return null;
  }

  if (state.step === 'awaiting_meet_slot_choice') {
    return sendMeetSlotPrompt(conversation, chatId, state);}

  if (state.step === 'awaiting_meet_opt_in') {
    return sendMeetOptInPrompt(conversation, chatId, state);}

  if (state.step === 'awaiting_note_input') {
    return sendNotePrompt(conversation, chatId, state);}

  if (state.step === 'awaiting_confirmation') {
    await sendAndLogBotMessage(
      conversation.id,
      chatId,
      t(language, 'fallbackCouldNotParse'),
      { language }
    );

    return null;
  }

  await sendAndLogBotMessage(conversation.id, chatId, t(language, 'askMode'), {language});

  return null;
}

// ================= TELEGRAM UPDATE ENTRY POINT =================

async function handleTelegramUpdate(update) {
  const message = update && update.message;
  const hasText = Boolean(String(message?.text || '').trim());
  const hasContact = Boolean(message?.contact);

  if (!message || !message.chat || !message.from || (!hasText && !hasContact)) {
    return {
      ok: true,
      ignored: true,
    };
  }

  const chatId = message.chat.id;
  const text = String(message.text || '').trim();

  const incomingLanguage = resolvePreferredTelegramLanguage({message, fallback: TELEGRAM_DEFAULT_LANGUAGE});
  const parsedStart = hasText ? extractStartPayload(text) : null;

  console.log('TEXT RECEIVED:', JSON.stringify(text || buildIncomingTelegramLogText(message)));
  console.log('PARSED START PAYLOAD:', parsedStart);

  if (parsedStart && parsedStart.kind === 'plain_start') {
    let conversation = await getLatestConversationByChat(chatId);

    if (conversation && !isConversationExpired(conversation.last_interaction_at)) {
      const currentState = normalizeWorkflowState(conversation.workflow_state);

      if (currentState.language !== incomingLanguage) {
        conversation = await updateConversationState(conversation.id, {
          ...currentState,
          language: incomingLanguage,
        });
      }

      const activeClientId = currentState.slots?.clientId || conversation.client_id || null;
      if (activeClientId) {
        try { await updateClientFromTelegram(message, activeClientId);}
        catch (error) { console.error('Client sync error:', error.message);}

        const activeClient = await getClientById(activeClientId);
        if (!hasValidClientPhone(activeClient)) {
          const phoneConversation = await requestTelegramPhoneShare({
            conversation,
            chatId,
            state: normalizeWorkflowState(conversation.workflow_state),
            language: incomingLanguage,
            includeGreeting: true,
          });
          return {
            ok: true,
            action: 'awaiting_phone_share',
            conversationId: phoneConversation.id,
          };
        }
      }

      await logMessage(conversation.id, 'CLIENT', buildIncomingTelegramLogText(message));
      await resendCurrentPrompt(conversation, chatId);

      return {
        ok: true,
        action: 'plain_start_existing_session',
      };
    }

    const recoverableStart = await findLatestStartTokenForTelegramUser(message);
    if (recoverableStart?.startToken) {
      return startBookingFlowFromToken(message, recoverableStart.startToken);
    }

    await sendTelegramMessage(chatId, t(incomingLanguage, 'startFromProperty'), {language: incomingLanguage});

    return {
      ok: true,
      action: 'plain_start_no_payload',
    };
  }

  if (parsedStart && parsedStart.kind === 'token_deep_link' && parsedStart.startToken) {
    return startBookingFlowFromToken(message, parsedStart.startToken);}

  if (parsedStart && parsedStart.propertyId) {
    return startBookingFlow(message, parsedStart.propertyId, parsedStart.clientId);}

  let conversation = await getLatestConversationByChat(chatId);

  if (!conversation) {
    await sendTelegramMessage(chatId, t(incomingLanguage, 'noConversation'), {language: incomingLanguage});

    return {
      ok: true,
      action: 'no_active_conversation',
    };
  }

  if (isConversationExpired(conversation.last_interaction_at)) {
    await markConversationExpired(conversation.id, conversation.workflow_state);
    await sendTelegramMessage(chatId, t(incomingLanguage, 'sessionExpired'), {language: incomingLanguage});

    return {
      ok: true,
      action: 'conversation_expired',
    };
  }

  await logMessage(conversation.id, 'CLIENT', buildIncomingTelegramLogText(message));

  let state = normalizeWorkflowState(conversation.workflow_state);

  if (state.language !== incomingLanguage) {
    conversation = await updateConversationState(conversation.id, {
      ...state,
      language: incomingLanguage,
    });

    state = normalizeWorkflowState(conversation.workflow_state);
  }

  if (state.step === 'awaiting_phone_share') {
    return handleAwaitingPhoneShare(message, conversation);}

  const clientId = state.slots?.clientId || conversation.client_id || null;
  if (clientId) {
    try { await updateClientFromTelegram(message, clientId);}
    catch (error) { console.error('Client sync error:', error.message);}

    const client = await getClientById(clientId);
    if (!hasValidClientPhone(client)) {
      const phoneConversation = await requestTelegramPhoneShare({
        conversation,
        chatId,
        state,
        language: incomingLanguage,
      });
      return {
        ok: true,
        action: 'awaiting_phone_share',
        conversationId: phoneConversation.id,
      };
    }
  }

  if (state.step === 'awaiting_confirmation') {
    return handleAwaitingConfirmation(message, conversation);}

  if (state.step === 'awaiting_note_input') {
    return handleAwaitingNoteInput(message, conversation);}

  if (state.step === 'awaiting_meet_opt_in') {
    return handleAwaitingMeetOptIn(message, conversation);}

  if (state.step === 'awaiting_meet_slot_choice') {
    return handleAwaitingMeetSlotChoice(message, conversation);}

  if (state.step === 'completed') {
    await sendTelegramMessage(chatId, t(incomingLanguage, 'alreadyCompleted'), {language: incomingLanguage});

    return {
      ok: true,
      action: 'already_completed',
    };
  }

  return processAiMessage(message, conversation);
}

// ================= EXPORTS =================

module.exports = {
  createTelegramStartLink,
  handleTelegramUpdate,
  triggerAppointmentSideEffects,
  extractStartPayload,
  extractPropertyIdFromStart,
  extractClientIdFromStart,
  syncAppointmentGoogleEvent,
  attachGoogleEventId,
  getDue24hReminderCandidates,
  getDue12hReminderCandidates,
  markReminder24hSent,
  markReminder12hSent,
  resolveN8NSideEffectsWebhookUrl,
};

module.exports._private = {
  normalizeTelegramLanguage,
  normalizeAiDateToDayIso,
  getWorkflowLanguage,
  t,
  chooseDayFromText,
  validateRequestedSlot,
  mergeAvailabilityAppointments,
  getExistingAppointmentsForAvailabilityOnDay,
  sendTelegramMessage,
  normalizeTunisianPhone,
  extractPhone,
  extractPhoneFromTelegramMessage,
  buildPhoneRequestReplyMarkup,
  formatDisplayDateLocalized,
  formatDisplayTimeLocalized,
  formatProfessionalTelegramText,
  fallbackDetectMode,
  fallbackExtractDay,
  fallbackExtractAll,
  chooseMeetSlotFromText,
  isRetryableTelegramStatus,
};
