import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  getDeclarationById,
  getGeneratedDocumentById,
  getPortfolioById,
  getVcsSettings,
  updateProjectVcsState,
} from "@/lib/db/store";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { DeclarationError, validateDeclaration } from "@/lib/declarations/service";
import { canCreateOrLinkRepo } from "@/lib/vcs/access";
import { depositDeclarationDocuments, ensureProjectRepository, tokenMissingMessage } from "@/lib/vcs/repo";
import { getVcsToken } from "@/lib/vcs/tokens";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (!isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await params;
  const existing = await getDeclarationById(id);
  if (!existing) return NextResponse.json({ error: "Déclaration introuvable." }, { status: 404 });

  try {
    const result = await validateDeclaration(user, id);
    const settings = await getVcsSettings();
    let repoMessage: string | undefined;
    let project = result.project;

    if (settings.autoCreateOnValidation && project.softwareDevelopment && project.vcs) {
      const portfolio = project.portfolioId ? await getPortfolioById(project.portfolioId) : undefined;
      if (!canCreateOrLinkRepo(user, project, settings, portfolio)) {
        repoMessage = "Création du dépôt non autorisée.";
      } else if (!(await getVcsToken(project.vcs.provider))) {
        repoMessage = tokenMissingMessage(project.vcs.provider);
      } else {
        try {
          const vcs = await ensureProjectRepository(project, { linkOnly: project.vcs.linkExisting });
          project = await updateProjectVcsState(project.id, vcs, { id: user.id, name: user.name }, vcs.repoStatus === "cree" ? "vcs.repo_created" : "vcs.repo_linked");
          const declaration = await getDeclarationById(id);
          if (declaration?.documentId) {
            const document = await getGeneratedDocumentById(declaration.documentId);
            if (document) {
              const deposited = await depositDeclarationDocuments({ project, document });
              project = await updateProjectVcsState(
                project.id,
                deposited.vcs,
                { id: user.id, name: user.name },
                "vcs.document_deposited",
              );
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "Erreur dépôt.";
          if (project.vcs) {
            project = await updateProjectVcsState(
              project.id,
              { ...project.vcs, repoStatus: "erreur", repoError: message },
              { id: user.id, name: user.name },
              "vcs.repo_error",
            );
          }
          repoMessage = message;
        }
      }
    }

    return NextResponse.json({ ...result, project, repoMessage });
  } catch (error) {
    if (error instanceof DeclarationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Validation impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
