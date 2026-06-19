"use client";

import { useEffect, useState } from "react";

import { buttonStyles } from "@/components/ui/Button";
import { readCompareIds, writeCompareIds } from "@/features/compare/compare";

// Renders the compare button component.
export default function CompareButton({
  propertyId,
  label,
  className,
  showLabel = false,
}: {
  propertyId: string;
  label?: string;
  className?: string;
  showLabel?: boolean;
}) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    // Handles sync.
    const sync = () => {
      const ids = readCompareIds();
      setActive(ids.includes(propertyId));
    };
    sync();
    window.addEventListener("compare:update", sync);
    return () => window.removeEventListener("compare:update", sync);
  }, [propertyId]);

  // Handles toggle.
  function toggle() {
    const ids = readCompareIds();
    if (ids.includes(propertyId)) {
      writeCompareIds(ids.filter((id) => id !== propertyId));
    } else {
      writeCompareIds([...ids, propertyId].slice(0, 6));
    }
  }

  const a11y = label || (active ? "Remove from comparison" : "Add to comparison");

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={a11y}
      title={a11y}
      className={
        className ||
        buttonStyles({ variant: "secondary", size: "md", className: "px-3" })
      }
    >
      <i className={`${active ? "fa-solid" : "fa-regular"} fa-square-check`} aria-hidden="true" />
      <span className="sr-only">{a11y}</span>
      <span className={showLabel ? "inline" : "hidden sm:inline"}>{active ? "In comparison" : "Compare"}</span>
    </button>
  );
}

