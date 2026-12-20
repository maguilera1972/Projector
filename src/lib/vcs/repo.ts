import { markdownToPdfBuffer } from "@/lib/documents/pdf";
import { readGeneratedDocx } from "@/lib/documents/word";
import {
  commitRepoFiles,
  createRemoteRepo,
  getRemoteRepo,
  lookupNamespace,
  VcsClientError,
} from "@/lib/vcs/client";
import { getVcsToken } from "@/lib/vcs/tokens";
import { buildCloneUrl, buildWebUrl } from "@/lib/vcs/urls";
import type { GeneratedDocument, Project, ProjectVcsLocation } from "@/types";

const DEPOSIT_README = `# Documents HERMES déposés par PROJECTOR

Ce répertoire contient le mandat d'initialisation du projet généré par **PROJECTOR**,
la plateforme de gestion de projets HERMES 5.1.

- Source : PROJECTOR (https://projector.aguilera.ch)
- Gabarit : Mandat d'initialisation du projet (HERMES 5.1)
- Les fichiers ont été déposés automatiquement lors de la création ou de la liaison du dépôt.

Ne pas y placer de secrets, jetons ou fichiers d'environnement.
`;

export function tokenMissingMessage(provider: ProjectVcsLocation["provider"]): string {
  return provider === "gitlab"
    ? "La création du dépôt nécessite qu'un administrateur configure le jeton GitLab."
    : "La création du dépôt nécessite qu'un administrateur configure le jeton GitHub.";
}

export async function ensureProjectRepository(
  project: Project,
  options: { linkOnly?: boolean },
): Promise<ProjectVcsLocation> {
  const vcs = project.vcs;
  if (!project.softwareDevelopment || !vcs) {
    throw new Error("Ce projet n'est pas un projet de développement logiciel.");
  }
  if (!(await getVcsToken(vcs.provider))) {
    throw new VcsClientError(409, tokenMissingMessage(vcs.provider));
  }

  const existing = await getRemoteRepo(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName);
  if (existing.exists) {
    return {
      ...vcs,
      namespaceConfirmed: true,
      cloneUrl: existing.cloneUrl ?? buildCloneUrl(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName),
      webUrl: existing.webUrl ?? buildWebUrl(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName),
      repoStatus: "lie",
      repoError: undefined,
    };
  }

  if (options.linkOnly || vcs.linkExisting) {
    throw new Error("Dépôt introuvable : impossible de le lier.");
  }

  const lookup = await lookupNamespace(vcs.provider, vcs.instanceUrl, vcs.namespace);
  if (lookup.confirmed && !lookup.exists) {
    throw new Error("Le namespace indiqué est introuvable.");
  }

  const created = await createRemoteRepo({
    provider: vcs.provider,
    instanceUrl: vcs.instanceUrl,
    namespace: vcs.namespace,
    repoName: vcs.repoName,
    visibility: vcs.visibility,
    namespaceId: lookup.id,
  });

  return {
    ...vcs,
    namespaceConfirmed: true,
    cloneUrl: created.cloneUrl ?? buildCloneUrl(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName),
    webUrl: created.webUrl ?? buildWebUrl(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName),
    repoStatus: "cree",
    repoError: undefined,
  };
}

export async function depositDeclarationDocuments(input: {
  project: Project;
  document: GeneratedDocument;
}): Promise<{ sha: string; vcs: ProjectVcsLocation }> {
  const vcs = input.project.vcs;
  if (!vcs) throw new Error("Aucun emplacement Git déclaré.");
  if (!(await getVcsToken(vcs.provider))) {
    throw new VcsClientError(409, tokenMissingMessage(vcs.provider));
  }

  const remote = await getRemoteRepo(vcs.provider, vcs.instanceUrl, vcs.namespace, vcs.repoName);
  if (!remote.exists) {
    throw new Error("Le dépôt n'existe pas encore.");
  }

  const files: { path: string; content: Buffer | string }[] = [
    { path: "docs/hermes/README.md", content: DEPOSIT_README },
  ];

  const docx = await readGeneratedDocx(input.project.id, input.document.id);
  if (docx) {
    files.push({
      path: "docs/hermes/mandat-initialisation-du-projet.docx",
      content: docx,
    });
  }

  const pdf = await markdownToPdfBuffer(input.document.title, input.document.contentMarkdown);
  files.push({
    path: "docs/hermes/mandat-initialisation-du-projet.pdf",
    content: pdf,
  });

  const sha = await commitRepoFiles({
    provider: vcs.provider,
    instanceUrl: vcs.instanceUrl,
    namespace: vcs.namespace,
    repoName: vcs.repoName,
    repoId: remote.id,
    branch: remote.defaultBranch ?? "main",
    message: "docs(hermes): mandat d'initialisation généré par PROJECTOR",
    files,
  });

  return {
    sha,
    vcs: {
      ...vcs,
      namespaceConfirmed: true,
      cloneUrl: remote.cloneUrl ?? vcs.cloneUrl,
      webUrl: remote.webUrl ?? vcs.webUrl,
      lastCommitSha: sha,
      lastCommitAt: new Date().toISOString(),
      repoStatus: vcs.repoStatus === "cree" ? "cree" : "lie",
      repoError: undefined,
    },
  };
}
