import type { GeneratedDocument, PhaseValidation, Project } from "@/types";

export function isDeclarationDocument(document: Pick<GeneratedDocument, "kind" | "validationId">): boolean {
  return document.kind === "declaration" || document.validationId.startsWith("declaration:");
}

/** Validation factice pour prévisualiser / régénérer un document de déclaration hors quality gate. */
export function declarationValidationStub(
  document: GeneratedDocument,
  project: Project,
): PhaseValidation {
  return {
    id: document.validationId || `declaration:${document.id}`,
    projectId: project.id,
    fromPhase: "initialisation",
    toPhase: project.approach === "agile" ? "execution" : "conception",
    status: "approved",
    mode: "online",
    checklistSnapshot: [],
    submittedBy: document.generatedBy,
    submittedAt: document.generatedAt,
    approvedBy: document.generatedBy,
    approvedAt: document.generatedAt,
    signatureText: "—",
  };
}
