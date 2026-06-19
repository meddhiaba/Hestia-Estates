"use client";

import { useMemo, useState } from "react";

type GovernorateOption = {
  code: string;
  label: string;
};

// Normalizes token.
function normalizeToken(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Handles tokenize input.
function tokenizeInput(value: string) {
  return value
    .split(/[;,|]/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

// Renders the governorate chips input component.
export default function GovernorateChipsInput({
  name,
  initialValue,
  options,
}: {
  name: string;
  initialValue: string;
  options: GovernorateOption[];
}) {
  const maps = useMemo(() => {
    const byCode = new Map<string, GovernorateOption>();
    const byToken = new Map<string, string>();

    for (const option of options) {
      byCode.set(option.code, option);
      byToken.set(normalizeToken(option.code), option.code);
      byToken.set(normalizeToken(option.label), option.code);
    }

    return { byCode, byToken };
  }, [options]);

  const initialCodes = useMemo(() => {
    const codes: string[] = [];
    const seen = new Set<string>();

    for (const token of tokenizeInput(initialValue)) {
      const resolved = maps.byToken.get(normalizeToken(token));
      if (!resolved || seen.has(resolved)) continue;
      seen.add(resolved);
      codes.push(resolved);
    }

    return codes;
  }, [initialValue, maps.byToken]);

  const [selectedCodes, setSelectedCodes] = useState<string[]>(initialCodes);
  const [inputValue, setInputValue] = useState("");

  // Handles add token.
  function addToken(rawToken: string) {
    const resolvedCode = maps.byToken.get(normalizeToken(rawToken));
    if (!resolvedCode) return;
    setSelectedCodes((prev) => (prev.includes(resolvedCode) ? prev : [...prev, resolvedCode]));
  }

  // Handles commit current input.
  function commitCurrentInput() {
    const tokens = tokenizeInput(inputValue);
    for (const token of tokens) {
      addToken(token);
    }
    setInputValue("");
  }

  // Handles remove code.
  function removeCode(code: string) {
    setSelectedCodes((prev) => prev.filter((item) => item !== code));
  }

  const hiddenValue = selectedCodes.join(",");

  return (
    <div className="grid gap-2">
      <input type="hidden" name={name} value={hiddenValue} />

      <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-2 py-2 shadow-sm transition focus-within:border-brand/40">
        {selectedCodes.map((code) => {
          const label = maps.byCode.get(code)?.label || code;
          return (
            <span
              key={code}
              className="inline-flex items-center gap-1 rounded-full border border-brand/25 bg-brand/10 px-2.5 py-1 text-xs font-medium text-foreground"
            >
              {label}
              <button
                type="button"
                onClick={() => removeCode(code)}
                className="inline-flex size-4 items-center justify-center rounded-full text-[10px] text-muted transition hover:bg-brand/15 hover:text-foreground"
                aria-label={`Remove ${label}`}
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </span>
          );
        })}

        <input
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onBlur={commitCurrentInput}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "," || event.key === ";") {
              event.preventDefault();
              commitCurrentInput();
              return;
            }
            if (event.key === "Backspace" && !inputValue && selectedCodes.length > 0) {
              removeCode(selectedCodes[selectedCodes.length - 1]);
            }
          }}
          list="governorate-options"
          placeholder={selectedCodes.length > 0 ? "Add another governorate..." : "Ex: Tunis, Sousse"}
          className="h-8 min-w-[180px] flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted"
        />
      </div>

      <datalist id="governorate-options">
        {options.map((option) => (
          <option key={option.code} value={option.label} />
        ))}
      </datalist>

      <span className="text-xs text-muted">Use comma or Enter to add multiple governorates.</span>
    </div>
  );
}
