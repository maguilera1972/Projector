import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import type { SessionUser } from "@/lib/auth/permissions";

export async function requireVcsAdmin(): Promise<
  { user: SessionUser; error?: undefined } | { user?: undefined; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Non authentifié." }, { status: 401 }) };
  }
  if (!isPlatformAdmin(user) || user.role === "guest") {
    return { error: NextResponse.json({ error: "Accès refusé." }, { status: 403 }) };
  }
  return { user };
}
