import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { getVcsSettings, updateVcsSettings } from "@/lib/db/store";
import { adminVcsView, sanitizeAdminVcsPatch } from "@/lib/vcs/settings";
import { VcsValidationError } from "@/lib/vcs/urls";
import type { VcsAdminSettings } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (!isPlatformAdmin(user) || user.role === "guest") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const settings = await getVcsSettings();
  return NextResponse.json({ settings: adminVcsView(settings) });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (!isPlatformAdmin(user) || user.role === "guest") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const current = await getVcsSettings();
    const body = (await request.json()) as Partial<VcsAdminSettings>;
    const settings = sanitizeAdminVcsPatch({
      ...current,
      ...body,
      gitlab: { ...current.gitlab, ...body.gitlab },
      github: { ...current.github, ...body.github },
    });
    const saved = await updateVcsSettings(settings, { id: user.id, name: user.name });
    return NextResponse.json({ settings: adminVcsView(saved) });
  } catch (error) {
    if (error instanceof VcsValidationError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    return NextResponse.json({ error: "Enregistrement impossible." }, { status: 400 });
  }
}
