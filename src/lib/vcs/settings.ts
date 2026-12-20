import type {
  VcsAdminSettings,
  VcsProvider,
  VcsTokenStatus,
} from "@/types";
import { githubWebBaseFromApi, normalizeInstanceUrl } from "@/lib/vcs/urls";

export const DEFAULT_GITLAB_INSTANCE = "https://gitlab.aguilera.ch";
export const DEFAULT_GITHUB_API = "https://api.github.com";

export function defaultVcsSettings(): VcsAdminSettings {
  return {
    defaultProvider: "gitlab",
    gitlab: {
      instanceUrl: DEFAULT_GITLAB_INSTANCE,
      defaultGroup: "",
      defaultVisibility: "private",
      allowOtherGroups: true,
    },
    github: {
      apiBase: DEFAULT_GITHUB_API,
      defaultOrg: "",
      defaultVisibility: "private",
      allowOtherOrgs: true,
    },
    allowPublicRepos: false,
    allowOverrides: true,
    allowPmCreateRepo: false,
    autoCreateOnValidation: false,
  };
}

export function normalizeVcsSettings(raw: Partial<VcsAdminSettings> | undefined): VcsAdminSettings {
  const base = defaultVcsSettings();
  if (!raw) return base;
  const gitlabInstance = raw.gitlab?.instanceUrl?.trim() || base.gitlab.instanceUrl;
  const githubApi = raw.github?.apiBase?.trim() || base.github.apiBase;
  return {
    defaultProvider: raw.defaultProvider === "github" ? "github" : "gitlab",
    gitlab: {
      instanceUrl: gitlabInstance,
      defaultGroup: raw.gitlab?.defaultGroup?.trim() ?? "",
      defaultVisibility: raw.gitlab?.defaultVisibility === "public" ? "public" : "private",
      allowOtherGroups: raw.gitlab?.allowOtherGroups !== false,
    },
    github: {
      apiBase: githubApi,
      defaultOrg: raw.github?.defaultOrg?.trim() ?? "",
      defaultVisibility: raw.github?.defaultVisibility === "public" ? "public" : "private",
      allowOtherOrgs: raw.github?.allowOtherOrgs !== false,
    },
    allowPublicRepos: Boolean(raw.allowPublicRepos),
    allowOverrides: raw.allowOverrides !== false,
    allowPmCreateRepo: Boolean(raw.allowPmCreateRepo),
    autoCreateOnValidation: Boolean(raw.autoCreateOnValidation),
  };
}

function tokenFromEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function getVcsToken(provider: VcsProvider): string | undefined {
  return provider === "gitlab"
    ? tokenFromEnv("GITLAB_DEV_TOKEN")
    : tokenFromEnv("GITHUB_DEV_TOKEN");
}

export function getVcsTokenStatus(provider: VcsProvider): VcsTokenStatus {
  const token = getVcsToken(provider);
  if (!token) return { configured: false };
  return { configured: true, last4: token.slice(-4) };
}

export function publicVcsDefaults(settings: VcsAdminSettings) {
  return {
    ...settings,
    githubWebBase: githubWebBaseFromApi(settings.github.apiBase),
    tokens: {
      gitlab: { configured: Boolean(getVcsToken("gitlab")) },
      github: { configured: Boolean(getVcsToken("github")) },
    },
  };
}

export function adminVcsView(settings: VcsAdminSettings) {
  return {
    ...settings,
    githubWebBase: githubWebBaseFromApi(settings.github.apiBase),
    tokens: {
      gitlab: getVcsTokenStatus("gitlab"),
      github: getVcsTokenStatus("github"),
    },
  };
}

export function sanitizeAdminVcsPatch(body: Partial<VcsAdminSettings>): VcsAdminSettings {
  const current = normalizeVcsSettings(body);
  return {
    ...current,
    gitlab: {
      ...current.gitlab,
      instanceUrl: normalizeInstanceUrl(current.gitlab.instanceUrl, "Instance GitLab"),
    },
    github: {
      ...current.github,
      apiBase: normalizeInstanceUrl(current.github.apiBase, "API GitHub"),
    },
  };
}
