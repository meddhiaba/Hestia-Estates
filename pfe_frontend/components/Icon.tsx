import type { SVGProps } from "react";

export type IconName =
  | "user"
  | "menu"
  | "instagram"
  | "facebook"
  | "linkedin"
  | "chevron-right"
  | "cookie"
  | "phone"
  | "mail"
  | "location"
  | "sun"
  | "moon"
  | "language"
  | "accessibility"
  | "x"
  | "shield"
  | "key"
  | "handshake"
  | "house"
  | "check"
  | "tag"
  | "building"
  | "arrow-right"
  | "right-from-bracket";

type Props = Omit<SVGProps<SVGSVGElement>, "children"> & {
  name: IconName;
  decorative?: boolean;
};

// Renders the icon component.
export default function Icon({ name, decorative = true, className = "", ...rest }: Props) {
  const shared = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  const accessibilityProps = decorative ? { "aria-hidden": "true" as const } : { role: "img" as const };

  switch (name) {
    case "user":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <circle cx="12" cy="8" r="3.5" {...shared} />
          <path d="M5 20a7 7 0 0 1 14 0" {...shared} />
        </svg>
      );
    case "menu":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M4 7h16M4 12h16M4 17h16" {...shared} />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" {...shared} />
          <circle cx="12" cy="12" r="4" {...shared} />
          <circle cx="17.3" cy="6.7" r="0.9" fill="currentColor" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M14 8h3V4h-3a5 5 0 0 0-5 5v3H6v4h3v4h4v-4h3.2l.8-4H13V9a1 1 0 0 1 1-1Z" fill="currentColor" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M6.7 8.3a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Zm-1.6 2.2h3.2v9H5.1v-9Zm5.2 0h3.1v1.3c.6-1 1.8-1.6 3.2-1.6 3 0 3.5 2 3.5 4.6v4.7h-3.2v-4.2c0-1 0-2.3-1.4-2.3s-1.6 1.1-1.6 2.2v4.3h-3.2v-9Z" fill="currentColor" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m9 6 6 6-6 6" {...shared} />
        </svg>
      );
    case "cookie":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M14.5 3a3.5 3.5 0 1 0 4.2 4.2A8 8 0 1 1 14.5 3Z" {...shared} />
          <circle cx="9.2" cy="10.2" r="0.9" fill="currentColor" />
          <circle cx="12.3" cy="13.5" r="1" fill="currentColor" />
          <circle cx="8.6" cy="15.4" r="0.8" fill="currentColor" />
        </svg>
      );
    case "phone":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M5.8 3.5h3l1.3 4-1.8 1.8a14 14 0 0 0 6.3 6.3l1.8-1.8 4 1.3v3A1.8 1.8 0 0 1 18.7 20 15.2 15.2 0 0 1 4 5.3a1.8 1.8 0 0 1 1.8-1.8Z" {...shared} />
        </svg>
      );
    case "mail":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <rect x="3" y="5" width="18" height="14" rx="2" {...shared} />
          <path d="m4 7 8 6 8-6" {...shared} />
        </svg>
      );
    case "location":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" {...shared} />
          <circle cx="12" cy="11" r="2.3" {...shared} />
        </svg>
      );
    case "sun":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <circle cx="12" cy="12" r="4" {...shared} />
          <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" {...shared} />
        </svg>
      );
    case "moon":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M20 13.2A8 8 0 1 1 10.8 4a6.5 6.5 0 0 0 9.2 9.2Z" {...shared} />
        </svg>
      );
    case "language":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M4 7h8M8 5v2m2 0a11 11 0 0 1-2.6 6.4A11 11 0 0 1 5 10.5m8.5 9.5 3.8-10 3.8 10m-6.3-3h5" {...shared} />
        </svg>
      );
    case "accessibility":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <circle cx="12" cy="4.8" r="1.8" {...shared} />
          <path d="M6 8.5h12M12 8.5v11M8.5 19l3.5-5 3.5 5" {...shared} />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m6 6 12 12M18 6 6 18" {...shared} />
        </svg>
      );
    case "shield":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m12 3 7 3v5c0 5-3.4 8.3-7 10-3.6-1.7-7-5-7-10V6l7-3Z" {...shared} />
          <path d="M12 7v8" {...shared} />
        </svg>
      );
    case "key":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <circle cx="8.5" cy="12.5" r="3.5" {...shared} />
          <path d="M12 12.5h9M18 12.5V15M21 12.5V14.2" {...shared} />
        </svg>
      );
    case "handshake":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m4 12 4-4 3 3 3-3 6 6-2.8 2.8a2.2 2.2 0 0 1-3.1 0L12 14.5l-1.2 1.2a2.2 2.2 0 0 1-3.1 0L4 12Z" {...shared} />
        </svg>
      );
    case "house":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m3 11 9-7 9 7M6 10.5V20h12v-9.5M10 20v-5h4v5" {...shared} />
        </svg>
      );
    case "check":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="m5 12 4 4 10-10" {...shared} />
        </svg>
      );
    case "tag":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M20 13 11 22 2 13V4h9l9 9Z" {...shared} />
          <circle cx="7.5" cy="7.5" r="1.3" {...shared} />
        </svg>
      );
    case "building":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M4 21V5l8-2v18M12 9h8v12M7 9h2M7 13h2M7 17h2M15 13h2M15 17h2" {...shared} />
        </svg>
      );
    case "arrow-right":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M5 12h14m-5-5 5 5-5 5" {...shared} />
        </svg>
      );
    case "right-from-bracket":
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" {...shared} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} {...accessibilityProps} {...rest}>
          <circle cx="12" cy="12" r="9" {...shared} />
        </svg>
      );
  }
}
