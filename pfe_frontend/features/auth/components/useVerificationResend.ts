"use client";

import { useCallback, useEffect, useState } from "react";

// Resolves cooldown seconds.
function resolveCooldownSeconds(rawValue: unknown, fallback = 45) {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.trunc(parsed));
}

// Parses wait seconds from error.
function parseWaitSecondsFromError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const match = message.match(/wait\s+(\d+)s/i);
  if (!match) return null;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds)) return null;
  return Math.max(1, Math.trunc(seconds));
}

// Handles use verification resend.
export function useVerificationResend() {
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;

    const intervalId = window.setInterval(() => {
      setCooldownSeconds((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [cooldownSeconds]);

  const setCooldownFromResponse = useCallback((rawValue: unknown, fallback = 45) => {
    setCooldownSeconds(resolveCooldownSeconds(rawValue, fallback));
  }, []);

  const syncCooldownFromError = useCallback((error: unknown) => {
    const seconds = parseWaitSecondsFromError(error);
    if (!seconds) return null;
    setCooldownSeconds(seconds);
    return seconds;
  }, []);

  return {
    cooldownSeconds,
    isCoolingDown: cooldownSeconds > 0,
    loading,
    setLoading,
    setCooldownFromResponse,
    syncCooldownFromError,
  };
}
