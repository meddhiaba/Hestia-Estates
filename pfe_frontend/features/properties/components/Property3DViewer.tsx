"use client";

import { useEffect, useRef, useState } from "react";
import ImgWithFallback from "@/components/ImgWithFallback";

type Property3DViewerProps = {
  src: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
};

type ModelState = "idle" | "registering" | "checking" | "loading" | "ready" | "external" | "error";
type ThreeObject3D = InstanceType<(typeof import("three"))["Object3D"]>;

// Returns extension from url.
function getExtensionFromUrl(src: string) {
  try {
    const url = new URL(src, window.location.origin);
    const pathname = url.pathname.toLowerCase();
    return pathname.split(".").pop() || "";
  } catch {
    const clean = src.split("?")[0].split("#")[0].toLowerCase();
    return clean.split(".").pop() || "";
  }
}

// Handles is supported model extension.
function isSupportedModelExtension(extension: string) {
  return extension === "glb" || extension === "gltf";
}

// Handles is external model extension.
function isExternalModelExtension(extension: string) {
  return extension === "obj";
}

// Handles is blob url.
function isBlobUrl(src: string) {
  return src.startsWith("blob:");
}

// Renders the property3 d viewer component.
export default function Property3DViewer({
  src,
  alt,
  className,
  fallbackSrc = "/images/property-placeholder.svg",
}: Property3DViewerProps) {
  const modelRef = useRef<HTMLElement | null>(null);
  const objContainerRef = useRef<HTMLDivElement | null>(null);
  const objCleanupRef = useRef<(() => void) | null>(null);

  const [isRegistered, setIsRegistered] = useState(false);
  const [canRenderModel, setCanRenderModel] = useState(false);
  const [modelState, setModelState] = useState<ModelState>("idle");
  const [errorTitle, setErrorTitle] = useState("");
  const [errorDetails, setErrorDetails] = useState("");
  const [debugDetails, setDebugDetails] = useState("");
  const extension = getExtensionFromUrl(src);
  const isBlobSource = isBlobUrl(src);
  const isObjSource = !isBlobSource && isExternalModelExtension(extension);
  const isGltfSource = isBlobSource || isSupportedModelExtension(extension);

  useEffect(() => {
    if (!isGltfSource) {
      setIsRegistered(false);
      return;
    }

    let cancelled = false;

    // Handles register model viewer.
    async function registerModelViewer() {
      try {
        setModelState("registering");
        setErrorTitle("");
        setErrorDetails("");
        setDebugDetails("");
        setCanRenderModel(false);

        await import("@google/model-viewer");

        if (!cancelled) {
          setIsRegistered(true);
          setModelState("idle");
        }
      } catch (error) {
        console.error("model-viewer import failed:", error);

        if (!cancelled) {
          setIsRegistered(false);
          setModelState("error");
          setErrorTitle("Failed to load model-viewer library.");
          setErrorDetails(error instanceof Error ? error.message : "Unknown import error.");
        }
      }
    }

    registerModelViewer();

    return () => {
      cancelled = true;
    };
  }, [isGltfSource]);

  useEffect(() => {
    let cancelled = false;

    if (isObjSource) {
      return () => {
        cancelled = true;
      };
    }

    if (!isRegistered) {
      return () => {
        cancelled = true;
      };
    }

    // Handles fail.
    const fail = (title: string, details = "") => {
      setModelState("error");
      setCanRenderModel(false);
      setErrorTitle(title);
      setErrorDetails(details);
    };

    // Handles run preflight.
    async function runPreflight() {
      if (!src) {
        fail("Missing 3D model URL.");
        return;
      }

      if (!isGltfSource) {
        fail(
          "This IMAGE_3D URL is not a .glb/.gltf file.",
          `extension=${extension || "unknown"}, src=${src}`,
        );
        return;
      }

      try {
        setModelState("checking");
        setErrorTitle("");
        setErrorDetails("");
        setDebugDetails("");
        setCanRenderModel(false);

        setDebugDetails(`src=${src}, ext=${extension || "unknown"}`);
        setCanRenderModel(true);
        setModelState("loading");
      } catch (error) {
        console.error("3D model preflight failed:", {
          src,
          error,
        });

        if (!cancelled) {
          fail(
            "3D model preflight request failed.",
            error instanceof Error ? error.message : "Unknown fetch error.",
          );
        }
      }
    }

    runPreflight();

    return () => {
      cancelled = true;
    };
  }, [extension, isGltfSource, isObjSource, isRegistered, src]);

  useEffect(() => {
    if (!isObjSource) {
      if (objCleanupRef.current) {
        objCleanupRef.current();
        objCleanupRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const fail = (title: string, details = "") => {
      if (cancelled) return;
      setModelState("error");
      setErrorTitle(title);
      setErrorDetails(details);
      setCanRenderModel(false);
    };

    async function initObjViewer() {
      if (!src) {
        fail("Missing 3D model URL.");
        return;
      }

      if (!objContainerRef.current) {
        fail("3D viewer container is not mounted.");
        return;
      }

      try {
        setModelState("loading");
        setErrorTitle("");
        setErrorDetails("");
        setDebugDetails(`src=${src}, ext=${extension}`);

        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");

        if (cancelled || !objContainerRef.current) return;

        const container = objContainerRef.current;
        container.innerHTML = "";

        const scene = new THREE.Scene();
        scene.background = null;

        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio || 1);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        container.appendChild(renderer.domElement);

        const ambientLight = new THREE.AmbientLight(0xffffff, 1.6);
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
        keyLight.position.set(6, 8, 10);
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
        fillLight.position.set(-6, 5, -8);
        scene.add(ambientLight, keyLight, fillLight);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.target.set(0, 0, 0);

        const loader = new OBJLoader();
        const object = await loader.loadAsync(src);
        if (cancelled) return;

        const material = new THREE.MeshStandardMaterial({
          color: 0xd9b98f,
          metalness: 0.05,
          roughness: 0.85,
        });

        object.traverse((child: ThreeObject3D) => {
          if (child instanceof THREE.Mesh) {
            child.material = material;
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });

        const box = new THREE.Box3().setFromObject(object);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        object.position.sub(center);
        scene.add(object);

        const largestDimension = Math.max(size.x, size.y, size.z) || 1;
        camera.position.set(largestDimension * 1.6, largestDimension * 0.9, largestDimension * 1.6);
        camera.near = Math.max(largestDimension / 100, 0.1);
        camera.far = Math.max(largestDimension * 20, 1000);
        camera.updateProjectionMatrix();
        controls.update();

        const resize = () => {
          if (!container) return;
          const width = container.clientWidth || 1;
          const height = container.clientHeight || 320;
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height, false);
        };

        resize();

        let frameId = 0;
        const animate = () => {
          frameId = window.requestAnimationFrame(animate);
          controls.update();
          renderer.render(scene, camera);
        };
        animate();

        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);

        objCleanupRef.current = () => {
          window.cancelAnimationFrame(frameId);
          resizeObserver.disconnect();
          controls.dispose();
          renderer.dispose();
          container.innerHTML = "";
        };

        setCanRenderModel(true);
        setModelState("ready");
      } catch (error) {
        console.error("OBJ model failed to render:", {
          src,
          error,
        });

        fail(
          "OBJ viewer failed to render this 3D model.",
          error instanceof Error ? error.message : "Unknown OBJ viewer error.",
        );
      }
    }

    initObjViewer();

    return () => {
      cancelled = true;
      if (objCleanupRef.current) {
        objCleanupRef.current();
        objCleanupRef.current = null;
      }
    };
  }, [extension, isObjSource, src]);

  useEffect(() => {
    const el = modelRef.current;
    if (!el || !canRenderModel || !isGltfSource) return;

    // Handles load.
    const handleLoad = () => {
      console.log("3D model loaded successfully:", {
        src,
      });

      setModelState("ready");
      setErrorTitle("");
      setErrorDetails("");
    };

    // Handles error.
    const handleError = (event: Event) => {
      console.error("3D model failed to render:", {
        src,
        event,
        debugDetails,
      });

      setModelState("error");
      setCanRenderModel(false);
      setErrorTitle("model-viewer failed to render this 3D model.");
      setErrorDetails("Check model validity, textures, MIME type, CORS headers, and CSP.");
    };

    el.addEventListener("load", handleLoad);
    el.addEventListener("error", handleError);

    return () => {
      el.removeEventListener("load", handleLoad);
      el.removeEventListener("error", handleError);
    };
  }, [src, canRenderModel, debugDetails, isGltfSource]);

  if (modelState === "error") {
    return (
      <div className={`relative h-full min-h-[320px] w-full overflow-hidden rounded-2xl bg-gray-100 ${className || ""}`}>
        <ImgWithFallback
          src={fallbackSrc}
          alt={alt}
          className="h-full min-h-[320px] w-full object-cover"
          fallbackSrc={fallbackSrc}
        />

        <div className="absolute inset-x-3 bottom-3 z-20 rounded-xl bg-black/75 p-3 text-xs text-white shadow-lg">
          <div className="font-semibold">3D preview unavailable</div>
          <div className="mt-1 break-words opacity-90">
            We could not display this 3D file right now. Please try again later.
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
      {modelState !== "ready" ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/5 text-sm text-gray-600">
          {modelState === "registering"
            ? "Loading 3D viewer..."
            : modelState === "checking"
              ? "Checking 3D model..."
              : "Loading 3D model..."}
        </div>
      ) : null}

      {isObjSource ? (
        <div
          ref={objContainerRef}
          className="h-full min-h-[320px] w-full"
          aria-label={alt}
          role="img"
        />
      ) : null}

      {isGltfSource && isRegistered && canRenderModel ? (
        <model-viewer
          ref={modelRef}
          src={src}
          alt={alt}
          camera-controls
          touch-action="pan-y"
          interaction-prompt="auto"
          loading="eager"
          reveal="auto"
          shadow-intensity="1"
          exposure="1"
          environment-image="neutral"
          style={{
            width: "100%",
            height: "100%",
            minHeight: "320px",
            backgroundColor: "transparent",
          }}
        />
      ) : null}

      {isObjSource ? (
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-3 right-3 z-20 inline-flex rounded-md bg-black/65 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-black/75"
        >
          Download OBJ
        </a>
      ) : null}
    </div>
  );
}
