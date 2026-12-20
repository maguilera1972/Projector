import {
  buildDocxPayload,
  generateHermesDocxBuffer,
  writeGeneratedDocx,
} from "@/lib/documents/word";
import { declarationValidationStub } from "@/lib/documents/declaration-validation";
import { getWordTemplateById } from "@/lib/documents/word";
import { buildDeclarationMarkdown, declarationSectionOverrides } from "@/lib/declarations/markdown";
import { getProjectDocumentLocale } from "@/lib/documents/generate";
import {
  getGeneratedDocumentById,
  getPortfolioById,
  getProjectById,
  getTasksByProject,
  saveGeneratedDeclarationDocument,
} from "@/lib/db/store";
import type { GeneratedDocument, Project, ProjectDeclaration } from "@/types";

export async function generateDeclarationDocument(
  declaration: ProjectDeclaration,
  project: Project,
  actor: { id: string; name: string },
): Promise<GeneratedDocument> {
  const template = getWordTemplateById("hermes-mandat-init");
  const locale = getProjectDocumentLocale(project);
  const existing = declaration.documentId
    ? await getGeneratedDocumentById(declaration.documentId)
    : undefined;
  const version = existing ? existing.version + 1 : 1;
  const documentId = existing?.id ?? crypto.randomUUID();
  const now = new Date().toISOString();
  const contentMarkdown = buildDeclarationMarkdown(declaration);

  const document: GeneratedDocument = {
    id: documentId,
    projectId: project.id,
    templateId: "hermes-mandat-init",
    outcomeKey: "Mandat d'initialisation du projet",
    phase: "initialisation",
    validationId: `declaration:${declaration.id}`,
    kind: "declaration",
    locale,
    version,
    title: locale === "en" ? "Project initialization mandate" : "Mandat d'initialisation du projet",
    contentMarkdown,
    milestone: "Mandat d'initialisation du projet",
    generatedBy: actor.id,
    generatedByName: actor.name,
    generatedAt: existing?.generatedAt ?? now,
    updatedAt: existing ? now : undefined,
    updatedBy: existing ? actor.id : undefined,
    updatedByName: existing ? actor.name : undefined,
    wordTemplateFile: template?.wordFile ?? "mandat_dinitialisation_du_projet.dotx",
    hasDocx: false,
  };

  const portfolio = project.portfolioId ? await getPortfolioById(project.portfolioId) : undefined;
  const tasks = await getTasksByProject(project.id);
  const validation = declarationValidationStub(document, project);
  const payload = buildDocxPayload(
    document.wordTemplateFile!,
    { ...project, portfolioName: portfolio?.name },
    "initialisation",
    validation,
    tasks,
    locale,
    version,
    actor.name,
    document.milestone,
    contentMarkdown,
  );
  payload.meta.sectionOverrides = declarationSectionOverrides(declaration);
  payload.meta.descriptionOverride = declaration.shortDescription;
  payload.meta.contexteOverride = payload.meta.sectionOverrides.Contexte;
  payload.meta.documentStatus = declaration.status === "valide" ? "Final" : "En cours";

  try {
    const buffer = await generateHermesDocxBuffer(payload);
    await writeGeneratedDocx(project.id, document.id, buffer);
    document.hasDocx = true;
    document.docxSource = "generated";
  } catch {
    document.hasDocx = false;
  }

  await saveGeneratedDeclarationDocument(document, declaration.id, actor);
  return document;
}

export async function getDeclarationProject(declaration: ProjectDeclaration): Promise<Project | undefined> {
  if (!declaration.projectId) return undefined;
  return getProjectById(declaration.projectId);
}
