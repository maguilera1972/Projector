import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getVcsSettings } from "@/lib/db/store";
import { publicVcsDefaults } from "@/lib/vcs/tokens";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_READ)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const settings = await getVcsSettings();
  return NextResponse.json({ defaults: await publicVcsDefaults(settings) });
}
