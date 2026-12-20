import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { DeclarationForm } from "@/components/project/declaration-form";
import { getSessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { isPlatformAdmin } from "@/lib/hermes/project-roles";
import { getRequestTranslator } from "@/lib/i18n/server";

export default async function NewDeclarationPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "guest" || !hasPermission(user, PERMISSIONS.PROJECTS_WRITE)) {
    redirect("/projets");
  }
  const { t } = await getRequestTranslator();

  return (
    <>
      <Header title={t("declaration.title")} subtitle={t("declaration.subtitle")} user={user} />
      <main className="p-8">
        <DeclarationForm canValidate={isPlatformAdmin(user)} />
      </main>
    </>
  );
}
