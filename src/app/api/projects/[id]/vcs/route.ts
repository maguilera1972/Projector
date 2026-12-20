import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getPortfolioById, getProjectById, getVcsSettings, updateProjectSoftware } from "@/lib/db/store";
import { canEditProjectVcs } from "@/lib/vcs/access";
import { resolveDeclaredVcsLocation } from "@/lib/vcs/resolve";
import { VcsValidationError } from "@/lib/vcs/urls";
import type { ProjectVcsLocation } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  return NextResponse.json({
    softwareDevelopment: Boolean(project.softwareDevelopment),
    vcs: project.vcs ?? null,
  });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const portfolio = project.portfolioId ? await getPortfolioById(project.portfolioId) : undefined;
  if (!canEditProjectVcs(user, project, portfolio)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      softwareDevelopment?: boolean;
      vcs?: Partial<ProjectVcsLocation>;
    };
    const softwareDevelopment = Boolean(body.softwareDevelopment);
    const settings = await getVcsSettings();
    const vcs = await resolveDeclaredVcsLocation({
      settings,
      user,
      softwareDevelopment,
      projectName: project.name,
      declared: body.vcs ?? project.vcs,
    });
    const updated = await updateProjectSoftware(
      id,
      { softwareDevelopment, vcs },
      { id: user.id, name: user.name },
    );
    return NextResponse.json({ project: updated });
  } catch (error) {
    if (error instanceof VcsValidationError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Mise à jour impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
