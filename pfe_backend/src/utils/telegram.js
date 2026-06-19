/**
 * Generates a Telegram deep link for requesting a property visit.
 *
 * The deep link opens the bot with a start parameter containing
    * the property ID so the bot can pre - fill the context.
 *
 * @param { string } propertyId - UUID of the property
    * @returns { string } Telegram deep link URL
        */
const generateTelegramDeepLink = (propertyId) => {
    const botUsername = process.env.TELEGRAM_BOT_USERNAME || 'your_bot';
    return `https://t.me/${botUsername}?start=visit_${propertyId}`;
};

module.exports = { generateTelegramDeepLink };
