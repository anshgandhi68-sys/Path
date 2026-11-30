"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { PathLogo } from "@/components/PathLogo";

const CITY_LINKS = [
  { href: "/city", label: "Overview" },
  { href: "/city/map", label: "Network Map" },
  { href: "/city/reports", label: "Report Queue" },
  { href: "/city/segments", label: "Segments" },
  { href: "/city/interventions", label: "Interventions" },
  { href: "/city/audit", label: "Audit Log" },
];

export function CityNav({ displayName }: { displayName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/v1/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="bg-[#0E1621] text-[#F6F5F1] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-2 label-caps text-[#E9AE58]">
            <PathLogo size={20} variant="light" markOnly />
            <span>CITY INTELLIGENCE</span>
          </span>
          <nav aria-label="City Intelligence navigation" className="flex flex-wrap gap-4">
            {CITY_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-xs uppercase tracking-[0.1em] font-medium transition-colors ${
                    active ? "text-white underline underline-offset-4" : "text-[#9AA5B1] hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-[#9AA5B1]">{displayName}</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/20 hover:border-white/50 text-[11px] uppercase tracking-[0.1em]"
          >
            <LogOut className="w-3 h-3" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
