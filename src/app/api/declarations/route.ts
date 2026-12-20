import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { listDeclarations } from "@/lib/db/store";
import { DeclarationError, saveDeclarationDraft } from "@/lib/declarations/service";
import type { SaveDeclarationInput } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_READ)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const declarations = await listDeclarations();
  const visible =
    user.role === "admin"
      ? declarations
      : declarations.filter((item) => item.createdBy === user.id || item.chefDeProjetId === user.id);
  return NextResponse.json({ declarations: visible });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as Partial<SaveDeclarationInput>;
    const declaration = await saveDeclarationDraft(user, body);
    return NextResponse.json({ declaration }, { status: 201 });
  } catch (error) {
    if (error instanceof DeclarationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Enregistrement impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
