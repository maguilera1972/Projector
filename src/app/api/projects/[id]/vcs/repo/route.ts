import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  getDeclarationByProjectId,
  getGeneratedDocumentById,
  getPortfolioById,
  getProjectById,
  getVcsSettings,
  updateProjectVcsState,
} from "@/lib/db/store";
import { canCreateOrLinkRepo } from "@/lib/vcs/access";
import { getVcsToken } from "@/lib/vcs/tokens";
import { depositDeclarationDocuments, ensureProjectRepository, tokenMissingMessage } from "@/lib/vcs/repo";
import { VcsClientError } from "@/lib/vcs/client";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const portfolio = project.portfolioId ? await getPortfolioById(project.portfolioId) : undefined;
  const settings = await getVcsSettings();
  if (!canCreateOrLinkRepo(user, project, settings, portfolio)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  if (!project.softwareDevelopment || !project.vcs) {
    return NextResponse.json({ error: "Ce projet n'a pas d'emplacement Git déclaré." }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as { linkOnly?: boolean; deposit?: boolean };
  if (!(await getVcsToken(project.vcs.provider))) {
    return NextResponse.json(
      { error: tokenMissingMessage(project.vcs.provider), code: "tokenMissing" },
      { status: 409 },
    );
  }

  try {
    let vcs = await ensureProjectRepository(project, {
      linkOnly: Boolean(body.linkOnly) || Boolean(project.vcs.linkExisting),
    });
    let updated = await updateProjectVcsState(
      project.id,
      vcs,
      { id: user.id, name: user.name },
      vcs.repoStatus === "cree" ? "vcs.repo_created" : "vcs.repo_linked",
    );

    if (body.deposit !== false) {
      const declaration = await getDeclarationByProjectId(project.id);
      const document = declaration?.documentId
        ? await getGeneratedDocumentById(declaration.documentId)
        : undefined;
      if (document) {
        const deposited = await depositDeclarationDocuments({ project: updated, document });
        vcs = deposited.vcs;
        updated = await updateProjectVcsState(
          project.id,
          vcs,
          { id: user.id, name: user.name },
          "vcs.document_deposited",
        );
      }
    }

    return NextResponse.json({ project: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Création du dépôt impossible.";
    if (project.vcs) {
      await updateProjectVcsState(
        project.id,
        { ...project.vcs, repoStatus: "erreur", repoError: message },
        { id: user.id, name: user.name },
        "vcs.repo_error",
      ).catch(() => undefined);
    }
    const status = error instanceof VcsClientError ? (error.status === 409 ? 409 : 424) : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
