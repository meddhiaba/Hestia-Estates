(() => {
  try {
    const saved = localStorage.getItem("theme");
    const theme = saved === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
  } catch {}

  try {
    const savedLang = localStorage.getItem("site_lang");
    const lang = savedLang === "fr" || savedLang === "ar" ? savedLang : "en";
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
  } catch {}

  try {
    const raw = localStorage.getItem("a11y");
    if (raw) {
      const prefs = JSON.parse(raw);
      const root = document.documentElement;
      if (prefs && typeof prefs === "object") {
        if (prefs.font && prefs.font !== "default") root.dataset.a11yFont = String(prefs.font);
        if (prefs.contrast && prefs.contrast !== "normal") root.dataset.a11yContrast = String(prefs.contrast);
        if (prefs.targets && prefs.targets !== "normal") root.dataset.a11yTargets = String(prefs.targets);
        if (prefs.motion && prefs.motion !== "system") root.dataset.a11yMotion = String(prefs.motion);
        if (prefs.links && prefs.links !== "normal") root.dataset.a11yLinks = String(prefs.links);
        if (prefs.spacing && prefs.spacing !== "normal") root.dataset.a11ySpacing = String(prefs.spacing);
        if (prefs.focus && prefs.focus !== "normal") root.dataset.a11yFocus = String(prefs.focus);
        if (prefs.readingFont && prefs.readingFont !== "default") root.dataset.a11yReadingFont = String(prefs.readingFont);
        if (prefs.highlight && prefs.highlight !== "normal") root.dataset.a11yHighlight = String(prefs.highlight);
        if (prefs.guide && prefs.guide !== "off") root.dataset.a11yGuide = String(prefs.guide);
        if (prefs.color && prefs.color !== "normal") root.dataset.a11yColor = String(prefs.color);
        if (prefs.effects && prefs.effects !== "normal") root.dataset.a11yEffects = String(prefs.effects);
      }
    }
  } catch {}

  try {
    const rawConsent = localStorage.getItem("hestia_cookie_consent");
    if (rawConsent) {
      const consent = JSON.parse(rawConsent);
      if (consent && typeof consent === "object" && consent.preferences) {
        const root = document.documentElement;
        root.dataset.cookieConsent = "granted";
        root.dataset.cookieAnalytics = String(Boolean(consent.preferences.analytics));
        root.dataset.cookieMarketing = String(Boolean(consent.preferences.marketing));
        root.dataset.cookiePreferences = String(Boolean(consent.preferences.preferences));
      }
    }
  } catch {}
})();
