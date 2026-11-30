"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import { PathLogo } from "@/components/PathLogo";

const NAV_ITEMS = [
  { href: "/navigate", label: "Navigate" },
  { href: "/stories", label: "Journeys" },
  { href: "/vision", label: "Vision" },
  { href: "/evidence", label: "Evidence" },
  { href: "/report", label: "Report" },
  { href: "/features", label: "Features" },
  { href: "/city", label: "City" },
];

export function RaahiHeader({ transparent = false }: { transparent?: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className={
        transparent
          ? "absolute top-0 left-0 right-0 z-40 text-[#F6F5F1]"
          : "sticky top-0 z-40 bg-[#F6F5F1]/95 backdrop-blur-sm border-b border-[#DDDAD1] text-[#0E1621]"
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center py-1"
          aria-label="PATH Home"
        >
          <PathLogo size={32} variant={transparent ? "light" : "dark"} />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-5 xl:gap-7 whitespace-nowrap"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[11px] xl:text-[12px] font-medium uppercase tracking-[0.11em] whitespace-nowrap transition-colors ${
                  transparent
                    ? active
                      ? "text-white"
                      : "text-white/75 hover:text-white"
                    : active
                    ? "text-[#0D7377]"
                    : "text-[#5A626A] hover:text-[#0E1621]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 whitespace-nowrap shrink-0">
          <Link
            href="/login"
            className={`text-[11px] font-medium uppercase tracking-[0.11em] px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              transparent
                ? "text-white/80 hover:text-white"
                : "text-[#5A626A] hover:text-[#0E1621]"
            }`}
          >
            Admin
          </Link>
          <Link
            href="/navigate"
            className={`group inline-flex items-center gap-2 rounded-full px-4 xl:px-5 py-2 text-[11px] xl:text-[12px] font-medium uppercase tracking-[0.11em] whitespace-nowrap transition-colors ${
              transparent
                ? "border border-white/30 bg-white/10 hover:bg-white hover:text-[#0E1621] text-white"
                : "bg-[#0E1621] text-[#F6F5F1] hover:bg-[#0D7377]"
            }`}
          >
            <span>Start Navigation</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2 rounded-md border border-current/20"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Menu className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-[#0E1621] text-[#F6F5F1] border-t border-white/10 px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 border-b border-white/10 text-[12px] font-medium uppercase tracking-[0.12em]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 flex items-center justify-between">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="text-[12px] uppercase tracking-[0.12em] text-[#9AA5B1]"
            >
              Admin Sign In
            </Link>
            <Link
              href="/navigate"
              onClick={() => setMobileOpen(false)}
              className="px-4 py-2 rounded-full bg-[#0D7377] text-white text-[12px] uppercase tracking-[0.12em] font-medium"
            >
              Start Navigation
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
