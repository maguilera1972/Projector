import { isValidIsoDate } from "@/lib/time-tracking/rules";
import { isLocale } from "@/lib/i18n/config";
import {
  createDeclaration,
  createProject,
  getDeclarationById,
  getProjectById,
  getVcsSettings,
  setDeclarationStatus,
  updateDeclaration,
} from "@/lib/db/store";
import { generateDeclarationDocument } from "@/lib/declarations/generate";
import { resolveDeclaredVcsLocation } from "@/lib/vcs/resolve";
import { VcsValidationError } from "@/lib/vcs/urls";
import type { SessionUser } from "@/lib/auth/permissions";
import type {
  HermesApproach,
  Project,
  ProjectDeclaration,
  SaveDeclarationInput,
} from "@/types";

export class DeclarationError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function parseDeclarationInput(body: Partial<SaveDeclarationInput>): SaveDeclarationInput {
  if (!body.projectName?.trim()) throw new DeclarationError(400, "Le nom du projet est requis.");
  if (!body.chefDeProjetId?.trim()) throw new DeclarationError(400, "Le chef de projet est requis.");
  if (!body.scenarioId?.trim()) throw new DeclarationError(400, "Le scénario HERMES est requis.");
  if (!body.startDate || !isValidIsoDate(body.startDate)) {
    throw new DeclarationError(400, "La date de début est requise.");
  }
  if (!body.endDate || !isValidIsoDate(body.endDate)) {
    throw new DeclarationError(400, "La date de fin prévue est requise.");
  }
  if (body.endDate < body.startDate) {
    throw new DeclarationError(400, "La date de fin doit être postérieure ou égale à la date de début.");
  }
  if (!body.mandantUserId?.trim() && !body.requester?.trim()) {
    throw new DeclarationError(400, "Le mandant est requis.");
  }

  const approach: HermesApproach = body.approach === "agile" ? "agile" : "classic";
  return {
    projectName: body.projectName.trim(),
    shortDescription: body.shortDescription?.trim() ?? "",
    requester: body.requester?.trim(),
    mandantUserId: body.mandantUserId?.trim(),
    chefDeProjetId: body.chefDeProjetId.trim(),
    scenarioId: body.scenarioId.trim(),
    approach,
    portfolioId: body.portfolioId?.trim() || undefined,
    startDate: body.startDate,
    endDate: body.endDate,
    budget: typeof body.budget === "number" && body.budget > 0 ? body.budget : undefined,
    budgetHours:
      typeof body.budgetHours === "number" && body.budgetHours > 0 ? body.budgetHours : undefined,
    documentLocale: isLocale(body.documentLocale) ? body.documentLocale : undefined,
    context: body.context ?? "",
    objectives: body.objectives ?? "",
    constraints: body.constraints ?? "",
    resourceNeeds: body.resourceNeeds ?? "",
    deadlines: body.deadlines ?? "",
    risks: body.risks ?? "",
    scope: body.scope ?? "",
    exclusions: body.exclusions ?? "",
    stakeholders: body.stakeholders ?? "",
    expectedBenefits: body.expectedBenefits ?? "",
    softwareDevelopment: Boolean(body.softwareDevelopment),
    vcs: body.vcs,
  };
}

async function resolveVcs(user: SessionUser, input: SaveDeclarationInput) {
  const settings = await getVcsSettings();
  try {
    return await resolveDeclaredVcsLocation({
      settings,
      user,
      softwareDevelopment: input.softwareDevelopment,
      projectName: input.projectName,
      declared: input.vcs,
    });
  } catch (error) {
    if (error instanceof VcsValidationError) {
      throw new DeclarationError(400, error.message);
    }
    throw error;
  }
}

export async function saveDeclarationDraft(
  user: SessionUser,
  body: Partial<SaveDeclarationInput>,
  existingId?: string,
): Promise<ProjectDeclaration> {
  const input = parseDeclarationInput(body);
  const vcs = await resolveVcs(user, input);
  if (existingId) {
    return updateDeclaration(existingId, input, { id: user.id, name: user.name }, vcs);
  }
  return createDeclaration(input, { id: user.id, name: user.name }, vcs);
}

async function ensureProjectForDeclaration(
  declaration: ProjectDeclaration,
  user: SessionUser,
): Promise<Project> {
  if (declaration.projectId) {
    const existing = await getProjectById(declaration.projectId);
    if (existing) return existing;
  }
  return createProject(
    {
      name: declaration.projectName,
      description: declaration.shortDescription,
      scenarioId: declaration.scenarioId,
      approach: declaration.approach,
      portfolioId: declaration.portfolioId,
      mandant: declaration.requester,
      mandantUserId: declaration.mandantUserId,
      chefDeProjetId: declaration.chefDeProjetId,
      startDate: declaration.startDate,
      endDate: declaration.endDate,
      budget: declaration.budget,
      budgetHours: declaration.budgetHours,
      documentLocale: declaration.documentLocale,
      softwareDevelopment: declaration.softwareDevelopment,
      vcs: declaration.vcs,
      declarationId: declaration.id,
    },
    user.id,
  );
}

export async function submitDeclaration(
  user: SessionUser,
  id: string,
): Promise<{ declaration: ProjectDeclaration; project: Project }> {
  const current = await getDeclarationById(id);
  if (!current) throw new DeclarationError(404, "Déclaration introuvable.");
  if (current.status === "valide") throw new DeclarationError(400, "Cette déclaration est déjà validée.");
  const project = await ensureProjectForDeclaration(current, user);
  const submitted = await setDeclarationStatus(id, "soumis", { id: user.id, name: user.name }, project.id);
  const document = await generateDeclarationDocument(submitted, project, { id: user.id, name: user.name });
  const declaration = (await getDeclarationById(id)) ?? submitted;
  declaration.documentId = document.id;
  return { declaration, project };
}

export async function validateDeclaration(
  user: SessionUser,
  id: string,
): Promise<{ declaration: ProjectDeclaration; project: Project }> {
  const current = await getDeclarationById(id);
  if (!current) throw new DeclarationError(404, "Déclaration introuvable.");
  if (current.status === "brouillon") {
    await submitDeclaration(user, id);
  }
  const afterSubmit = (await getDeclarationById(id))!;
  const project = await ensureProjectForDeclaration(afterSubmit, user);
  const validated = await setDeclarationStatus(id, "valide", { id: user.id, name: user.name }, project.id);
  const freshProject = (await getProjectById(project.id)) ?? project;
  await generateDeclarationDocument(validated, freshProject, { id: user.id, name: user.name });
  const declaration = (await getDeclarationById(id)) ?? validated;
  return { declaration, project: (await getProjectById(project.id)) ?? freshProject };
}
