"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Props = {
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  fallbackSrc?: string;
  width?: number;
  height?: number;
  sizes?: string;
  quality?: number;
};

// Renders the img with fallback component.
export default function ImgWithFallback({
  src,
  alt,
  className,
  loading = "lazy",
  referrerPolicy,
  fallbackSrc = "/images/property-placeholder.svg",
  width = 960,
  height = 660,
  sizes = "(max-width: 640px) 94vw, (max-width: 1024px) 48vw, (max-width: 1536px) 32vw, 380px",
  quality = 46,
}: Props) {
  const safeSrc = src || fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState(safeSrc);

  useEffect(() => {
    setCurrentSrc(safeSrc);
  }, [safeSrc]);

  const localImage = currentSrc.startsWith("/");
  const remoteAllowedHosts = new Set(["localhost", "127.0.0.1", "images.unsplash.com"]);
  // Handles can use remote next image.
  const canUseRemoteNextImage = (() => {
    if (!currentSrc.startsWith("http://") && !currentSrc.startsWith("https://")) return false;
    try {
      const parsed = new URL(currentSrc);
      return remoteAllowedHosts.has(parsed.hostname);
    } catch {
      return false;
    }
  })();
  const canUseNextImage = localImage || canUseRemoteNextImage;

  if (canUseNextImage) {
    return (
      <Image
        src={currentSrc}
        alt={alt}
        className={className}
        width={width}
        height={height}
        sizes={sizes}
        quality={quality}
        loading={loading}
        onError={() => {
          if (currentSrc === fallbackSrc) return;
          setCurrentSrc(fallbackSrc);
        }}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      src={currentSrc}
      className={className}
      loading={loading}
      referrerPolicy={referrerPolicy}
      decoding="async"
      onError={() => {
        if (currentSrc === fallbackSrc) return;
        setCurrentSrc(fallbackSrc);
      }}
    />
  );
}
