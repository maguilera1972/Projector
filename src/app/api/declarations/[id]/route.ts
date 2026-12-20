import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getDeclarationById } from "@/lib/db/store";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { DeclarationError, saveDeclarationDraft } from "@/lib/declarations/service";
import type { SaveDeclarationInput } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function canAccess(user: { id: string; role: string }, declaration: { createdBy: string; chefDeProjetId: string }) {
  return user.role === "admin" || declaration.createdBy === user.id || declaration.chefDeProjetId === user.id;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_READ)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await params;
  const declaration = await getDeclarationById(id);
  if (!declaration) return NextResponse.json({ error: "Déclaration introuvable." }, { status: 404 });
  if (!canAccess(user, declaration) && !isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  return NextResponse.json({ declaration });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await params;
  const existing = await getDeclarationById(id);
  if (!existing) return NextResponse.json({ error: "Déclaration introuvable." }, { status: 404 });
  if (!canAccess(user, existing) && !isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as Partial<SaveDeclarationInput>;
    const declaration = await saveDeclarationDraft(user, body, id);
    return NextResponse.json({ declaration });
  } catch (error) {
    if (error instanceof DeclarationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Enregistrement impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
