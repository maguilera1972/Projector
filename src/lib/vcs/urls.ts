import type { VcsProvider, VcsVisibility } from "@/types";

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^\[?[0-9a-fA-F:]+\]?$/;
const SLUG = /^[a-z0-9](?:[a-z0-9._-]{0,98}[a-z0-9])?$/;
const NAMESPACE_SEGMENT = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,98}[A-Za-z0-9])?$/;

export class VcsValidationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export function isIpHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  return IPV4.test(host) || (host.includes(":") && IPV6.test(host));
}

function allowMockHttp(hostname: string): boolean {
  return (
    process.env.PROJECTOR_VCS_ALLOW_HTTP_MOCK === "true" &&
    (hostname === "127.0.0.1" || hostname === "localhost")
  );
}

/** Refuse les IP, HTTP (hors mock local) et les hôtes vides. */
export function parsePublicHttpsUrl(raw: string, field: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new VcsValidationError("invalidUrl", `${field} : URL invalide.`);
  }
  if (isIpHostname(url.hostname)) {
    throw new VcsValidationError("ipForbidden", `${field} : utilisez un nom de domaine, jamais une adresse IP.`);
  }
  const mock = allowMockHttp(url.hostname);
  if (url.protocol !== "https:" && !(mock && url.protocol === "http:")) {
    throw new VcsValidationError("httpsRequired", `${field} : HTTPS est obligatoire.`);
  }
  if (url.username || url.password) {
    throw new VcsValidationError("credentialsInUrl", `${field} : n'incluez pas d'identifiants dans l'URL.`);
  }
  return url;
}

export function normalizeInstanceUrl(raw: string, field = "URL"): string {
  const url = parsePublicHttpsUrl(raw, field);
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
}

export function githubWebBaseFromApi(apiBase: string): string {
  const url = parsePublicHttpsUrl(apiBase, "API GitHub");
  if (url.hostname === "api.github.com") return "https://github.com";
  const path = url.pathname.replace(/\/+$/, "");
  if (path.endsWith("/api/v3")) {
    return `${url.protocol}//${url.host}${path.slice(0, -"/api/v3".length) || ""}` || `${url.protocol}//${url.host}`;
  }
  return `${url.protocol}//${url.host}`;
}

export function isValidRepoSlug(value: string): boolean {
  return SLUG.test(value);
}

export function isValidNamespace(provider: VcsProvider, value: string): boolean {
  const parts = value.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  if (provider === "github" && parts.length !== 1) return false;
  return parts.every((part) => NAMESPACE_SEGMENT.test(part));
}

export function sanitizeRepoSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "")
    .slice(0, 100);
}

export function assertRepoSlug(value: string): string {
  const slug = value.trim();
  if (!isValidRepoSlug(slug)) {
    throw new VcsValidationError(
      "invalidSlug",
      "Le nom du dépôt doit être un identifiant en minuscules (lettres, chiffres, points, tirets).",
    );
  }
  return slug;
}

export function assertNamespace(provider: VcsProvider, value: string): string {
  const namespace = value.trim().replace(/^\/+|\/+$/g, "");
  if (!isValidNamespace(provider, namespace)) {
    throw new VcsValidationError("invalidNamespace", "Namespace / groupe / organisation invalide.");
  }
  return namespace;
}

export function buildCloneUrl(
  provider: VcsProvider,
  instanceUrl: string,
  namespace: string,
  repoName: string,
): string {
  const base = provider === "github" ? githubWebBaseFromApi(instanceUrl) : normalizeInstanceUrl(instanceUrl);
  return `${base.replace(/\/+$/, "")}/${namespace}/${repoName}.git`;
}

export function buildWebUrl(
  provider: VcsProvider,
  instanceUrl: string,
  namespace: string,
  repoName: string,
): string {
  const base = provider === "github" ? githubWebBaseFromApi(instanceUrl) : normalizeInstanceUrl(instanceUrl);
  return `${base.replace(/\/+$/, "")}/${namespace}/${repoName}`;
}

export function parseVisibility(
  value: unknown,
  allowPublic: boolean,
  fallback: VcsVisibility,
): VcsVisibility {
  const visibility: VcsVisibility = value === "public" ? "public" : "private";
  if (visibility === "public" && !allowPublic) return "private";
  if (value !== "public" && value !== "private") return fallback;
  return visibility;
}

export function encodeGitlabPath(path: string): string {
  return encodeURIComponent(path);
}
