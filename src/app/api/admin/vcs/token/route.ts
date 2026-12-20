import { NextResponse } from "next/server";
import { getVcsSettings } from "@/lib/db/store";
import { requireVcsAdmin } from "@/lib/vcs/admin-auth";
import {
  adminVcsView,
  clearAdminVcsToken,
  parseSubmittedToken,
  saveAdminVcsToken,
} from "@/lib/vcs/tokens";
import type { VcsProvider } from "@/types";

function readProvider(value: unknown): VcsProvider | null {
  return value === "gitlab" || value === "github" ? value : null;
}

export async function PUT(request: Request) {
  const guard = await requireVcsAdmin();
  if (guard.error) return guard.error;
  try {
    const body = (await request.json()) as { provider?: unknown; token?: unknown };
    const provider = readProvider(body.provider);
    if (!provider) {
      return NextResponse.json({ error: "Fournisseur invalide." }, { status: 400 });
    }
    const token = parseSubmittedToken(body.token);
    if (!token) {
      return NextResponse.json({ error: "Saisissez un jeton non vide." }, { status: 400 });
    }
    await saveAdminVcsToken(provider, token, { id: guard.user.id, name: guard.user.name });
    const settings = await getVcsSettings();
    return NextResponse.json({ settings: await adminVcsView(settings) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Enregistrement impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const guard = await requireVcsAdmin();
  if (guard.error) return guard.error;
  try {
    const body = (await request.json().catch(() => ({}))) as { provider?: unknown };
    const provider = readProvider(body.provider);
    if (!provider) {
      return NextResponse.json({ error: "Fournisseur invalide." }, { status: 400 });
    }
    await clearAdminVcsToken(provider, { id: guard.user.id, name: guard.user.name });
    const settings = await getVcsSettings();
    return NextResponse.json({ settings: await adminVcsView(settings) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Suppression impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
