import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";
import type { EncryptedSecret } from "@/types";

const ALG = "aes-256-gcm" as const;
const IV_LEN = 12;
const KEY_LEN = 32;
const SALT = "projector-vcs-token-v1";

function encryptionKey(): Buffer {
  const secret = process.env.PROJECTOR_SECRET?.trim();
  if (!secret) {
    throw new Error("PROJECTOR_SECRET manquant pour chiffrer les jetons.");
  }
  return scryptSync(secret, SALT, KEY_LEN);
}

export function isEncryptedSecret(value: unknown): value is EncryptedSecret {
  if (!value || typeof value !== "object") return false;
  const candidate = value as EncryptedSecret;
  return (
    candidate.v === 1 &&
    candidate.alg === ALG &&
    typeof candidate.iv === "string" &&
    typeof candidate.tag === "string" &&
    typeof candidate.data === "string" &&
    candidate.iv.length > 0 &&
    candidate.tag.length > 0 &&
    candidate.data.length > 0
  );
}

export function encryptSecret(plain: string): EncryptedSecret {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALG, encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return {
    v: 1,
    alg: ALG,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: data.toString("base64"),
  };
}

export function decryptSecret(payload: EncryptedSecret): string {
  const decipher = createDecipheriv(ALG, encryptionKey(), Buffer.from(payload.iv, "base64"));
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(payload.data, "base64")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}
