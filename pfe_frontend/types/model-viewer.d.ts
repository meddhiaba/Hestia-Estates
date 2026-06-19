import * as React from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        src?: string;
        alt?: string;
        poster?: string;
        loading?: "eager" | "lazy" | "auto";
        reveal?: "auto" | "interaction" | "manual";
        "camera-controls"?: boolean;
        "touch-action"?: string;
        "interaction-prompt"?: "auto" | "none";
        "shadow-intensity"?: string | number;
        exposure?: string | number;
        "environment-image"?: string;
        "auto-rotate"?: boolean;
        autoplay?: boolean;
        ar?: boolean;
        "ar-modes"?: string;
        style?: React.CSSProperties;
      };
    }
  }
}

export {};