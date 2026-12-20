"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import { LOCALES, LOCALE_NATIVE_NAMES, type Locale } from "@/lib/i18n/config";
import { tDynamic } from "@/lib/i18n/translate";
import type { AssigneeOption } from "@/lib/users";
import type {
  HermesApproach,
  ProjectDeclaration,
  VcsProvider,
  VcsVisibility,
} from "@/types";

interface ScenarioOption {
  id: string;
  label: string;
}

interface Defaults {
  defaultProvider: VcsProvider;
  allowPublicRepos: boolean;
  allowOverrides: boolean;
  gitlab: { instanceUrl: string; defaultGroup: string; defaultVisibility: VcsVisibility; allowOtherGroups: boolean };
  github: { apiBase: string; defaultOrg: string; defaultVisibility: VcsVisibility; allowOtherOrgs: boolean };
}

const inputClass =
  "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/20";

export function DeclarationForm({
  initial,
  canValidate,
}: {
  initial?: ProjectDeclaration;
  canValidate: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [scenarios, setScenarios] = useState<ScenarioOption[]>([]);
  const [users, setUsers] = useState<AssigneeOption[]>([]);
  const [defaults, setDefaults] = useState<Defaults | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [declarationId, setDeclarationId] = useState(initial?.id);
  const [status, setStatus] = useState(initial?.status ?? "brouillon");
  const [form, setForm] = useState({
    projectName: initial?.projectName ?? "",
    shortDescription: initial?.shortDescription ?? "",
    mandantUserId: initial?.mandantUserId ?? "",
    chefDeProjetId: initial?.chefDeProjetId ?? "",
    scenarioId: initial?.scenarioId ?? "",
    approach: (initial?.approach ?? "classic") as HermesApproach,
    startDate: initial?.startDate ?? new Date().toISOString().slice(0, 10),
    endDate: initial?.endDate ?? "",
    budget: initial?.budget ? String(initial.budget) : "",
    budgetHours: initial?.budgetHours ? String(initial.budgetHours) : "",
    documentLocale: (initial?.documentLocale ?? locale) as Locale,
    context: initial?.context ?? "",
    objectives: initial?.objectives ?? "",
    constraints: initial?.constraints ?? "",
    resourceNeeds: initial?.resourceNeeds ?? "",
    deadlines: initial?.deadlines ?? "",
    risks: initial?.risks ?? "",
    scope: initial?.scope ?? "",
    exclusions: initial?.exclusions ?? "",
    stakeholders: initial?.stakeholders ?? "",
    expectedBenefits: initial?.expectedBenefits ?? "",
    softwareDevelopment: Boolean(initial?.softwareDevelopment),
    provider: (initial?.vcs?.provider ?? "gitlab") as VcsProvider,
    instanceUrl: initial?.vcs?.instanceUrl ?? "",
    namespace: initial?.vcs?.namespace ?? "",
    repoName: initial?.vcs?.repoName ?? "",
    visibility: (initial?.vcs?.visibility ?? "private") as VcsVisibility,
    linkExisting: Boolean(initial?.vcs?.linkExisting),
  });

  useEffect(() => {
    fetch("/api/hermes/scenarios")
      .then((res) => res.json())
      .then((data: { scenarios?: ScenarioOption[] }) => {
        const list = data.scenarios ?? [];
        setScenarios(list);
        setForm((current) => ({ ...current, scenarioId: current.scenarioId || list[0]?.id || "" }));
      })
      .catch(() => setScenarios([]));
    fetch("/api/users")
      .then((res) => res.json())
      .then((data: { users?: AssigneeOption[] }) => setUsers(data.users ?? []))
      .catch(() => setUsers([]));
    fetch("/api/vcs/defaults")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { defaults?: Defaults } | null) => {
        if (!data?.defaults) return;
        setDefaults(data.defaults);
        setForm((current) => {
          if (current.instanceUrl) return current;
          const provider = data.defaults!.defaultProvider;
          return {
            ...current,
            provider,
            instanceUrl: provider === "github" ? data.defaults!.github.apiBase : data.defaults!.gitlab.instanceUrl,
            namespace: provider === "github" ? data.defaults!.github.defaultOrg : data.defaults!.gitlab.defaultGroup,
            visibility:
              provider === "github"
                ? data.defaults!.github.defaultVisibility
                : data.defaults!.gitlab.defaultVisibility,
          };
        });
      })
      .catch(() => setDefaults(null));
  }, []);

  const locked = status === "valide";
  const payload = useMemo(
    () => ({
      projectName: form.projectName,
      shortDescription: form.shortDescription,
      mandantUserId: form.mandantUserId,
      requester: users.find((user) => user.id === form.mandantUserId)?.name,
      chefDeProjetId: form.chefDeProjetId,
      scenarioId: form.scenarioId,
      approach: form.approach,
      startDate: form.startDate,
      endDate: form.endDate,
      budget: form.budget ? Number(form.budget) : undefined,
      budgetHours: form.budgetHours ? Number(form.budgetHours) : undefined,
      documentLocale: form.documentLocale,
      context: form.context,
      objectives: form.objectives,
      constraints: form.constraints,
      resourceNeeds: form.resourceNeeds,
      deadlines: form.deadlines,
      risks: form.risks,
      scope: form.scope,
      exclusions: form.exclusions,
      stakeholders: form.stakeholders,
      expectedBenefits: form.expectedBenefits,
      softwareDevelopment: form.softwareDevelopment,
      vcs: form.softwareDevelopment
        ? {
            provider: form.provider,
            instanceUrl: form.instanceUrl,
            namespace: form.namespace,
            repoName: form.repoName,
            visibility: form.visibility,
            linkExisting: form.linkExisting,
          }
        : undefined,
    }),
    [form, users],
  );

  async function save(): Promise<string | null> {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(declarationId ? `/api/declarations/${declarationId}` : "/api/declarations", {
        method: declarationId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { declaration?: ProjectDeclaration; error?: string };
      if (!response.ok || !data.declaration) {
        setError(data.error ?? t("common.unknownError"));
        return null;
      }
      setDeclarationId(data.declaration.id);
      setStatus(data.declaration.status);
      router.replace(`/projets/declaration/${data.declaration.id}`);
      return data.declaration.id;
    } catch {
      setError(t("common.networkError"));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const id = declarationId ?? (await save());
    if (!id) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/declarations/${id}/submit`, { method: "POST" });
      const data = (await response.json()) as { project?: { id: string }; error?: string };
      if (!response.ok) {
        setError(data.error ?? t("common.unknownError"));
        return;
      }
      if (data.project?.id) router.push(`/projets/${data.project.id}`);
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  async function validate() {
    if (!declarationId) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/declarations/${declarationId}/validate`, { method: "POST" });
      const data = (await response.json()) as { project?: { id: string }; error?: string; repoMessage?: string };
      if (!response.ok) {
        setError(data.error ?? t("common.unknownError"));
        return;
      }
      if (data.repoMessage) window.alert(data.repoMessage);
      if (data.project?.id) router.push(`/projets/${data.project.id}`);
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  function field(id: keyof typeof form, label: string, textarea = false) {
    return (
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">{label}</span>
        {textarea ? (
          <textarea
            id={id}
            rows={3}
            disabled={locked}
            className={inputClass}
            value={String(form[id] ?? "")}
            onChange={(e) => setForm({ ...form, [id]: e.target.value })}
          />
        ) : (
          <input
            id={id}
            disabled={locked}
            className={inputClass}
            value={String(form[id] ?? "")}
            onChange={(e) => setForm({ ...form, [id]: e.target.value })}
          />
        )}
      </label>
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="text-sm text-brand-muted">
        {t("declaration.status")}: {tDynamic(t, `declaration.statuses.${status}`)}
      </p>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">{t("declaration.identity")}</h2>
        {field("projectName", t("declaration.projectName"))}
        {field("shortDescription", t("declaration.description"), true)}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.mandant")}</span>
            <select
              className={inputClass}
              disabled={locked}
              value={form.mandantUserId}
              onChange={(e) => setForm({ ...form, mandantUserId: e.target.value })}
            >
              <option value="">{t("projectForm.selectMandant")}</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.chef")}</span>
            <select
              className={inputClass}
              disabled={locked}
              value={form.chefDeProjetId}
              onChange={(e) => setForm({ ...form, chefDeProjetId: e.target.value })}
            >
              <option value="">{t("projectForm.selectUser")}</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.scenario")}</span>
            <select
              className={inputClass}
              disabled={locked}
              value={form.scenarioId}
              onChange={(e) => setForm({ ...form, scenarioId: e.target.value })}
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.approach")}</span>
            <select
              className={inputClass}
              disabled={locked}
              value={form.approach}
              onChange={(e) => setForm({ ...form, approach: e.target.value as HermesApproach })}
            >
              <option value="classic">{tDynamic(t, "enums.approach.classic")}</option>
              <option value="agile">{tDynamic(t, "enums.approach.agile")}</option>
            </select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.startDate")}</span>
            <input type="date" className={inputClass} disabled={locked} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">{t("projectForm.endDate")}</span>
            <input type="date" className={inputClass} disabled={locked} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("budget", t("declaration.budgetHint"))}
          {field("budgetHours", t("projectForm.hours"))}
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">{t("projects.language")}</span>
          <select
            className={inputClass}
            disabled={locked}
            value={form.documentLocale}
            onChange={(e) => setForm({ ...form, documentLocale: e.target.value as Locale })}
          >
            {LOCALES.map((code) => (
              <option key={code} value={code}>
                {LOCALE_NATIVE_NAMES[code]}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">{t("declaration.hermesTitle")}</h2>
        <p className="text-sm text-brand-muted">{t("declaration.hermesHelp")}</p>
        {field("context", t("declaration.context"), true)}
        {field("objectives", t("declaration.objectives"), true)}
        {field("constraints", t("declaration.constraints"), true)}
        {field("resourceNeeds", t("declaration.resourceNeeds"), true)}
        {field("deadlines", t("declaration.deadlines"), true)}
        {field("risks", t("declaration.risks"), true)}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">{t("declaration.projectorTitle")}</h2>
        {field("scope", t("declaration.scope"), true)}
        {field("exclusions", t("declaration.exclusions"), true)}
        {field("stakeholders", t("declaration.stakeholders"), true)}
        {field("expectedBenefits", t("declaration.expectedBenefits"), true)}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            disabled={locked}
            checked={form.softwareDevelopment}
            onChange={(e) => setForm({ ...form, softwareDevelopment: e.target.checked })}
          />
          {t("vcs.softwareProject")}
        </label>
        {form.softwareDevelopment && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">{t("vcs.provider")}</span>
              <select
                className={inputClass}
                disabled={locked || defaults?.allowOverrides === false}
                value={form.provider}
                onChange={(e) => {
                  const provider = e.target.value as VcsProvider;
                  setForm({
                    ...form,
                    provider,
                    instanceUrl: provider === "github" ? defaults?.github.apiBase ?? form.instanceUrl : defaults?.gitlab.instanceUrl ?? form.instanceUrl,
                    namespace: provider === "github" ? defaults?.github.defaultOrg ?? "" : defaults?.gitlab.defaultGroup ?? "",
                  });
                }}
              >
                <option value="gitlab">GitLab</option>
                <option value="github">GitHub</option>
              </select>
            </label>
            {field("instanceUrl", t("vcs.instanceUrl"))}
            {field("namespace", t("vcs.namespace"))}
            {field("repoName", t("vcs.repoName"))}
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">{t("vcs.visibility")}</span>
              <select
                className={inputClass}
                disabled={locked}
                value={form.visibility}
                onChange={(e) => setForm({ ...form, visibility: e.target.value as VcsVisibility })}
              >
                <option value="private">{t("vcs.private")}</option>
                {defaults?.allowPublicRepos && <option value="public">{t("vcs.public")}</option>}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                disabled={locked}
                checked={form.linkExisting}
                onChange={(e) => setForm({ ...form, linkExisting: e.target.checked })}
              />
              {t("vcs.linkExisting")}
            </label>
          </div>
        )}
      </section>

      {initial?.documentId && (
        <p className="text-sm">
          <a className="text-brand-indigo hover:underline" href={`/api/generated-documents/${initial.documentId}/docx`}>
            {t("declaration.downloadDocx")}
          </a>
          {" · "}
          <a className="text-brand-indigo hover:underline" href={`/api/generated-documents/${initial.documentId}/pdf`}>
            {t("declaration.downloadPdf")}
          </a>
        </p>
      )}

      {!locked && (
        <div className="flex flex-wrap justify-end gap-3">
          <button type="submit" disabled={busy} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
            {t("declaration.saveDraft")}
          </button>
          <button type="button" disabled={busy} onClick={() => void submit()} className="gradient-brand rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {t("declaration.submit")}
          </button>
          {canValidate && declarationId && (
            <button type="button" disabled={busy} onClick={() => void validate()} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {t("declaration.validate")}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
