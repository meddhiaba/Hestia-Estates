"use client";

import "@photo-sphere-viewer/core/index.css";

import { useEffect, useRef, useState } from "react";
import type { Viewer } from "@photo-sphere-viewer/core";

import ImgWithFallback from "@/components/ImgWithFallback";

type Property360ViewerProps = {
  src: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
};

type ViewerState = "idle" | "checking" | "loading" | "ready" | "error";

// Loads an image and returns its decoded dimensions.
function loadImageDimensions(url: string, signal?: AbortSignal) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    let settled = false;

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      if (signal) {
        signal.removeEventListener("abort", handleAbort);
      }
    };

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback();
    };

    const handleAbort = () => {
      finish(() => reject(new DOMException("Image load aborted.", "AbortError")));
    };

    img.onload = () => {
      finish(() =>
        resolve({
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        }),
      );
    };

    img.onerror = () => {
      finish(() => reject(new Error("Browser could not decode this image.")));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    if (url.startsWith("http://") || url.startsWith("https://")) {
      img.crossOrigin = "anonymous";
    }
    img.src = url;
  });
}

// Renders the property360 viewer component.
export default function Property360Viewer({
  src,
  alt,
  className,
  fallbackSrc = "/images/property-placeholder.svg",
}: Property360ViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [viewerState, setViewerState] = useState<ViewerState>("idle");
  const [errorTitle, setErrorTitle] = useState("");
  const [errorDetails, setErrorDetails] = useState("");
  const [debugDetails, setDebugDetails] = useState("");

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    // Handles destroy viewer.
    const destroyViewer = () => {
      if (viewerRef.current) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };

    // Handles fail.
    const fail = (title: string, details = "") => {
      if (cancelled) return;
      setViewerState("error");
      setErrorTitle(title);
      setErrorDetails(details);
    };

    // Handles init viewer.
    async function initViewer() {
      destroyViewer();

      if (!src) {
        fail("Missing 360 image URL.");
        return;
      }

      if (!containerRef.current) {
        fail("360 viewer container is not mounted.");
        return;
      }

      try {
        setViewerState("checking");
        setErrorTitle("");
        setErrorDetails("");
        setDebugDetails("");
        const dimensions = await loadImageDimensions(src, controller.signal);
        const ratio = dimensions.height > 0 ? dimensions.width / dimensions.height : 0;

        if (ratio < 1.7 || ratio > 2.3) {
          console.warn("360 image ratio is not close to 2:1.", {
            src,
            width: dimensions.width,
            height: dimensions.height,
            ratio,
          });
        }

        setDebugDetails(
          `src=${src}, dimensions=${dimensions.width}x${dimensions.height}, ratio=${ratio.toFixed(3)}`,
        );

        if (cancelled || !containerRef.current) return;

        setViewerState("loading");

        const { EquirectangularAdapter, Viewer } = await import("@photo-sphere-viewer/core");

        if (cancelled || !containerRef.current) return;

        const viewer = new Viewer({
          container: containerRef.current,
          adapter: EquirectangularAdapter,
          panorama: src,
          defaultYaw: 0,
          defaultPitch: 0,
          defaultZoomLvl: 0,
          mousewheel: true,
          touchmoveTwoFingers: false,
          navbar: ["zoom", "move", "fullscreen"],
        });

        const anyViewer = viewer as unknown as {
          addEventListener?: (event: string, handler: (event: unknown) => void) => void;
        };
        if (typeof anyViewer.addEventListener === "function") {
          anyViewer.addEventListener("ready", () => {
            if (cancelled) return;
            setViewerState("ready");
          });
          anyViewer.addEventListener("panorama-error", (event) => {
            if (cancelled) return;
            console.error("Photo Sphere panorama-error:", event);
            fail("Photo Sphere failed to render the panorama.", `src=${src}`);
          });
        }

        viewerRef.current = viewer;
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          return;
        }

        console.error("Failed to initialize 360 viewer:", {
          src,
          error,
        });

        if (!cancelled) {
          fail(
            "Photo Sphere initialization failed.",
            error instanceof Error ? error.message : "Unknown 360 viewer error.",
          );
        }
      }
    }

    initViewer();

    return () => {
      cancelled = true;
      controller.abort();
      destroyViewer();
    };
  }, [src]);

  useEffect(() => {
    // Handles resize.
    function handleResize() {
      if (viewerRef.current) {
        viewerRef.current.autoSize();
      }
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (viewerState === "error") {
    return (
      <div className={`relative h-full min-h-[320px] w-full overflow-hidden rounded-2xl bg-gray-100 ${className || ""}`}>
        <ImgWithFallback
          src={src || fallbackSrc}
          alt={alt}
          className="h-full min-h-[320px] w-full object-cover"
          fallbackSrc={fallbackSrc}
        />

        <div className="absolute inset-x-3 bottom-3 z-20 rounded-xl bg-black/75 p-3 text-xs text-white shadow-lg">
          <div className="font-semibold">360 preview unavailable</div>
          <div className="mt-1 break-words opacity-90">
            We could not display this 360 image right now. Please try again later.
          </div>
          {process.env.NODE_ENV !== "production" ? (
            <div className="mt-1 break-words opacity-70">
              {errorTitle || errorDetails || debugDetails || "No debug details"}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative h-full min-h-[320px] w-full overflow-hidden rounded-2xl bg-gray-100 ${className || ""}`}>
      {viewerState !== "ready" ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/5 text-sm text-gray-600">
          {viewerState === "checking" ? "Checking 360 image..." : "Loading 360 viewer..."}
        </div>
      ) : null}

      <div
        ref={containerRef}
        className="h-full min-h-[320px] w-full"
        aria-label={alt}
        role="img"
      />
    </div>
  );
}
