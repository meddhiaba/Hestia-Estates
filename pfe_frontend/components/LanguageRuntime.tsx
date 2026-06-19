"use client";

import { useEffect } from "react";
import {
  LANGUAGE_EVENT_NAME,
  LANGUAGE_STORAGE_KEY,
  asLanguage,
  translate,
  type LanguageCode,
} from "@/lib/i18n/dictionary";

type LanguageEvent = CustomEvent<LanguageCode>;

declare global {
  interface WindowEventMap {
    "site-language-change": LanguageEvent;
  }
}

// Reads cookie.
function readCookie(name: string) {
  const target = `${name}=`;
  for (const rawPart of document.cookie.split(";")) {
    const part = rawPart.trim();
    if (part.startsWith(target)) return decodeURIComponent(part.slice(target.length));
  }
  return "";
}

// Returns saved language.
function getSavedLanguage(): LanguageCode {
  try {
    const fromStorage = asLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {}

  const fromCookie = asLanguage(readCookie(LANGUAGE_STORAGE_KEY));
  if (fromCookie) return fromCookie;

  const fromHtml = asLanguage(document.documentElement.lang);
  if (fromHtml) return fromHtml;

  return "en";
}

// Handles set element text.
function setElementText(element: Element, key: string, lang: LanguageCode) {
  const fallback = element.getAttribute("data-i18n-default") ?? element.textContent ?? "";
  if (!element.hasAttribute("data-i18n-default")) element.setAttribute("data-i18n-default", fallback);
  element.textContent = translate(lang, key, fallback);
}

// Handles set element attr.
function setElementAttr(element: Element, dataAttr: string, targetAttr: string, lang: LanguageCode) {
  const key = element.getAttribute(dataAttr);
  if (!key) return;

  const fallbackAttr = `${dataAttr}-default`;
  const fallback = element.getAttribute(fallbackAttr) ?? element.getAttribute(targetAttr) ?? "";
  if (!element.hasAttribute(fallbackAttr)) element.setAttribute(fallbackAttr, fallback);

  element.setAttribute(targetAttr, translate(lang, key, fallback));
}

// Applies translations to scope.
function applyTranslationsToScope(root: ParentNode, lang: LanguageCode) {
  // Applies on element.
  const applyOnElement = (element: Element) => {
    const textKey = element.getAttribute("data-i18n");
    if (textKey) setElementText(element, textKey, lang);

    if (element.hasAttribute("data-i18n-aria-label")) {
      setElementAttr(element, "data-i18n-aria-label", "aria-label", lang);
    }

    if (element.hasAttribute("data-i18n-title")) {
      setElementAttr(element, "data-i18n-title", "title", lang);
    }

    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      if (element.hasAttribute("data-i18n-placeholder")) {
        setElementAttr(element, "data-i18n-placeholder", "placeholder", lang);
      }
    }
  };

  if (root instanceof Element) {
    applyOnElement(root);
  }

  root.querySelectorAll<HTMLElement>("[data-i18n], [data-i18n-aria-label], [data-i18n-title], [data-i18n-placeholder]").forEach((el) => {
    applyOnElement(el);
  });
}

// Applies translations.
function applyTranslations(root: ParentNode = document) {
  const lang = getSavedLanguage();
  applyTranslationsToScope(root, lang);
}

// Renders the language runtime component.
export default function LanguageRuntime() {
  useEffect(() => {
    applyTranslations(document);

    // Handles on change.
    const onChange = () => applyTranslations(document);
    window.addEventListener(LANGUAGE_EVENT_NAME, onChange);

    let frame = 0;
    const pendingRoots = new Set<Element>();

    // Handles flush.
    const flush = () => {
      frame = 0;
      const lang = getSavedLanguage();
      for (const root of pendingRoots) {
        applyTranslationsToScope(root, lang);
      }
      pendingRoots.clear();
    };

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof Element) pendingRoots.add(node);
        }
      }

      if (pendingRoots.size === 0 || frame) return;
      frame = window.requestAnimationFrame(flush);
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
    });

    return () => {
      window.removeEventListener(LANGUAGE_EVENT_NAME, onChange);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
