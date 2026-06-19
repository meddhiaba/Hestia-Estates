"use client";

import { useCallback, useEffect, useRef } from "react";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type A11yPrefs = {
  font: "default" | "lg" | "xl";
  contrast: "normal" | "high";
  targets: "normal" | "big";
  motion: "system" | "reduce";
  links: "normal" | "underline";
  spacing: "normal" | "relaxed";
  focus: "normal" | "thick";
  readingFont: "default" | "dyslexia";
  highlight: "normal" | "interactive";
  guide: "off" | "on";
  color: "normal" | "grayscale";
  effects: "normal" | "quiet";
};

const STORAGE_KEY = "a11y";

const DEFAULT_PREFS: A11yPrefs = {
  font: "default",
  contrast: "normal",
  targets: "normal",
  motion: "system",
  links: "normal",
  spacing: "normal",
  focus: "normal",
  readingFont: "default",
  highlight: "normal",
  guide: "off",
  color: "normal",
  effects: "normal",
};

// Normalizes prefs.
function normalizePrefs(obj: Partial<A11yPrefs> | null | undefined): A11yPrefs {
  const font = obj?.font === "lg" || obj?.font === "xl" ? obj.font : "default";
  const contrast = obj?.contrast === "high" ? "high" : "normal";
  const targets = obj?.targets === "big" ? "big" : "normal";
  const motion = obj?.motion === "reduce" ? "reduce" : "system";
  const links = obj?.links === "underline" ? "underline" : "normal";
  const spacing = obj?.spacing === "relaxed" ? "relaxed" : "normal";
  const focus = obj?.focus === "thick" ? "thick" : "normal";
  const readingFont = obj?.readingFont === "dyslexia" ? "dyslexia" : "default";
  const highlight = obj?.highlight === "interactive" ? "interactive" : "normal";
  const guide = obj?.guide === "on" ? "on" : "off";
  const color = obj?.color === "grayscale" ? "grayscale" : "normal";
  const effects = obj?.effects === "quiet" ? "quiet" : "normal";

  return {
    font,
    contrast,
    targets,
    motion,
    links,
    spacing,
    focus,
    readingFont,
    highlight,
    guide,
    color,
    effects,
  };
}

// Handles safe parse prefs.
function safeParsePrefs(raw: string | null): A11yPrefs | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as Partial<A11yPrefs> | null;
    if (!obj || typeof obj !== "object") return null;
    return normalizePrefs(obj);
  } catch {
    return null;
  }
}

// Applies to dom.
function applyToDom(prefs: A11yPrefs) {
  const root = document.documentElement;

  if (prefs.font === "default") delete root.dataset.a11yFont;
  else root.dataset.a11yFont = prefs.font;

  if (prefs.contrast === "normal") delete root.dataset.a11yContrast;
  else root.dataset.a11yContrast = prefs.contrast;

  if (prefs.targets === "normal") delete root.dataset.a11yTargets;
  else root.dataset.a11yTargets = prefs.targets;

  if (prefs.motion === "system") delete root.dataset.a11yMotion;
  else root.dataset.a11yMotion = prefs.motion;

  if (prefs.links === "normal") delete root.dataset.a11yLinks;
  else root.dataset.a11yLinks = prefs.links;

  if (prefs.spacing === "normal") delete root.dataset.a11ySpacing;
  else root.dataset.a11ySpacing = prefs.spacing;

  if (prefs.focus === "normal") delete root.dataset.a11yFocus;
  else root.dataset.a11yFocus = prefs.focus;

  if (prefs.readingFont === "default") delete root.dataset.a11yReadingFont;
  else root.dataset.a11yReadingFont = prefs.readingFont;

  if (prefs.highlight === "normal") delete root.dataset.a11yHighlight;
  else root.dataset.a11yHighlight = prefs.highlight;

  if (prefs.guide === "off") delete root.dataset.a11yGuide;
  else root.dataset.a11yGuide = prefs.guide;

  if (prefs.color === "normal") delete root.dataset.a11yColor;
  else root.dataset.a11yColor = prefs.color;

  if (prefs.effects === "normal") delete root.dataset.a11yEffects;
  else root.dataset.a11yEffects = prefs.effects;
}

// Persists persist.
function persist(prefs: A11yPrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
}

