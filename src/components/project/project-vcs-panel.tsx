"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GitBranch, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { tDynamic } from "@/lib/i18n/translate";
import type { Project, ProjectVcsLocation, VcsProvider, VcsVisibility } from "@/types";

interface Defaults {
  defaultProvider: VcsProvider;
  allowPublicRepos: boolean;
  allowOverrides: boolean;
  gitlab: { instanceUrl: string; defaultGroup: string; defaultVisibility: VcsVisibility };
  github: { apiBase: string; defaultOrg: string; defaultVisibility: VcsVisibility };
}

const inputClass =
  "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/20";

export function ProjectVcsPanel({
  project,
  canEdit,
  canCreateRepo,
  defaults,
}: {
  project: Project;
  canEdit: boolean;
  canCreateRepo: boolean;
  defaults: Defaults | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [software, setSoftware] = useState(Boolean(project.softwareDevelopment));
  const [vcs, setVcs] = useState<Partial<ProjectVcsLocation>>(
    project.vcs ?? {
      provider: defaults?.defaultProvider ?? "gitlab",
      instanceUrl:
        (defaults?.defaultProvider ?? "gitlab") === "github"
          ? defaults?.github.apiBase
          : defaults?.gitlab.instanceUrl,
      namespace:
        (defaults?.defaultProvider ?? "gitlab") === "github"
          ? defaults?.github.defaultOrg
          : defaults?.gitlab.defaultGroup,
      repoName: "",
      visibility: "private",
    },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!canEdit && !project.softwareDevelopment) return null;

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${project.id}/vcs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softwareDevelopment: software, vcs }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? t("common.unknownError"));
        return;
      }
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  async function createRepo(linkOnly: boolean) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${project.id}/vcs/repo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkOnly, deposit: true }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? t("common.unknownError"));
        return;
      }
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  const current = project.vcs;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
        <GitBranch className="h-5 w-5 text-brand-indigo" />
        {t("vcs.projectTitle")}
      </h2>
      {current && (
        <dl className="mt-4 space-y-2 text-sm">
          <div>
            <dt className="text-brand-muted">{t("vcs.provider")}</dt>
            <dd className="font-medium">{current.provider === "gitlab" ? "GitLab" : "GitHub"}</dd>
          </div>
          <div>
            <dt className="text-brand-muted">{t("vcs.location")}</dt>
            <dd className="break-all font-medium">
              {current.namespace}/{current.repoName}
            </dd>
          </div>
          {current.cloneUrl && (current.repoStatus === "cree" || current.repoStatus === "lie") && (
            <div>
              <dt className="text-brand-muted">{t("vcs.cloneUrl")}</dt>
              <dd className="break-all font-medium">
                <a className="text-brand-indigo hover:underline" href={current.webUrl} target="_blank" rel="noreferrer">
                  {current.cloneUrl}
                </a>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-brand-muted">{t("common.status")}</dt>
            <dd className="font-medium">
              {current.repoStatus
                ? tDynamic(t, `vcs.repoStatus.${current.repoStatus}`)
                : current.namespaceConfirmed
                  ? t("vcs.confirmed")
                  : t("vcs.toConfirm")}
            </dd>
          </div>
          {current.lastCommitSha && (
            <div>
              <dt className="text-brand-muted">{t("vcs.lastCommit")}</dt>
              <dd className="font-mono text-xs">{current.lastCommitSha}</dd>
            </div>
          )}
          {current.repoError && <p className="text-sm text-red-700">{current.repoError}</p>}
        </dl>
      )}

      {canEdit && (
        <div className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={software} onChange={(e) => setSoftware(e.target.checked)} />
            {t("vcs.softwareProject")}
          </label>
          {software && (
            <>
              <select
                className={inputClass}
                value={vcs.provider ?? "gitlab"}
                disabled={!defaults?.allowOverrides}
                onChange={(e) => setVcs({ ...vcs, provider: e.target.value as VcsProvider })}
              >
                <option value="gitlab">GitLab</option>
                <option value="github">GitHub</option>
              </select>
              <input
                className={inputClass}
                placeholder={t("vcs.instanceUrl")}
                value={vcs.instanceUrl ?? ""}
                disabled={!defaults?.allowOverrides}
                onChange={(e) => setVcs({ ...vcs, instanceUrl: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder={t("vcs.namespace")}
                value={vcs.namespace ?? ""}
                onChange={(e) => setVcs({ ...vcs, namespace: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder={t("vcs.repoName")}
                value={vcs.repoName ?? ""}
                onChange={(e) => setVcs({ ...vcs, repoName: e.target.value })}
              />
              <select
                className={inputClass}
                value={vcs.visibility ?? "private"}
                onChange={(e) => setVcs({ ...vcs, visibility: e.target.value as VcsVisibility })}
              >
                <option value="private">{t("vcs.private")}</option>
                {defaults?.allowPublicRepos && <option value="public">{t("vcs.public")}</option>}
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(vcs.linkExisting)}
                  onChange={(e) => setVcs({ ...vcs, linkExisting: e.target.checked })}
                />
                {t("vcs.linkExisting")}
              </label>
            </>
          )}
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            {busy && <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />}
            {t("common.save")}
          </button>
        </div>
      )}

      {canCreateRepo && project.softwareDevelopment && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void createRepo(false)}
            className="gradient-brand rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {t("vcs.createRepo")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void createRepo(true)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            {t("vcs.linkRepo")}
          </button>
        </div>
      )}
    </section>
  );
}
