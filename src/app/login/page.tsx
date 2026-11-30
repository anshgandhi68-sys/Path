"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { PathLogo } from "@/components/PathLogo";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/city";

  const [role, setRole] = useState<"admin" | "moderator" | "contributor">("admin");
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign-in failed.");
      router.push(role === "contributor" ? "/evidence" : nextUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 max-w-lg w-full mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-[#DDDAD1] p-8 space-y-6">
        <div className="space-y-3">
          <PathLogo size={32} variant="dark" />
          <div className="flex items-center gap-2 text-[#0D7377] pt-1">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span className="label-caps">SERVER-VERIFIED RBAC ACCESS</span>
          </div>
          <h1 className="text-3xl font-light tracking-tight">
            Sign in to PATH Workspace
          </h1>
          <p className="text-sm text-[#5A626A]">
            City Intelligence moderation, bottleneck analytics, and private
            evidence images require an authenticated administrator or moderator
            session cookie.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="border border-[#B91C1C]/40 bg-[#B91C1C]/10 p-3 text-xs text-[#991B1B]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="role-select" className="block label-caps">
              Role
            </label>
            <select
              id="role-select"
              value={role}
              onChange={(e) =>
                setRole(
                  e.target.value as "admin" | "moderator" | "contributor"
                )
              }
              className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
            >
              <option value="admin">City Intelligence Administrator</option>
              <option value="moderator">Accessibility Moderator</option>
              <option value="contributor">Field Contributor</option>
            </select>
          </div>

          {role !== "contributor" && (
            <div className="space-y-1.5">
              <label htmlFor="passcode-input" className="block label-caps">
                Access Passcode
              </label>
              <input
                id="passcode-input"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter administrator passcode"
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0E1621] text-white py-3 px-5 label-caps hover:bg-[#0D7377] transition-colors disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Sign In"}
          </button>
        </form>

        <div className="border-t border-[#DDDAD1] pt-4 text-xs text-[#5A626A] space-y-1">
          <div className="flex items-center gap-1.5 text-[#0E1621] font-medium">
            <ShieldCheck className="w-4 h-4 text-[#0D7377]" aria-hidden="true" />
            <span>Hackathon Evaluation Credentials (Local / Demo Mode)</span>
          </div>
          <p>
            Admin passcode: <code>raahi-city-2026</code> · Moderator passcode:{" "}
            <code>raahi-mod-2026</code>
          </p>
          <p>
            In AWS deployment, this flow binds to Amazon Cognito User Pools.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <Suspense
        fallback={
          <div className="flex-1 max-w-lg mx-auto p-12 text-sm text-[#5A626A]">
            Loading authentication...
          </div>
        }
      >
        <LoginFormInner />
      </Suspense>
      <RaahiFooter />
    </div>
  );
}
