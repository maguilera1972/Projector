import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getVcsSettings } from "@/lib/db/store";
import { lookupNamespace } from "@/lib/vcs/client";
import { getVcsToken } from "@/lib/vcs/tokens";
import { assertNamespace, normalizeInstanceUrl, VcsValidationError } from "@/lib/vcs/urls";
import type { VcsProvider } from "@/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      provider?: VcsProvider;
      instanceUrl?: string;
      namespace?: string;
    };
    const settings = await getVcsSettings();
    const provider: VcsProvider = body.provider === "github" ? "github" : "gitlab";
    const instanceUrl = normalizeInstanceUrl(
      body.instanceUrl?.trim() ||
        (provider === "gitlab" ? settings.gitlab.instanceUrl : settings.github.apiBase),
    );
    const namespace = assertNamespace(provider, body.namespace ?? "");
    if (!(await getVcsToken(provider))) {
      return NextResponse.json({ exists: true, confirmed: false, status: "a_confirmer" });
    }
    const lookup = await lookupNamespace(provider, instanceUrl, namespace);
    return NextResponse.json({
      exists: lookup.exists,
      confirmed: lookup.confirmed,
      status: lookup.exists ? "confirme" : "introuvable",
    });
  } catch (error) {
    if (error instanceof VcsValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Vérification impossible.";
    return NextResponse.json({ error: message }, { status: 424 });
  }
}
