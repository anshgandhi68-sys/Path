"use client";

import Link from "next/link";
import { ArrowRight, ArrowUp } from "lucide-react";
import { PathLogo } from "@/components/PathLogo";

const FOOTER_LINKS = [
  { label: "Start Navigation", tag: "01", href: "/navigate" },
  { label: "People & Real-Life Journeys", tag: "02", href: "/stories" },
  { label: "PATH Vision Photo Studio", tag: "03", href: "/vision" },
  { label: "Report a Barrier (Paste / Upload Photo)", tag: "04", href: "/report" },
  { label: "Community Street Evidence Gallery", tag: "05", href: "/evidence" },
  { label: "Platform Features & Capabilities", tag: "06", href: "/features" },
  { label: "Guided Field Survey", tag: "07", href: "/survey" },
  { label: "City Intelligence", tag: "08", href: "/city" },
  { label: "Mobility Profile & Privacy", tag: "09", href: "/profile" },
];

export function RaahiFooter() {
  return (
    <footer className="bg-[#F6F5F1] text-[#0E1621] border-t border-[#DDDAD1]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <PathLogo size={36} variant="dark" />
            <div className="flex items-center gap-3 pt-1">
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
              <p className="label-caps text-[#027E90]">05 — CONTINUITY NETWORK</p>
            </div>
            <h2 className="text-3xl sm:text-4xl font-light tracking-tight leading-tight">
              Every journey should be possible.
            </h2>
            <p className="text-[15px] text-[#5A626A] leading-relaxed max-w-md">
              PATH connects real street evidence, profile-specific continuity
              routing, and urban bottleneck intelligence across Indian
              pedestrian networks. Always review disclosed segment uncertainty
              before travelling.
            </p>
            <div className="pt-2 space-y-2 text-sm text-[#5A626A]">
              <p className="font-medium text-[#0E1621]">
                Bengaluru & Mumbai Continuity Networks
              </p>
              <p>Techfest 2026–27 · Campus to Cloud (AWS)</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-2 text-xs uppercase tracking-[0.1em] font-medium">
                <Link href="/about" className="hover:text-[#0D7377] transition-colors">
                  About
                </Link>
                <Link href="/how-it-works" className="hover:text-[#0D7377] transition-colors">
                  How It Works
                </Link>
                <Link href="/privacy" className="hover:text-[#0D7377] transition-colors">
                  Privacy
                </Link>
                <Link href="/settings" className="hover:text-[#0D7377] transition-colors">
                  Settings
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ul className="border-t border-[#DDDAD1]">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href} className="border-b border-[#DDDAD1]">
                  <Link
                    href={item.href}
                    className="group py-4 flex items-center justify-between gap-4 hover:text-[#0D7377] transition-colors"
                  >
                    <span className="text-lg font-light tracking-tight">
                      {item.label}
                    </span>
                    <span className="inline-flex items-center gap-3">
                      <span className="label-caps text-[#5A626A] group-hover:text-[#0D7377]">
                        {item.tag}
                      </span>
                      <ArrowRight
                        className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 pt-8 border-t border-[#DDDAD1] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] uppercase tracking-[0.12em] font-medium text-[#5A626A]">
          <span>PATH — THE JOURNEY CONTINUITY ENGINE</span>
          <span>© OPENSTREETMAP CONTRIBUTORS (ODBL) · CARTO BASEMAPS</span>
          <a
            href="#main-content"
            className="inline-flex items-center gap-1.5 text-[#0E1621] hover:text-[#0D7377] transition-colors"
          >
            <span>BACK TO TOP</span>
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
