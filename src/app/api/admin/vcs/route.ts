import { NextResponse } from "next/server";
import { getVcsSettings, updateVcsSettings } from "@/lib/db/store";
import { requireVcsAdmin } from "@/lib/vcs/admin-auth";
import { sanitizeAdminVcsPatch } from "@/lib/vcs/settings";
import { adminVcsView, parseSubmittedToken, saveAdminVcsToken } from "@/lib/vcs/tokens";
import { VcsValidationError } from "@/lib/vcs/urls";
import type { VcsAdminSettings } from "@/types";

export async function GET() {
  const guard = await requireVcsAdmin();
  if (guard.error) return guard.error;
  const settings = await getVcsSettings();
  return NextResponse.json({ settings: await adminVcsView(settings) });
}

export async function PATCH(request: Request) {
  const guard = await requireVcsAdmin();
  if (guard.error) return guard.error;
  try {
    const current = await getVcsSettings();
    const body = (await request.json()) as Partial<VcsAdminSettings> & {
      gitlabToken?: unknown;
      githubToken?: unknown;
      tokens?: unknown;
    };
    const settings = sanitizeAdminVcsPatch({
      ...current,
      ...body,
      gitlab: { ...current.gitlab, ...body.gitlab },
      github: { ...current.github, ...body.github },
    });
    const actor = { id: guard.user.id, name: guard.user.name };
    const gitlabToken = parseSubmittedToken(body.gitlabToken);
    const githubToken = parseSubmittedToken(body.githubToken);
    if (gitlabToken) await saveAdminVcsToken("gitlab", gitlabToken, actor);
    if (githubToken) await saveAdminVcsToken("github", githubToken, actor);
    const saved = await updateVcsSettings(settings, actor);
    return NextResponse.json({ settings: await adminVcsView(saved) });
  } catch (error) {
    if (error instanceof VcsValidationError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Enregistrement impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
