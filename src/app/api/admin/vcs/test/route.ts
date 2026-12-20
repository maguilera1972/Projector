import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { getVcsSettings } from "@/lib/db/store";
import { testVcsConnection, VcsClientError } from "@/lib/vcs/client";
import type { VcsProvider } from "@/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (!isPlatformAdmin(user) || user.role === "guest") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { provider?: VcsProvider };
  const provider = body.provider === "github" ? "github" : "gitlab";
  const settings = await getVcsSettings();
  const instanceUrl = provider === "gitlab" ? settings.gitlab.instanceUrl : settings.github.apiBase;

  try {
    const identity = await testVcsConnection(provider, instanceUrl);
    return NextResponse.json({
      ok: true,
      provider,
      username: identity.username,
      name: identity.name ?? null,
    });
  } catch (error) {
    const status = error instanceof VcsClientError ? error.status : 424;
    const message = error instanceof Error ? error.message : "Test impossible.";
    return NextResponse.json({ error: message }, { status: status === 409 ? 409 : 424 });
  }
}
