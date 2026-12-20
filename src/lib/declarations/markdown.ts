import type { ProjectDeclaration } from "@/types";

function block(title: string, value: string): string {
  return `## ${title}\n${value.trim() || "—"}\n`;
}

/** Markdown du mandat d'initialisation, avec les rubriques du gabarit HERMES et les champs PROJECTOR. */
export function buildDeclarationMarkdown(declaration: ProjectDeclaration): string {
  const vcs = declaration.softwareDevelopment && declaration.vcs
    ? [
        "## Développement logiciel (champ PROJECTOR)",
        `- Fournisseur : ${declaration.vcs.provider === "gitlab" ? "GitLab" : "GitHub"}`,
        `- Instance : ${declaration.vcs.instanceUrl}`,
        `- Namespace : ${declaration.vcs.namespace}`,
        `- Dépôt : ${declaration.vcs.repoName}`,
        `- Visibilité : ${declaration.vcs.visibility}`,
        declaration.vcs.cloneUrl ? `- Clone : ${declaration.vcs.cloneUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return [
    `# Mandat d'initialisation du projet`,
    "",
    `**Projet :** ${declaration.projectName}`,
    `**Mandant :** ${declaration.requester}`,
    `**Approche :** ${declaration.approach === "agile" ? "agile" : "classique"}`,
    `**Période :** ${declaration.startDate} → ${declaration.endDate}`,
    declaration.budget ? `**Budget (indication) :** ${declaration.budget} CHF` : "",
    declaration.budgetHours ? `**Carnet d'heures :** ${declaration.budgetHours} h` : "",
    "",
    block("Description", declaration.shortDescription),
    block("Contexte", declaration.context),
    block("Objectifs de la phase d’initialisation", declaration.objectives),
    block("Conditions-cadres", declaration.constraints),
    block("Besoins en ressources", declaration.resourceNeeds),
    block("Délais", declaration.deadlines),
    block("Risques", declaration.risks),
    block("Périmètre (champ PROJECTOR)", declaration.scope),
    block("Exclusions (champ PROJECTOR)", declaration.exclusions),
    block("Parties prenantes (champ PROJECTOR)", declaration.stakeholders),
    block("Bénéfices attendus (champ PROJECTOR)", declaration.expectedBenefits),
    vcs,
    "",
    "_Document généré par PROJECTOR à partir de la fiche de déclaration. Gabarit HERMES 5.1 : Mandat d'initialisation du projet._",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export function declarationSectionOverrides(declaration: ProjectDeclaration): Record<string, string> {
  const extras = [
    declaration.scope.trim() ? `Périmètre (champ PROJECTOR) : ${declaration.scope.trim()}` : "",
    declaration.exclusions.trim() ? `Exclusions (champ PROJECTOR) : ${declaration.exclusions.trim()}` : "",
    declaration.stakeholders.trim() ? `Parties prenantes (champ PROJECTOR) : ${declaration.stakeholders.trim()}` : "",
    declaration.expectedBenefits.trim()
      ? `Bénéfices attendus (champ PROJECTOR) : ${declaration.expectedBenefits.trim()}`
      : "",
    declaration.softwareDevelopment && declaration.vcs
      ? `Dépôt logiciel (champ PROJECTOR) : ${declaration.vcs.provider} ${declaration.vcs.instanceUrl}/${declaration.vcs.namespace}/${declaration.vcs.repoName}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    Description: declaration.shortDescription,
    Contexte: [declaration.context, extras].filter(Boolean).join("\n\n"),
    "Objectifs de la phase d’initialisation": declaration.objectives,
    "Conditions-cadres": declaration.constraints,
    "Besoins en ressources": declaration.resourceNeeds,
    Délais: [declaration.deadlines, `Période prévue : ${declaration.startDate} → ${declaration.endDate}`]
      .filter(Boolean)
      .join("\n"),
    Risques: declaration.risks,
  };
}
