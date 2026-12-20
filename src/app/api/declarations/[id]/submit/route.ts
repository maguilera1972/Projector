import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getDeclarationById } from "@/lib/db/store";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { DeclarationError, submitDeclaration } from "@/lib/declarations/service";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await params;
  const existing = await getDeclarationById(id);
  if (!existing) return NextResponse.json({ error: "Déclaration introuvable." }, { status: 404 });
  if (
    !isPlatformAdmin(user) &&
    existing.createdBy !== user.id &&
    existing.chefDeProjetId !== user.id
  ) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const result = await submitDeclaration(user, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DeclarationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Soumission impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
