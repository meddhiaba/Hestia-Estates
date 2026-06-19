import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import FontAwesomeLoader from "@/components/FontAwesomeLoader";
import LanguageRuntime from "@/components/LanguageRuntime";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import CookieConsentManagerMount from "@/components/deferred/CookieConsentManagerMount";
import AccessibilityFabMount from "@/components/deferred/AccessibilityFabMount";
import ConsentTrackers from "@/components/cookies/ConsentTrackers";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

// Returns metadata base.
function getMetadataBase() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  title: {
    default: "Hestia Estate | Where home begins.",
    template: "%s | Hestia Estate",
  },
  description:
    "Hestia Estate is a refined real estate brand offering elegant homes, trusted guidance, and premium property opportunities.",
  applicationName: "Hestia Estate",
  metadataBase: getMetadataBase(),
  icons: {
    icon: "/brand/logo-hestia-estate-optimized.png",
    shortcut: "/brand/logo-hestia-estate-optimized.png",
    apple: "/brand/logo-hestia-estate-optimized.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: getMetadataBase().toString(),
    siteName: "Hestia Estate",
    title: "Hestia Estate | Where home begins.",
    description: "Hestia Estate is a refined real estate brand offering elegant homes, trusted guidance, and premium property opportunities.",
    images: [
      {
        url: "/images/hestia/hero-hestia-home.jpg",
        width: 1200,
        height: 800,
        alt: "Hestia Estate hero image",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hestia Estate | Where home begins.",
    description: "Hestia Estate is a refined real estate brand offering elegant homes, trusted guidance, and premium property opportunities.",
    images: ["/images/hestia/hero-hestia-home.jpg"],
  },
};

// Renders the root layout component.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="" />
        <link rel="dns-prefetch" href="//cdnjs.cloudflare.com" />
      </head>
      <body className={`${inter.variable} ${playfair.variable} min-h-dvh bg-surface text-foreground antialiased leading-relaxed`}>
        <Script src="/scripts/bootstrap-ui.js" strategy="beforeInteractive" />
        <FontAwesomeLoader />
        <LanguageSwitcher showUi={false} withScript={false} />
        <LanguageRuntime />
        {children}
        <CookieConsentManagerMount />
        <ConsentTrackers />
        <AccessibilityFabMount />
      </body>
    </html>
  );
}

