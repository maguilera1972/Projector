import type { EncryptedSecret, VcsAdminSettings, VcsProvider, VcsTokenStatus } from "@/types";
import { decryptSecret, encryptSecret } from "@/lib/crypto/aes-gcm";
import {
  clearVcsTokenSecret,
  readVcsTokenSecrets,
  writeVcsTokenSecret,
  type AuditActor,
} from "@/lib/db/store";
import { tokenFromEnv, tokenHint } from "@/lib/vcs/token-format";
import { githubWebBaseFromApi } from "@/lib/vcs/urls";

function decryptStoredToken(payload: EncryptedSecret | undefined): string | undefined {
  if (!payload) return undefined;
  try {
    const token = decryptSecret(payload).trim();
    return token ? token : undefined;
  } catch {
    return undefined;
  }
}

/** Jeton effectif : administration s'il est stocké, sinon variable d'environnement. */
export async function getVcsToken(provider: VcsProvider): Promise<string | undefined> {
  const secrets = await readVcsTokenSecrets();
  return decryptStoredToken(secrets[provider]) ?? tokenFromEnv(provider);
}

export async function getVcsTokenStatus(provider: VcsProvider): Promise<VcsTokenStatus> {
  const secrets = await readVcsTokenSecrets();
  const stored = decryptStoredToken(secrets[provider]);
  if (stored) {
    return { configured: true, hint: tokenHint(stored), source: "admin" };
  }
  const env = tokenFromEnv(provider);
  if (env) {
    return { configured: true, hint: tokenHint(env), source: "env" };
  }
  return { configured: false, hint: null, source: "none" };
}

export async function saveAdminVcsToken(
  provider: VcsProvider,
  token: string,
  actor: AuditActor,
): Promise<VcsTokenStatus> {
  const encrypted = encryptSecret(token);
  const roundTrip = decryptSecret(encrypted);
  if (roundTrip !== token) {
    throw new Error("Chiffrement du jeton impossible.");
  }
  await writeVcsTokenSecret(provider, encrypted, actor, tokenHint(token));
  return getVcsTokenStatus(provider);
}

export async function clearAdminVcsToken(
  provider: VcsProvider,
  actor: AuditActor,
): Promise<VcsTokenStatus> {
  const current = await getVcsTokenStatus(provider);
  await clearVcsTokenSecret(provider, actor, current.source === "admin" ? current.hint : null);
  return getVcsTokenStatus(provider);
}

export async function publicVcsDefaults(settings: VcsAdminSettings) {
  const [gitlab, github] = await Promise.all([getVcsToken("gitlab"), getVcsToken("github")]);
  return {
    ...settings,
    githubWebBase: githubWebBaseFromApi(settings.github.apiBase),
    tokens: {
      gitlab: { configured: Boolean(gitlab) },
      github: { configured: Boolean(github) },
    },
  };
}

export async function adminVcsView(settings: VcsAdminSettings) {
  const [gitlab, github] = await Promise.all([
    getVcsTokenStatus("gitlab"),
    getVcsTokenStatus("github"),
  ]);
  return {
    ...settings,
    githubWebBase: githubWebBaseFromApi(settings.github.apiBase),
    tokens: { gitlab, github },
  };
}

export { parseSubmittedToken, tokenHint } from "@/lib/vcs/token-format";
