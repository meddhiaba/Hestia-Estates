const { verifyRecaptchaToken, getRecaptchaConfig } = require('../utils/recaptcha');
const ApiError = require('../utils/ApiError');

// Handles extract recaptcha token.
function extractRecaptchaToken(req) {
  const b = req.body || {};

  return (
    b.recaptchaToken ||
    b.captchaToken ||
    b.token ||
    req.headers['x-recaptcha-token'] ||
    req.headers['x-captcha-token'] ||
    null
  );
}

// Returns request ip, preferring proxy-forwarded client ip when available.
function getRequestIp(req) {
  const forwarded = req.get?.('x-forwarded-for') || req.headers?.['x-forwarded-for'];

  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(',')[0].trim() || req.ip || null;
  }

  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim() || req.ip || null;
  }

  return req.ip || req.socket?.remoteAddress || null;
}

// Handles require recaptcha.
function requireRecaptcha(options = {}) {
  const skipWhen = typeof options?.skipWhen === 'function' ? options.skipWhen : null;

  return async function recaptchaMiddleware(req, res, next) {
    try {
      if (skipWhen && skipWhen(req)) {
        return next();
      }

      const config = getRecaptchaConfig();

      console.log('[requireRecaptcha] config:', {
        RECAPTCHA_ENABLED: process.env.RECAPTCHA_ENABLED,
        enabled: config.enabled,
        hasSiteKey: Boolean(config.siteKey),
        hasSecretKey: Boolean(config.secretKey),
      });

      /**
       * Important:
       * If reCAPTCHA is disabled, do not require a token.
       * Let the request continue normally.
       */
      if (!config.enabled) {
        return next();
      }

      const token = extractRecaptchaToken(req);

      const verify = await verifyRecaptchaToken({
        token,
        remoteip: getRequestIp(req),
      });

      if (!verify.ok) {
        return next(
          ApiError.badRequest('Captcha check failed. Tick the checkbox again, then retry.', [
            {
              field: 'recaptchaToken',
              message: verify.error || 'Captcha verification failed.',
              where: 'body.recaptchaToken',
              codes: verify.codes,
            },
          ])
        );
      }

      req.recaptcha = verify;

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  requireRecaptcha,
  extractRecaptchaToken,
  getRequestIp,
};
