"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { buttonStyles } from "@/components/ui/Button";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";
import { ApiError } from "@/lib/api/types";

const FAVORITE_UPDATE_EVENT = "favorite:update";

type FavoriteUpdateDetail = {
  propertyId: string;
  isFavorite: boolean;
};

// Handles emit favorite update.
function emitFavoriteUpdate(detail: FavoriteUpdateDetail) {
  window.dispatchEvent(new CustomEvent<FavoriteUpdateDetail>(FAVORITE_UPDATE_EVENT, { detail }));
}

// Renders the favorite property button component.
export default function FavoritePropertyButton({
  propertyId,
  initialIsFavorite = false,
  showLabel = false,
  refreshOnUnfavorite = false,
  refreshOnToggle = false,
  className,
}: {
  propertyId: string;
  initialIsFavorite?: boolean;
  showLabel?: boolean;
  refreshOnUnfavorite?: boolean;
  refreshOnToggle?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [isFavorite, setIsFavorite] = useState(Boolean(initialIsFavorite));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsFavorite(Boolean(initialIsFavorite));
  }, [initialIsFavorite]);

  useEffect(() => {
    // Handles sync.
    const sync = (event: Event) => {
      // Handles detail.
      const detail = (event as CustomEvent<FavoriteUpdateDetail>).detail;
      if (!detail || detail.propertyId !== propertyId) return;
      setIsFavorite(Boolean(detail.isFavorite));
    };

    window.addEventListener(FAVORITE_UPDATE_EVENT, sync);
    return () => window.removeEventListener(FAVORITE_UPDATE_EVENT, sync);
  }, [propertyId]);

  const loginHref = useMemo(() => {
    const currentPath = typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}${window.location.hash}`
      : pathname || "/properties";
    return `/auth/login?next=${encodeURIComponent(currentPath)}`;
  }, [pathname]);

  const a11yLabel = isFavorite ? "Remove from saved properties" : "Save this property";

  // Handles on toggle.
  async function onToggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (pending) return;

    setPending(true);
    setError(null);

    try {
      if (isFavorite) {
        await apiFetchClient(`/client-portal/favorites/${propertyId}`, {
          method: "DELETE",
        });
      } else {
        await apiFetchClient("/client-portal/favorites", {
          method: "POST",
          body: JSON.stringify({ property_id: propertyId }),
        });
      }

      const nextValue = !isFavorite;
      setIsFavorite(nextValue);
      emitFavoriteUpdate({ propertyId, isFavorite: nextValue });

      if (refreshOnToggle || (refreshOnUnfavorite && !nextValue)) {
        router.refresh();
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.push(loginHref);
        return;
      }

      const display = toDisplayError(err, "We could not update your saved properties right now. Please try again.", {
        context: "FavoritePropertyButton.onToggle",
      });
      setError(display.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-1">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isFavorite}
        aria-label={a11yLabel}
        title={a11yLabel}
        disabled={pending}
        className={
          className ||
          buttonStyles({ variant: "secondary", size: "sm", className: "px-3 disabled:opacity-70" })
        }
      >
        <i className={`${isFavorite ? "fa-solid" : "fa-regular"} fa-heart`} aria-hidden="true" />
        {showLabel ? <span>{pending ? "Saving..." : isFavorite ? "Saved" : "Save"}</span> : null}
      </button>

      {showLabel && error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
