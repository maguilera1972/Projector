import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { DeclarationForm } from "@/components/project/declaration-form";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getDeclarationById } from "@/lib/db/store";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { getRequestTranslator } from "@/lib/i18n/server";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function DeclarationDetailPage({ params }: PageProps) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_READ)) {
    redirect("/projets");
  }
  const { id } = await params;
  const declaration = await getDeclarationById(id);
  if (!declaration) notFound();
  if (
    !isPlatformAdmin(user) &&
    declaration.createdBy !== user.id &&
    declaration.chefDeProjetId !== user.id
  ) {
    redirect("/projets");
  }
  const { t } = await getRequestTranslator();

  return (
    <>
      <Header title={declaration.projectName || t("declaration.title")} subtitle={t("declaration.subtitle")} user={user} />
      <main className="p-8">
        <DeclarationForm initial={declaration} canValidate={isPlatformAdmin(user)} />
      </main>
    </>
  );
}
