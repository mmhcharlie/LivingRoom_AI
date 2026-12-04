import type { Metadata, Viewport } from "next";
import { FEATURES } from "@/lib/features";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LivingRoom AI",
    template: "%s · LivingRoom AI",
  },
  description: "Create a small world. Meet characters who remember you.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1d1b" },
  ],
};

/** Runs before first paint: saved choice → system preference → light. */
const themeScript = !FEATURES.settings
  ? "" // night mode arrives in iteration 4 — always the day theme before that
  : `(function(){try{var t=localStorage.getItem("lr-theme");if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="h-full">
      <head>
        {themeScript ? <script dangerouslySetInnerHTML={{ __html: themeScript }} /> : null}
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
