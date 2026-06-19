import type { NextConfig } from "next";

// Handles api proxy target.
const apiProxyTarget = (
  process.env.API_PROXY_TARGET ||
  process.env.API_URL ||
  "http://localhost:3001/api"
).replace(/\/+$/, "");
const backendPublicTarget = apiProxyTarget.replace(/\/api$/, "");

// Parses origin.
function parseOrigin(raw?: string | null) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

// Parses storage remote pattern.
function parseStorageRemotePattern() {
  const raw = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;
  if (!raw) return null;

  try {
    const url = new URL(raw);
    const basePath = url.pathname.replace(/\/+$/, "");
    const pathname = `${basePath || ""}/**`;
    const protocol = url.protocol.replace(":", "");

    if (protocol !== "http" && protocol !== "https") return null;

    return {
      protocol,
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname,
    } as const;
  } catch {
    return null;
  }
}

const storageOrigin = parseOrigin(process.env.NEXT_PUBLIC_STORAGE_BASE_URL);
const backendOrigin = parseOrigin(backendPublicTarget);
const localBackendImageOrigins = Array.from(
  new Set([
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    ...(backendOrigin ? [backendOrigin] : []),
    ...(storageOrigin ? [storageOrigin] : []),
  ]),
);

const storageRemotePattern = parseStorageRemotePattern();
const isDevelopment = process.env.NODE_ENV !== "production";

const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  "'wasm-unsafe-eval'",
  ...(isDevelopment ? ["'unsafe-eval'"] : []),
  "https://www.google.com",
  "https://www.google.com/recaptcha/",
  "https://www.gstatic.com",
  "https://www.gstatic.com/recaptcha/",
  "https://www.recaptcha.net",
  "https://www.recaptcha.net/recaptcha/",
  "https://accounts.google.com",
];

const connectSrc = [
  "'self'",
  "blob:",
  ...localBackendImageOrigins,
  "https://www.google.com",
  "https://www.google.com/recaptcha/",
  "https://www.gstatic.com",
  "https://www.gstatic.com/recaptcha/",
  "https://www.recaptcha.net",
  "https://www.recaptcha.net/recaptcha/",
  "https://accounts.google.com",
];

const frameSrc = [
  "'self'",
  "https://www.google.com",
  "https://maps.google.com",
  "https://accounts.google.com",
  "https://www.google.com/recaptcha/",
  "https://recaptcha.google.com/recaptcha/",
  "https://www.recaptcha.net",
  "https://www.recaptcha.net/recaptcha/",
];

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSrc.join(" ")}`,
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
  `img-src 'self' data: blob: https: ${localBackendImageOrigins.join(" ")}`,
  `connect-src ${connectSrc.join(" ")}`,
  `media-src 'self' blob: ${localBackendImageOrigins.join(" ")}`,
  "worker-src 'self' blob:",
  "font-src 'self' data: https://cdnjs.cloudflare.com",
  `frame-src ${frameSrc.join(" ")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  compress: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "3001",
        pathname: "/uploads/properties/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "3001",
        pathname: "/uploads/properties/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      ...(storageRemotePattern ? [storageRemotePattern] : []),
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyTarget}/:path*`,
      },
      {
        source: "/assets/:path*",
        destination: `${backendPublicTarget}/assets/:path*`,
      },
      {
        source: "/uploads/properties/:path*",
        destination: `${backendPublicTarget}/uploads/properties/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
