import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Syne } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ToastProvider, ToastViewport } from "@/components/ui/Toast";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
  weight: ["300", "400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "Span — Trip Operating System",
    template: "%s | Span",
  },
  description:
    "Plan trips visually. Discover destinations, search flights and stays, convert currencies, research destinations, and build your trip timeline — all in one calm, cinematic interface.",
  keywords: [
    "travel planning",
    "trip planner",
    "flight search",
    "hotel search",
    "currency converter",
    "destination research",
    "itinerary builder",
  ],
  authors: [{ name: "Span" }],
  creator: "Span",
  publisher: "Span",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://span.app",
    siteName: "Span",
    title: "Span — Trip Operating System",
    description:
      "Plan trips visually. Discover destinations, search flights and stays, convert currencies, research destinations, and build your trip timeline.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Span - Trip Operating System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Span — Trip Operating System",
    description:
      "Plan trips visually. Discover destinations, search flights and stays, convert currencies, research destinations, and build your trip timeline.",
    images: ["/og-image.png"],
    creator: "@span",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${syne.variable} ${geist.variable} ${geistMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://api.frankfurter.dev" />
        <link rel="dns-prefetch" href="https://api.frankfurter.dev" />
      </head>
      <body className="font-ui antialiased">
        <ClerkProvider>
          <ToastProvider>
          <QueryProvider>
          <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-[9999] px-4 py-2 bg-accent-warm text-base rounded-lg"
          >
          Skip to main content
          </a>
          <Header />
          <main id="main-content" className="pt-16 min-h-screen">
          {children}
          </main>
          <Footer />
          <ToastViewport />
          </QueryProvider>
          </ToastProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}