// Renders the accessibility controls component.
export default function AccessibilityControls() {
  const fontRef = useRef<HTMLSelectElement | null>(null);
  const contrastRef = useRef<HTMLSelectElement | null>(null);
  const targetsRef = useRef<HTMLSelectElement | null>(null);
  const motionRef = useRef<HTMLSelectElement | null>(null);
  const linksRef = useRef<HTMLSelectElement | null>(null);
  const spacingRef = useRef<HTMLSelectElement | null>(null);
  const focusRef = useRef<HTMLSelectElement | null>(null);
  const readingFontRef = useRef<HTMLSelectElement | null>(null);
  const highlightRef = useRef<HTMLSelectElement | null>(null);
  const guideRef = useRef<HTMLSelectElement | null>(null);
  const colorRef = useRef<HTMLSelectElement | null>(null);
  const effectsRef = useRef<HTMLSelectElement | null>(null);

  const syncRefs = useCallback((next: A11yPrefs) => {
    if (fontRef.current) fontRef.current.value = next.font;
    if (contrastRef.current) contrastRef.current.value = next.contrast;
    if (targetsRef.current) targetsRef.current.value = next.targets;
    if (motionRef.current) motionRef.current.value = next.motion;
    if (linksRef.current) linksRef.current.value = next.links;
    if (spacingRef.current) spacingRef.current.value = next.spacing;
    if (focusRef.current) focusRef.current.value = next.focus;
    if (readingFontRef.current) readingFontRef.current.value = next.readingFont;
    if (highlightRef.current) highlightRef.current.value = next.highlight;
    if (guideRef.current) guideRef.current.value = next.guide;
    if (colorRef.current) colorRef.current.value = next.color;
    if (effectsRef.current) effectsRef.current.value = next.effects;
  }, []);

  useEffect(() => {
    const stored = safeParsePrefs(localStorage.getItem(STORAGE_KEY));
    const next = stored || DEFAULT_PREFS;
    applyToDom(next);
    syncRefs(next);
  }, [syncRefs]);

  // Updates update.
  function update(next: A11yPrefs) {
    const normalized = normalizePrefs(next);
    applyToDom(normalized);
    persist(normalized);
    syncRefs(normalized);
  }

  // Reads current.
  function readCurrent(): A11yPrefs {
    return normalizePrefs({
      font: fontRef.current?.value as A11yPrefs["font"] | undefined,
      contrast: contrastRef.current?.value as A11yPrefs["contrast"] | undefined,
      targets: targetsRef.current?.value as A11yPrefs["targets"] | undefined,
      motion: motionRef.current?.value as A11yPrefs["motion"] | undefined,
      links: linksRef.current?.value as A11yPrefs["links"] | undefined,
      spacing: spacingRef.current?.value as A11yPrefs["spacing"] | undefined,
      focus: focusRef.current?.value as A11yPrefs["focus"] | undefined,
      readingFont: readingFontRef.current?.value as A11yPrefs["readingFont"] | undefined,
      highlight: highlightRef.current?.value as A11yPrefs["highlight"] | undefined,
      guide: guideRef.current?.value as A11yPrefs["guide"] | undefined,
      color: colorRef.current?.value as A11yPrefs["color"] | undefined,
      effects: effectsRef.current?.value as A11yPrefs["effects"] | undefined,
    });
  }

  const sectionCardClass = "min-w-0 rounded-xl border border-border bg-surface-2/40 p-4";
  const fieldClass = "grid min-w-0 gap-2";
  const selectClass = "h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3 shadow-sm transition focus:border-brand/40";

  return (
    <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold" data-i18n="a11y.controls.title">Easy mode</h2>
        <p className="text-sm text-muted" data-i18n="a11y.controls.text">
          Bigger text, stronger contrast, larger controls, and optional reduced motion.
        </p>
      </div>

      <div className="mt-5 min-w-0 space-y-4">
        <section className={sectionCardClass}>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Quick setup</h3>
          <p className="mt-1 text-xs text-muted">Apply a preset or restore default accessibility preferences.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                update({
                  font: "xl",
                  contrast: "high",
                  targets: "big",
                  motion: "reduce",
                  links: "underline",
                  spacing: "relaxed",
                  focus: "thick",
                  readingFont: "dyslexia",
                  highlight: "interactive",
                  guide: "off",
                  color: "normal",
                  effects: "quiet",
                })
              }
              className="inline-flex h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-center text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md active:translate-y-0"
            >
              <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> <span data-i18n="a11y.controls.seniorMode">Senior mode</span>
            </button>
            <button
              type="button"
              onClick={() => update(DEFAULT_PREFS)}
              className="inline-flex h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-center text-sm font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md active:translate-y-0 disabled:opacity-60"
            >
              <span data-i18n="a11y.controls.reset">Reset</span>
            </button>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <section className={sectionCardClass}>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Reading comfort</h3>
            <div className="mt-3 grid gap-3">
              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.language">Language</span>
                <p className="mb-1 text-xs text-muted">Change the language of the interface.</p>
                <LanguageSwitcher showUi withScript={false} className="w-full justify-between" />
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.textSize">Text size</span>
                <p className="mb-1 text-xs text-muted">Adjust the size of all text on the site.</p>
                <select ref={fontRef} className={selectClass} defaultValue={DEFAULT_PREFS.font} onChange={() => update(readCurrent())}>
                  <option value="default" data-i18n="a11y.controls.default">Default</option>
                  <option value="lg" data-i18n="a11y.controls.large">Large</option>
                  <option value="xl" data-i18n="a11y.controls.extraLarge">Extra large</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.reading">Reading spacing</span>
                <p className="mb-1 text-xs text-muted">Increase line spacing for easier reading.</p>
                <select ref={spacingRef} className={selectClass} defaultValue={DEFAULT_PREFS.spacing} onChange={() => update(readCurrent())}>
                  <option value="normal" data-i18n="a11y.controls.normalSpacing">Normal spacing</option>
                  <option value="relaxed" data-i18n="a11y.controls.relaxedSpacing">Relaxed spacing</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold">Reading font</span>
                <p className="mb-1 text-xs text-muted">Switch to a font designed for dyslexia.</p>
                <select ref={readingFontRef} className={selectClass} defaultValue={DEFAULT_PREFS.readingFont} onChange={() => update(readCurrent())}>
                  <option value="default">Default</option>
                  <option value="dyslexia">Dyslexia-friendly</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold">Reading guide</span>
                <p className="mb-1 text-xs text-muted">Show a horizontal line to help you track lines of text.</p>
                <select ref={guideRef} className={selectClass} defaultValue={DEFAULT_PREFS.guide} onChange={() => update(readCurrent())}>
                  <option value="off">Off</option>
                  <option value="on">On</option>
                </select>
              </label>
            </div>
          </section>

          <section className={sectionCardClass}>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Visibility</h3>
            <div className="mt-3 grid gap-3">
              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.contrast">Contrast</span>
                <p className="mb-1 text-xs text-muted">Enhance the contrast between text and background.</p>
                <select ref={contrastRef} className={selectClass} defaultValue={DEFAULT_PREFS.contrast} onChange={() => update(readCurrent())}>
                  <option value="normal" data-i18n="a11y.controls.normal">Normal</option>
                  <option value="high" data-i18n="a11y.controls.highContrast">High contrast</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.links">Links underline</span>
                <p className="mb-1 text-xs text-muted">Always underline links to make them easier to spot.</p>
                <select ref={linksRef} className={selectClass} defaultValue={DEFAULT_PREFS.links} onChange={() => update(readCurrent())}>
                  <option value="normal" data-i18n="a11y.controls.normal">Normal</option>
                  <option value="underline" data-i18n="a11y.controls.alwaysUnderline">Always underline</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold">Highlight interactive elements</span>
                <p className="mb-1 text-xs text-muted">Draw a prominent box around links and buttons.</p>
                <select ref={highlightRef} className={selectClass} defaultValue={DEFAULT_PREFS.highlight} onChange={() => update(readCurrent())}>
                  <option value="normal">Normal</option>
                  <option value="interactive">Highlight buttons and links</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold">Color mode</span>
                <p className="mb-1 text-xs text-muted">Remove colors from the interface to reduce overstimulation.</p>
                <select ref={colorRef} className={selectClass} defaultValue={DEFAULT_PREFS.color} onChange={() => update(readCurrent())}>
                  <option value="normal">Normal</option>
                  <option value="grayscale">Grayscale</option>
                </select>
              </label>
            </div>
          </section>

          <section className={sectionCardClass}>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Interaction comfort</h3>
            <div className="mt-3 grid gap-3">
              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.controls">Controls</span>
                <p className="mb-1 text-xs text-muted">Make buttons and inputs larger for easier clicking.</p>
                <select ref={targetsRef} className={selectClass} defaultValue={DEFAULT_PREFS.targets} onChange={() => update(readCurrent())}>
                  <option value="normal" data-i18n="a11y.controls.normal">Normal</option>
                  <option value="big" data-i18n="a11y.controls.biggerButtons">Bigger buttons</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.focusRing">Focus ring</span>
                <p className="mb-1 text-xs text-muted">Make the keyboard navigation highlight much thicker.</p>
                <select ref={focusRef} className={selectClass} defaultValue={DEFAULT_PREFS.focus} onChange={() => update(readCurrent())}>
                  <option value="normal" data-i18n="a11y.controls.normal">Normal</option>
                  <option value="thick" data-i18n="a11y.controls.thickerFocus">Thicker focus</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold" data-i18n="a11y.controls.motion">Motion</span>
                <p className="mb-1 text-xs text-muted">Stop or reduce animations and scrolling effects.</p>
                <select ref={motionRef} className={selectClass} defaultValue={DEFAULT_PREFS.motion} onChange={() => update(readCurrent())}>
                  <option value="system" data-i18n="a11y.controls.followSystem">Follow system</option>
                  <option value="reduce" data-i18n="a11y.controls.reduceMotion">Reduce motion</option>
                </select>
              </label>

              <label className={fieldClass}>
                <span className="text-sm font-semibold">Visual effects</span>
                <p className="mb-1 text-xs text-muted">Remove shadows and blurs for a flatter, calmer look.</p>
                <select ref={effectsRef} className={selectClass} defaultValue={DEFAULT_PREFS.effects} onChange={() => update(readCurrent())}>
                  <option value="normal">Normal</option>
                  <option value="quiet">Quiet</option>
                </select>
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
