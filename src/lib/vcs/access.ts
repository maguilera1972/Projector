import type { SessionUser } from "@/lib/auth/permissions";
import { canUserActAsChefDeProjet, isPlatformAdmin } from "@/lib/hermes/project-roles";
import type { Portfolio, Project, VcsAdminSettings } from "@/types";

export function canConfigureVcsTokens(user: SessionUser): boolean {
  return isPlatformAdmin(user) && user.role !== "guest";
}

export function canCreateOrLinkRepo(
  user: SessionUser,
  project: Project,
  settings: VcsAdminSettings,
  portfolio?: Portfolio | null,
): boolean {
  if (user.role === "guest") return false;
  if (isPlatformAdmin(user)) return true;
  if (!settings.allowPmCreateRepo) return false;
  return canUserActAsChefDeProjet(user, project, portfolio);
}

export function canEditProjectVcs(
  user: SessionUser,
  project: Project,
  portfolio?: Portfolio | null,
): boolean {
  if (user.role === "guest") return false;
  if (isPlatformAdmin(user)) return true;
  return canUserActAsChefDeProjet(user, project, portfolio);
}
