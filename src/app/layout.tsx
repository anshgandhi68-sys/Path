import type { Metadata } from "next";
import "./globals.css";
import { PathVoiceCopilot } from "@/components/PathVoiceCopilot";

export const metadata: Metadata = {
  title: "PATH — The Journey Continuity Engine",
  description:
    "Accessibility intelligence and adaptive pedestrian navigation for Indian cities. Every journey should be possible.",
  icons: {
    icon: "/brand/path-mark.png",
    apple: "/brand/path-mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F6F5F1] text-[#0E1621] font-sans antialiased selection:bg-[#0D7377]/20 selection:text-[#0E1621]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-[#0E1621] focus:text-[#F6F5F1] focus:px-4 focus:py-2 focus:rounded-full focus:text-xs focus:uppercase focus:tracking-[0.12em]"
        >
          Skip to main content
        </a>
        <div id="main-content" className="flex-1 flex flex-col">
          {children}
        </div>
        <PathVoiceCopilot />
      </body>
    </html>
  );
}
