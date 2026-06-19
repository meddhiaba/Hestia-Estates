// CAPTCHA_DEBUG_MARKER_12345
function isTruthy(value) {
    if (value === true) return true;
    if (value === false) return false;
    if (value === null || value === undefined) return false;

    const v = String(value).trim().toLowerCase();

    return v === 'true' || v === '1' || v === 'yes' || v === 'y';
}

// Handles is falsy.
function isFalsy(value) {
    if (value === true) return false;
    if (value === false) return true;
    if (value === null || value === undefined) return false;

    const v = String(value).trim().toLowerCase();

    return v === 'false' || v === '0' || v === 'no' || v === 'n';
}

// Handles should allow dev bypass.
function shouldAllowDevBypass() {
    const flag = process.env.RECAPTCHA_ALLOW_DEV_BYPASS;

    if (isTruthy(flag)) return true;
    if (isFalsy(flag)) return false;

    return process.env.NODE_ENV !== 'production';
}

// Handles is dev bypass token.
function isDevBypassToken(token) {
    const value = String(token || '').trim().toLowerCase();

    return value === 'dev-bypass' || value === 'local-dev-bypass';
}

// Returns recaptcha config.
function getRecaptchaConfig() {
    // Handles site key.
    const siteKey = (process.env.RECAPTCHA_SITE_KEY || '').trim();
    // Handles secret key.
    const secretKey = (process.env.RECAPTCHA_SECRET_KEY || '').trim();
    const hasKeys = Boolean(siteKey && secretKey);

    const flag = process.env.RECAPTCHA_ENABLED;

    let enabled;

    /*
      Rules:
      - RECAPTCHA_ENABLED=false  => always disabled
      - RECAPTCHA_ENABLED=true   => enabled
      - RECAPTCHA_ENABLED empty  => enabled only if both keys exist
    */
    if (isFalsy(flag)) {
        enabled = false;
    } else if (isTruthy(flag)) {
        enabled = true;
    } else {
        enabled = hasKeys;
    }

    return {
        enabled,
        siteKey,
        secretKey,
        hasKeys,
    };
}

// Handles log recaptcha config.
function logRecaptchaConfig(context = 'recaptcha') {
    const config = getRecaptchaConfig();

    console.log(`[${context}] reCAPTCHA config:`, {
        NODE_ENV: process.env.NODE_ENV,
        RECAPTCHA_ENABLED: process.env.RECAPTCHA_ENABLED,
        RECAPTCHA_ALLOW_DEV_BYPASS: process.env.RECAPTCHA_ALLOW_DEV_BYPASS,
        hasSiteKey: Boolean(config.siteKey),
        hasSecretKey: Boolean(config.secretKey),
        hasKeys: config.hasKeys,
        enabled: config.enabled,
        devBypassAllowed: shouldAllowDevBypass(),
    });

    return config;
}

// Handles verify recaptcha token.
async function verifyRecaptchaToken({ token, remoteip } = {}) {
    const { enabled, secretKey } = logRecaptchaConfig('verifyRecaptchaToken');

    if (!enabled) {
        return {
            ok: true,
            skipped: true,
            reason: 'RECAPTCHA_DISABLED',
        };
    }

    if (shouldAllowDevBypass() && isDevBypassToken(token)) {
        return {
            ok: true,
            skipped: true,
            bypass: true,
            reason: 'DEV_BYPASS_TOKEN',
        };
    }

    if (!secretKey) {
        return {
            ok: false,
            error: 'Missing RECAPTCHA_SECRET_KEY',
        };
    }

    if (!token) {
        return {
            ok: false,
            error: 'Missing captcha token',
        };
    }

    const params = new URLSearchParams();

    params.set('secret', secretKey);
    params.set('response', token);

    if (remoteip) {
        params.set('remoteip', remoteip);
    }

    const verifyUrls = [
        'https://www.google.com/recaptcha/api/siteverify',
        'https://www.recaptcha.net/recaptcha/api/siteverify',
    ];

    let lastError = null;
    let lastCodes = undefined;

    for (const url of verifyUrls) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: params.toString(),
            });

            if (!res.ok) {
                lastError = `reCAPTCHA verify HTTP ${res.status}`;
                continue;
            }

            const json = await res.json().catch(() => null);
            const success = Boolean(json && typeof json === 'object' && json.success === true);

            if (success) {
                return {
                    ok: true,
                };
            }

            lastCodes = json && typeof json === 'object' ? json['error-codes'] : undefined;
            lastError = 'Captcha verification failed';

            console.log('[verifyRecaptchaToken] Google verification failed:', {
                success,
                errorCodes: lastCodes,
            });
        } catch (error) {
            lastError = error instanceof Error ? error.message : 'Captcha verification request failed';

            console.log('[verifyRecaptchaToken] Verification request error:', {
                url,
                error: lastError,
            });
        }
    }

    return {
        ok: false,
        error: lastError || 'Captcha verification failed',
        codes: lastCodes,
    };
}

module.exports = {
    isTruthy,
    isFalsy,
    getRecaptchaConfig,
    verifyRecaptchaToken,
};