"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { canUseBrowserRecaptchaDevBypass, DEV_BYPASS_TOKEN } from "@/lib/recaptcha";

type Props = {
  siteKey: string;
  onChange: (token: string | null) => void;
  resetSignal?: number;
};

const RECAPTCHA_SOURCES = [
  "https://www.google.com/recaptcha/api.js?render=explicit",
  "https://www.recaptcha.net/recaptcha/api.js?render=explicit",
] as const;

const SCRIPT_TIMEOUT_MS = 7000;
const MAX_RENDER_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1200;
// Handles wait for grecaptcha ready.
function waitForGrecaptchaReady(): Promise<void> {
  return new Promise((resolve) => {
    const grecaptcha = window.grecaptcha;
    if (!grecaptcha) return resolve();
    if (typeof grecaptcha.ready !== "function") return resolve();
    grecaptcha.ready(() => resolve());
  });
}

// Handles sleep.
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Loads script.
function loadScript(src: string): Promise<void> {
  if (window.grecaptcha && typeof window.grecaptcha.render === "function") {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const scriptSelector = `script[data-recaptcha-src="${src}"]`;
    let script = document.querySelector<HTMLScriptElement>(scriptSelector);

    if (
      script &&
      (script.dataset.recaptchaStatus === "loaded" ||
        (window.grecaptcha && typeof window.grecaptcha.render === "function"))
    ) {
      resolve();
      return;
    }

    if (script && script.dataset.recaptchaStatus === "failed") {
      script.remove();
      script = null;
    }

    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.defer = true;
      script.dataset.recaptchaSrc = src;
      script.dataset.recaptchaStatus = "loading";
      document.head.appendChild(script);
    }

    let settled = false;
    // Handles finish.
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      script?.removeEventListener("load", onLoad);
      script?.removeEventListener("error", onError);
      cb();
    };

    // Handles on load.
    const onLoad = () => {
      if (script) script.dataset.recaptchaStatus = "loaded";
      finish(resolve);
    };

    // Handles on error.
    const onError = () => {
      if (script) script.dataset.recaptchaStatus = "failed";
      finish(() => reject(new Error(`Failed to load ${src}`)));
    };

    const timer = setTimeout(onError, SCRIPT_TIMEOUT_MS);

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
  });
}

// Renders the recaptcha v2 checkbox component.
export default function RecaptchaV2Checkbox({ siteKey, onChange, resetSignal = 0 }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const [helper, setHelper] = useState<string>("");
  const isLocalBypass = helper.startsWith("Local development mode:");
  const emitChange = useEffectEvent((token: string | null) => {
    onChange(token);
  });

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    // Handles render widget.
    async function renderWidget() {
      emitChange(null);
      setHelper("");

      // In localhost development, unblock forms immediately instead of making
      // every auth action wait on third-party script loading.
      if (
        typeof window !== "undefined" &&
        canUseBrowserRecaptchaDevBypass(window.location.hostname)
      ) {
        if (containerRef.current) {
          containerRef.current.innerHTML = "";
        }
        emitChange(DEV_BYPASS_TOKEN);
        setHelper("Local development mode: security check auto-enabled.");
        return;
      }

      if (!containerRef.current) return;
      containerRef.current.innerHTML = "";
      widgetIdRef.current = null;

      for (let attempt = 1; attempt <= MAX_RENDER_ATTEMPTS; attempt += 1) {
        let loaded = false;
        for (const src of RECAPTCHA_SOURCES) {
          try {
            await loadScript(src);
            await waitForGrecaptchaReady();
            loaded = true;
            break;
          } catch {
            // Try next source.
          }
        }

        if (cancelled) return;

        const grecaptcha = window.grecaptcha;
        if (loaded && grecaptcha && typeof grecaptcha.render === "function") {
          widgetIdRef.current = grecaptcha.render(containerRef.current, {
            sitekey: siteKey,
            callback: (token: string) => {
              setHelper("");
              emitChange(token);
            },
            "expired-callback": () => emitChange(null),
            "error-callback": () => emitChange(null),
          });
          return;
        }

        if (attempt < MAX_RENDER_ATTEMPTS) {
          setHelper("Preparing security check...");
          await sleep(RETRY_DELAY_MS);
        }
      }

      if (cancelled) return;

      setHelper("Preparing security check...");
      retryTimer = setTimeout(() => {
        void renderWidget();
      }, 2500);
    }

    void renderWidget();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      emitChange(null);
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal === 0) return;

    const grecaptcha = window.grecaptcha;
    if (grecaptcha && typeof grecaptcha.reset === "function") {
      grecaptcha.reset(widgetIdRef.current ?? undefined);
    }

    emitChange(null);
  }, [resetSignal]);

  return (
    <div className="grid w-full justify-items-center gap-2">
      <div
        ref={containerRef}
        className={isLocalBypass ? "hidden" : "flex min-h-[78px] w-full items-start justify-center overflow-x-auto"}
      />
      {helper ? (
        <p
          className={`text-center text-xs ${isLocalBypass ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800" : "text-muted"}`}
        >
          {helper}
        </p>
      ) : null}
    </div>
  );
}

