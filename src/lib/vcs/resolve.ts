import type { SessionUser } from "@/lib/auth/permissions";
import type {
  ProjectVcsLocation,
  VcsAdminSettings,
  VcsProvider,
  VcsVisibility,
} from "@/types";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { lookupNamespace } from "@/lib/vcs/client";
import { getVcsToken } from "@/lib/vcs/tokens";
import {
  assertNamespace,
  assertRepoSlug,
  buildCloneUrl,
  buildWebUrl,
  githubWebBaseFromApi,
  normalizeInstanceUrl,
  parseVisibility,
  sanitizeRepoSlug,
  VcsValidationError,
} from "@/lib/vcs/urls";

export async function resolveDeclaredVcsLocation(input: {
  settings: VcsAdminSettings;
  user: SessionUser;
  softwareDevelopment: boolean;
  projectName: string;
  declared?: Partial<ProjectVcsLocation>;
}): Promise<ProjectVcsLocation | undefined> {
  if (!input.softwareDevelopment) return undefined;

  const admin = isPlatformAdmin(input.user);
  const canOverride = admin || input.settings.allowOverrides;
  const provider: VcsProvider =
    canOverride && (input.declared?.provider === "github" || input.declared?.provider === "gitlab")
      ? input.declared.provider
      : input.settings.defaultProvider;

  const defaults =
    provider === "gitlab"
      ? {
          instanceUrl: input.settings.gitlab.instanceUrl,
          namespace: input.settings.gitlab.defaultGroup,
          visibility: input.settings.gitlab.defaultVisibility,
          allowOther: input.settings.gitlab.allowOtherGroups,
        }
      : {
          instanceUrl: input.settings.github.apiBase,
          namespace: input.settings.github.defaultOrg,
          visibility: input.settings.github.defaultVisibility,
          allowOther: input.settings.github.allowOtherOrgs,
        };

  const instanceRaw =
    canOverride && input.declared?.instanceUrl?.trim()
      ? input.declared.instanceUrl
      : defaults.instanceUrl;
  const instanceUrl =
    provider === "github"
      ? normalizeInstanceUrl(instanceRaw, "API GitHub")
      : normalizeInstanceUrl(instanceRaw, "Instance GitLab");

  const namespaceRaw =
    (canOverride || defaults.allowOther) && input.declared?.namespace?.trim()
      ? input.declared.namespace
      : defaults.namespace;
  if (!namespaceRaw.trim()) {
    throw new VcsValidationError(
      "namespaceRequired",
      "Indiquez le groupe, l'organisation ou l'utilisateur cible du dépôt.",
    );
  }
  const namespace = assertNamespace(provider, namespaceRaw);

  if (!admin && !canOverride && namespace !== defaults.namespace) {
    throw new VcsValidationError("overrideForbidden", "L'administrateur n'autorise pas un autre namespace.");
  }
  if (!admin && provider === "gitlab" && !input.settings.gitlab.allowOtherGroups && namespace !== input.settings.gitlab.defaultGroup) {
    throw new VcsValidationError("overrideForbidden", "L'administrateur n'autorise pas un autre groupe GitLab.");
  }
  if (!admin && provider === "github" && !input.settings.github.allowOtherOrgs && namespace !== input.settings.github.defaultOrg) {
    throw new VcsValidationError("overrideForbidden", "L'administrateur n'autorise pas une autre organisation GitHub.");
  }

  const repoName = assertRepoSlug(
    input.declared?.repoName?.trim() || sanitizeRepoSlug(input.projectName) || "projet",
  );

  const visibility: VcsVisibility = parseVisibility(
    input.declared?.visibility,
    input.settings.allowPublicRepos,
    defaults.visibility,
  );

  let namespaceConfirmed = false;
  if (await getVcsToken(provider)) {
    const lookup = await lookupNamespace(provider, instanceUrl, namespace);
    if (lookup.confirmed && !lookup.exists) {
      throw new VcsValidationError("namespaceMissing", "Le namespace indiqué est introuvable sur l'instance.");
    }
    namespaceConfirmed = lookup.confirmed && lookup.exists;
  }

  const cloneBase = provider === "github" ? githubWebBaseFromApi(instanceUrl) : instanceUrl;

  return {
    provider,
    instanceUrl,
    namespace,
    repoName,
    visibility,
    linkExisting: Boolean(input.declared?.linkExisting),
    namespaceConfirmed,
    cloneUrl: buildCloneUrl(provider, provider === "github" ? instanceUrl : cloneBase, namespace, repoName),
    webUrl: buildWebUrl(provider, provider === "github" ? instanceUrl : cloneBase, namespace, repoName),
    repoStatus: namespaceConfirmed ? undefined : "a_confirmer",
  };
}
