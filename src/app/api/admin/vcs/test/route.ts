import { NextResponse } from "next/server";
import { getVcsSettings } from "@/lib/db/store";
import { requireVcsAdmin } from "@/lib/vcs/admin-auth";
import { testVcsConnection, VcsClientError } from "@/lib/vcs/client";
import type { VcsProvider } from "@/types";

export async function POST(request: Request) {
  const guard = await requireVcsAdmin();
  if (guard.error) return guard.error;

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
