import { redirect } from "next/navigation";
import { getCurrentSession, type SessionPayload } from "@/lib/security/auth";

export async function requireAdminPage(nextPath = "/city"): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session || (session.role !== "admin" && session.role !== "moderator")) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}
