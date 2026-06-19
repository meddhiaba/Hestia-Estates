"use client";

// Renders the visibility toggle button component.
export default function VisibilityToggleButton({
  visible,
  onToggle,
  className = "",
}: {
  visible: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? "Hide value" : "Show value"}
      title={visible ? "Hide" : "Show"}
      className={`inline-flex h-8 items-center justify-center rounded-lg border border-border/70 bg-surface px-2 text-xs font-medium text-muted transition hover:bg-surface-2/60 ${className}`}
    >
      <i className={`fa-regular ${visible ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
      <span className="ml-1">{visible ? "Hide" : "Show"}</span>
    </button>
  );
}

