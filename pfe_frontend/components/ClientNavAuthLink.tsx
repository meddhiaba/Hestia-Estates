"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import Icon from "@/components/Icon";
import { apiFetchClient } from "@/lib/api/client";
import {
  clearClientAuthStateCache,
  readClientAuthStateCache,
  writeClientAuthStateCache,
  type ClientAuthState,
} from "@/lib/clientAuthState";

// Detects client auth state.
async function detectClientAuthState(): Promise<ClientAuthState> {
  const cachedState = readClientAuthStateCache();
  if (cachedState) return cachedState;

  try {
    const payload = await apiFetchClient<{ success?: boolean; data?: unknown }>("/auth/me", {
      method: "GET",
    });
    const state: ClientAuthState = payload?.success && payload?.data ? "client" : "guest";
    if (state === "client") {
      writeClientAuthStateCache("client");
    } else {
      clearClientAuthStateCache();
    }
    return state;
  } catch {
    clearClientAuthStateCache();
    return "guest";
  }
}

// Renders the profile link component.
function ProfileLink({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link
      href="/dashboard"
      className={
        mobile
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-brand/10 hover:text-brand"
          : "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-brand/30 bg-brand/10 px-3 text-sm font-medium text-brand transition hover:bg-brand/15"
      }
      data-i18n-aria-label="nav.profile"
      aria-label="Profile"
    >
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-brand/30 bg-surface text-brand">
        <Icon name="user" className="size-4" />
      </span>
      <span data-i18n="nav.profile">Profile</span>
    </Link>
  );
}

// Renders the sign up link component.
function SignUpLink({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link
      href="/auth/register"
      className={
        mobile
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-brand/10 hover:text-brand"
          : "inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition hover:border-brand/50 hover:text-brand"
      }
    >
      <span data-i18n="nav.signUp">Sign Up</span>
    </Link>
  );
}

// Renders the logout button component.
function LogoutButton({ mobile = false, onLogout }: { mobile?: boolean; onLogout: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Handles logout.
  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      await apiFetchClient("/auth/logout", { method: "POST" });
      clearClientAuthStateCache();
      onLogout();
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("Logout failed", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      className={
        mobile
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-brand/10 hover:text-brand"
          : "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition hover:border-brand/50 hover:text-brand"
      }
      aria-label="Logout"
    >
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-border bg-surface text-muted">
        <Icon name="right-from-bracket" className="size-3" />
      </span>
      <span data-i18n="nav.logout">{loading ? "..." : "Logout"}</span>
    </button>
  );
}

// Renders the client nav auth link component.
export default function ClientNavAuthLink({
  mobile = false,
  initialAuthState = "unknown",
}: {
  mobile?: boolean;
  initialAuthState?: ClientAuthState;
}) {
  const pathname = usePathname();
  const [authState, setAuthState] = useState<ClientAuthState>(initialAuthState);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    void detectClientAuthState().then((next) => {
      if (requestId !== requestIdRef.current) return;
      setAuthState(next);
    });
  }, [pathname]);

  useEffect(() => {
    setAuthState(initialAuthState);
  }, [initialAuthState]);

  if (authState === "client") {
    return (
      <>
        <ProfileLink mobile={mobile} />
        <LogoutButton mobile={mobile} onLogout={() => setAuthState("guest")} />
      </>
    );
  }
  return <SignUpLink mobile={mobile} />;
}
