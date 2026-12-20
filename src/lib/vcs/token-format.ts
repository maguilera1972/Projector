import type { VcsProvider, VcsTokenSecrets } from "@/types";
import { isEncryptedSecret } from "@/lib/crypto/aes-gcm";

const MAX_TOKEN_LENGTH = 2048;

export function envTokenName(provider: VcsProvider): "GITLAB_DEV_TOKEN" | "GITHUB_DEV_TOKEN" {
  return provider === "gitlab" ? "GITLAB_DEV_TOKEN" : "GITHUB_DEV_TOKEN";
}

export function tokenFromEnv(provider: VcsProvider): string | undefined {
  const value = process.env[envTokenName(provider)]?.trim();
  return value ? value : undefined;
}

export function tokenHint(token: string): string | null {
  return token.length >= 4 ? token.slice(-4) : null;
}

export function normalizeVcsTokenSecrets(raw: unknown): VcsTokenSecrets {
  if (!raw || typeof raw !== "object") return {};
  const input = raw as Record<string, unknown>;
  const secrets: VcsTokenSecrets = {};
  if (isEncryptedSecret(input.gitlab)) secrets.gitlab = input.gitlab;
  if (isEncryptedSecret(input.github)) secrets.github = input.github;
  return secrets;
}

export function parseSubmittedToken(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const token = value.trim();
  if (!token) return undefined;
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new Error("Jeton trop long.");
  }
  if (/\s/.test(token)) {
    throw new Error("Jeton invalide.");
  }
  return token;
}
