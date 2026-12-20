import type { VcsProvider, VcsVisibility } from "@/types";
import {
  buildCloneUrl,
  buildWebUrl,
  encodeGitlabPath,
  githubWebBaseFromApi,
  normalizeInstanceUrl,
} from "@/lib/vcs/urls";
import { getVcsToken } from "@/lib/vcs/tokens";

export interface VcsIdentity {
  username: string;
  name?: string;
}

export interface VcsRepoInfo {
  exists: boolean;
  cloneUrl?: string;
  webUrl?: string;
  defaultBranch?: string;
  id?: string | number;
}

export interface VcsFileCommit {
  path: string;
  content: Buffer | string;
}

export class VcsClientError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function redact(text: string): string {
  return text
    .replace(/ghp_[A-Za-z0-9_]+/g, "[redacted]")
    .replace(/glpat-[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/PRIVATE-TOKEN:\s*\S+/gi, "PRIVATE-TOKEN: [redacted]");
}

async function vcsFetch(
  url: string,
  init: RequestInit & { provider: VcsProvider; token: string },
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.provider === "gitlab") {
    headers.set("PRIVATE-TOKEN", init.token);
  } else {
    headers.set("Authorization", `Bearer ${init.token}`);
    headers.set("X-GitHub-Api-Version", "2022-11-28");
    headers.set("User-Agent", "PROJECTOR-HERMES");
  }
  try {
    return await fetch(url, { ...init, headers, cache: "no-store" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "réseau";
    throw new VcsClientError(502, redact(`Connexion VCS impossible : ${message}`));
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new VcsClientError(response.status, "Réponse VCS illisible.");
  }
}

async function requireToken(provider: VcsProvider): Promise<string> {
  const token = await getVcsToken(provider);
  if (!token) {
    throw new VcsClientError(
      409,
      provider === "gitlab"
        ? "Jeton GitLab non configuré."
        : "Jeton GitHub non configuré.",
    );
  }
  return token;
}

export async function testVcsConnection(
  provider: VcsProvider,
  instanceUrl: string,
): Promise<VcsIdentity> {
  const token = await requireToken(provider);
  if (provider === "gitlab") {
    const base = normalizeInstanceUrl(instanceUrl);
    const response = await vcsFetch(`${base}/api/v4/user`, {
      method: "GET",
      provider,
      token,
    });
    if (!response.ok) {
      throw new VcsClientError(response.status, "Échec du test GitLab (/api/v4/user).");
    }
    const data = await readJson<{ username?: string; name?: string }>(response);
    return { username: data.username ?? "?", name: data.name };
  }
  const api = normalizeInstanceUrl(instanceUrl);
  const response = await vcsFetch(`${api.replace(/\/+$/, "")}/user`, {
    method: "GET",
    provider,
    token,
  });
  if (!response.ok) {
    throw new VcsClientError(response.status, "Échec du test GitHub (/user).");
  }
  const data = await readJson<{ login?: string; name?: string }>(response);
  return { username: data.login ?? "?", name: data.name ?? undefined };
}

export async function lookupNamespace(
  provider: VcsProvider,
  instanceUrl: string,
  namespace: string,
): Promise<{ exists: boolean; id?: string | number; confirmed: boolean }> {
  const token = await getVcsToken(provider);
  if (!token) return { exists: true, confirmed: false };

  if (provider === "gitlab") {
    const base = normalizeInstanceUrl(instanceUrl);
    const encoded = encodeGitlabPath(namespace);
    const group = await vcsFetch(`${base}/api/v4/groups/${encoded}`, {
      method: "GET",
      provider,
      token,
    });
    if (group.ok) {
      const data = await readJson<{ id?: number }>(group);
      return { exists: true, id: data.id, confirmed: true };
    }
    const ns = await vcsFetch(`${base}/api/v4/namespaces/${encoded}`, {
      method: "GET",
      provider,
      token,
    });
    if (ns.ok) {
      const data = await readJson<{ id?: number }>(ns);
      return { exists: true, id: data.id, confirmed: true };
    }
    if (group.status === 404 && ns.status === 404) {
      return { exists: false, confirmed: true };
    }
    throw new VcsClientError(group.status, "Impossible de vérifier le groupe GitLab.");
  }

  const api = normalizeInstanceUrl(instanceUrl).replace(/\/+$/, "");
  const org = await vcsFetch(`${api}/orgs/${encodeURIComponent(namespace)}`, {
    method: "GET",
    provider,
    token,
  });
  if (org.ok) return { exists: true, confirmed: true };
  const user = await vcsFetch(`${api}/users/${encodeURIComponent(namespace)}`, {
    method: "GET",
    provider,
    token,
  });
  if (user.ok) return { exists: true, confirmed: true };
  if (org.status === 404 && user.status === 404) return { exists: false, confirmed: true };
  throw new VcsClientError(org.status, "Impossible de vérifier l'organisation GitHub.");
}

export async function getRemoteRepo(
  provider: VcsProvider,
  instanceUrl: string,
  namespace: string,
  repoName: string,
): Promise<VcsRepoInfo> {
  const token = await requireToken(provider);
  if (provider === "gitlab") {
    const base = normalizeInstanceUrl(instanceUrl);
    const path = encodeGitlabPath(`${namespace}/${repoName}`);
    const response = await vcsFetch(`${base}/api/v4/projects/${path}`, {
      method: "GET",
      provider,
      token,
    });
    if (response.status === 404) return { exists: false };
    if (!response.ok) {
      throw new VcsClientError(response.status, "Lecture du projet GitLab impossible.");
    }
    const data = await readJson<{
      id?: number;
      http_url_to_repo?: string;
      web_url?: string;
      default_branch?: string;
    }>(response);
    return {
      exists: true,
      id: data.id,
      cloneUrl: data.http_url_to_repo ?? buildCloneUrl(provider, instanceUrl, namespace, repoName),
      webUrl: data.web_url ?? buildWebUrl(provider, instanceUrl, namespace, repoName),
      defaultBranch: data.default_branch ?? "main",
    };
  }

  const api = normalizeInstanceUrl(instanceUrl).replace(/\/+$/, "");
  const response = await vcsFetch(
    `${api}/repos/${encodeURIComponent(namespace)}/${encodeURIComponent(repoName)}`,
    { method: "GET", provider, token },
  );
  if (response.status === 404) return { exists: false };
  if (!response.ok) {
    throw new VcsClientError(response.status, "Lecture du dépôt GitHub impossible.");
  }
  const data = await readJson<{
    id?: number;
    clone_url?: string;
    html_url?: string;
    default_branch?: string;
  }>(response);
  return {
    exists: true,
    id: data.id,
    cloneUrl: data.clone_url ?? buildCloneUrl(provider, instanceUrl, namespace, repoName),
    webUrl: data.html_url ?? buildWebUrl(provider, instanceUrl, namespace, repoName),
    defaultBranch: data.default_branch ?? "main",
  };
}

export async function createRemoteRepo(input: {
  provider: VcsProvider;
  instanceUrl: string;
  namespace: string;
  repoName: string;
  visibility: VcsVisibility;
  namespaceId?: string | number;
}): Promise<VcsRepoInfo> {
  const token = await requireToken(input.provider);
  if (input.provider === "gitlab") {
    const base = normalizeInstanceUrl(input.instanceUrl);
    const body: Record<string, unknown> = {
      name: input.repoName,
      path: input.repoName,
      visibility: input.visibility,
      initialize_with_readme: true,
    };
    if (input.namespaceId !== undefined) body.namespace_id = input.namespaceId;
    const response = await vcsFetch(`${base}/api/v4/projects`, {
      method: "POST",
      provider: input.provider,
      token,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new VcsClientError(response.status, "Création du projet GitLab impossible.");
    }
    const data = await readJson<{
      id?: number;
      http_url_to_repo?: string;
      web_url?: string;
      default_branch?: string;
    }>(response);
    return {
      exists: true,
      id: data.id,
      cloneUrl: data.http_url_to_repo ?? buildCloneUrl(input.provider, input.instanceUrl, input.namespace, input.repoName),
      webUrl: data.web_url ?? buildWebUrl(input.provider, input.instanceUrl, input.namespace, input.repoName),
      defaultBranch: data.default_branch ?? "main",
    };
  }

  const api = normalizeInstanceUrl(input.instanceUrl).replace(/\/+$/, "");
  const identity = await testVcsConnection("github", input.instanceUrl);
  const isUserRepo = identity.username.toLowerCase() === input.namespace.toLowerCase();
  const url = isUserRepo
    ? `${api}/user/repos`
    : `${api}/orgs/${encodeURIComponent(input.namespace)}/repos`;
  const response = await vcsFetch(url, {
    method: "POST",
    provider: input.provider,
    token,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.repoName,
      private: input.visibility !== "public",
      auto_init: true,
    }),
  });
  if (!response.ok) {
    throw new VcsClientError(response.status, "Création du dépôt GitHub impossible.");
  }
  const data = await readJson<{
    id?: number;
    clone_url?: string;
    html_url?: string;
    default_branch?: string;
  }>(response);
  return {
    exists: true,
    id: data.id,
    cloneUrl: data.clone_url ?? buildCloneUrl(input.provider, input.instanceUrl, input.namespace, input.repoName),
    webUrl: data.html_url ?? `${githubWebBaseFromApi(input.instanceUrl)}/${input.namespace}/${input.repoName}`,
    defaultBranch: data.default_branch ?? "main",
  };
}

async function gitlabFileExists(
  instanceUrl: string,
  projectId: string | number,
  filePath: string,
  branch: string,
  token: string,
): Promise<boolean> {
  const base = normalizeInstanceUrl(instanceUrl);
  const encoded = encodeURIComponent(filePath);
  const response = await vcsFetch(
    `${base}/api/v4/projects/${projectId}/repository/files/${encoded}?ref=${encodeURIComponent(branch)}`,
    { method: "GET", provider: "gitlab", token },
  );
  return response.ok;
}

async function githubFileSha(
  instanceUrl: string,
  namespace: string,
  repoName: string,
  filePath: string,
  branch: string,
  token: string,
): Promise<string | undefined> {
  const api = normalizeInstanceUrl(instanceUrl).replace(/\/+$/, "");
  const response = await vcsFetch(
    `${api}/repos/${encodeURIComponent(namespace)}/${encodeURIComponent(repoName)}/contents/${filePath
      .split("/")
      .map(encodeURIComponent)
      .join("/")}?ref=${encodeURIComponent(branch)}`,
    { method: "GET", provider: "github", token },
  );
  if (response.status === 404) return undefined;
  if (!response.ok) {
    throw new VcsClientError(response.status, "Lecture d'un fichier GitHub impossible.");
  }
  const data = await readJson<{ sha?: string }>(response);
  return data.sha;
}

export async function commitRepoFiles(input: {
  provider: VcsProvider;
  instanceUrl: string;
  namespace: string;
  repoName: string;
  repoId?: string | number;
  branch: string;
  message: string;
  files: VcsFileCommit[];
}): Promise<string> {
  const token = await requireToken(input.provider);
  if (input.provider === "gitlab") {
    const projectId = input.repoId ?? encodeGitlabPath(`${input.namespace}/${input.repoName}`);
    const actions = [];
    for (const file of input.files) {
      const exists = await gitlabFileExists(
        input.instanceUrl,
        projectId,
        file.path,
        input.branch,
        token,
      );
      const content = Buffer.isBuffer(file.content)
        ? file.content.toString("base64")
        : Buffer.from(file.content, "utf8").toString("base64");
      actions.push({
        action: exists ? "update" : "create",
        file_path: file.path,
        content,
        encoding: "base64",
      });
    }
    const base = normalizeInstanceUrl(input.instanceUrl);
    const response = await vcsFetch(`${base}/api/v4/projects/${projectId}/repository/commits`, {
      method: "POST",
      provider: "gitlab",
      token,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branch: input.branch,
        commit_message: input.message,
        actions,
      }),
    });
    if (!response.ok) {
      throw new VcsClientError(response.status, "Commit GitLab impossible.");
    }
    const data = await readJson<{ id?: string }>(response);
    return data.id ?? "";
  }

  let lastSha = "";
  for (const file of input.files) {
    const sha = await githubFileSha(
      input.instanceUrl,
      input.namespace,
      input.repoName,
      file.path,
      input.branch,
      token,
    );
    const content = Buffer.isBuffer(file.content)
      ? file.content.toString("base64")
      : Buffer.from(file.content, "utf8").toString("base64");
    const api = normalizeInstanceUrl(input.instanceUrl).replace(/\/+$/, "");
    const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
    const response = await vcsFetch(
      `${api}/repos/${encodeURIComponent(input.namespace)}/${encodeURIComponent(input.repoName)}/contents/${encodedPath}`,
      {
        method: "PUT",
        provider: "github",
        token,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: input.message,
          content,
          branch: input.branch,
          sha,
        }),
      },
    );
    if (!response.ok) {
      throw new VcsClientError(response.status, "Dépôt d'un fichier GitHub impossible.");
    }
    const data = await readJson<{ commit?: { sha?: string } }>(response);
    lastSha = data.commit?.sha ?? lastSha;
  }
  return lastSha;
}
