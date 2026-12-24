import type { Metadata, Viewport } from "next";
import { DM_Sans, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#e60023",
};

export const metadata: Metadata = {
  title: {
    default: "Pinboard — Visual Discovery & Inspiration",
    template: "%s · Pinboard",
  },
  description:
    "Discover, save, and organize visual ideas across interiors, photography, architecture, food, travel, and verified human art with Human-Only Mode.",
  applicationName: "Pinboard",
  keywords: [
    "visual discovery",
    "pinboard",
    "inspiration",
    "moodboards",
    "human-only mode",
    "photography",
    "design",
  ],
  openGraph: {
    title: "Pinboard — Visual Discovery & Inspiration",
    description:
      "Discover, save, and organize visual ideas with optional Human-Only Mode filtering.",
    type: "website",
    siteName: "Pinboard",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pinboard — Visual Discovery & Inspiration",
    description:
      "Discover, save, and organize visual ideas with optional Human-Only Mode filtering.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <SiteHeader />
        <div className="flex flex-1 flex-col md:pl-[72px]">{children}</div>
        <footer className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground md:pl-[72px]">
          Pinboard — Student Software Construction Project (not affiliated with
          Pinterest)
        </footer>
      </body>
    </html>
  );
}
