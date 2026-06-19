type MediaViewerFallbackProps = {
  label: string;
  className?: string;
};

// Renders the media viewer fallback component.
export default function MediaViewerFallback({
  label,
  className,
}: MediaViewerFallbackProps) {
  return (
    <div
      className={[
        "flex h-full w-full items-center justify-center bg-surface-2 text-sm font-medium text-muted",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {label}
    </div>
  );
}
