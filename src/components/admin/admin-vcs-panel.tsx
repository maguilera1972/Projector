"use client";

import { useState } from "react";
import { GitBranch, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import type { VcsAdminSettings, VcsProvider, VcsTokenStatus, VcsVisibility } from "@/types";

interface AdminVcsSettings extends VcsAdminSettings {
  githubWebBase?: string;
  tokens: { gitlab: VcsTokenStatus; github: VcsTokenStatus };
}

const inputClass =
  "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-indigo focus:outline-none focus:ring-1 focus:ring-brand-indigo";

export function AdminVcsPanel({ initial }: { initial: AdminVcsSettings }) {
  const { t } = useI18n();
  const [settings, setSettings] = useState(initial);
  const [gitlabToken, setGitlabToken] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  function tokenLabel(status: VcsTokenStatus) {
    if (!status.configured) return t("vcs.tokenMissing");
    return status.hint ? t("vcs.tokenConfiguredHint", { hint: status.hint }) : t("vcs.tokenConfigured");
  }

  function sourceLabel(status: VcsTokenStatus) {
    if (status.source === "admin") return t("vcs.tokenSourceAdmin");
    if (status.source === "env") return t("vcs.tokenSourceEnv");
    return t("vcs.tokenSourceNone");
  }

  async function save() {
    setBusy(true);
    setFeedback(null);
    try {
      const { tokens: _tokens, githubWebBase: _web, ...payload } = settings;
      const response = await fetch("/api/admin/vcs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          gitlabToken: gitlabToken.trim() || undefined,
          githubToken: githubToken.trim() || undefined,
        }),
      });
      const data = (await response.json()) as { settings?: AdminVcsSettings; error?: string };
      if (!response.ok) {
        setFeedback({ ok: false, text: data.error ?? t("common.unknownError") });
        return;
      }
      if (data.settings) setSettings(data.settings);
      setGitlabToken("");
      setGithubToken("");
      setFeedback({ ok: true, text: t("vcs.saved") });
    } catch {
      setFeedback({ ok: false, text: t("common.networkError") });
    } finally {
      setBusy(false);
    }
  }

  async function clearToken(provider: VcsProvider) {
    if (!window.confirm(t("vcs.clearTokenConfirm"))) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/vcs/token", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = (await response.json()) as { settings?: AdminVcsSettings; error?: string };
      if (!response.ok) {
        setFeedback({ ok: false, text: data.error ?? t("common.unknownError") });
        return;
      }
      if (data.settings) setSettings(data.settings);
      if (provider === "gitlab") setGitlabToken("");
      else setGithubToken("");
      setFeedback({ ok: true, text: t("vcs.tokenCleared") });
    } catch {
      setFeedback({ ok: false, text: t("common.networkError") });
    } finally {
      setBusy(false);
    }
  }

  async function test(provider: VcsProvider) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/vcs/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = (await response.json()) as { username?: string; name?: string | null; error?: string };
      if (!response.ok) {
        setFeedback({ ok: false, text: data.error ?? t("common.unknownError") });
        return;
      }
      setFeedback({
        ok: true,
        text: t("vcs.testOk", { identity: data.name ? `${data.name} (${data.username})` : data.username ?? "?" }),
      });
    } catch {
      setFeedback({ ok: false, text: t("common.networkError") });
    } finally {
      setBusy(false);
    }
  }

  function tokenFields(
    provider: VcsProvider,
    status: VcsTokenStatus,
    value: string,
    onChange: (next: string) => void,
  ) {
    return (
      <div className="mt-3 space-y-2">
        <p className="text-xs text-brand-muted">{tokenLabel(status)}</p>
        <p className="text-xs text-brand-muted">{sourceLabel(status)}</p>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">
            {provider === "gitlab" ? t("vcs.tokenGitlab") : t("vcs.tokenGithub")}
          </span>
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("vcs.tokenPlaceholder")}
          />
        </label>
        <p className="text-xs text-brand-muted">{t("vcs.tokenKeepHint")}</p>
        <p className="text-xs text-brand-muted">
          {provider === "gitlab" ? t("vcs.tokenEnvGitlab") : t("vcs.tokenEnvGithub")}
        </p>
        {status.source === "admin" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void clearToken(provider)}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {t("vcs.clearToken")}
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <GitBranch className="mt-0.5 h-5 w-5 text-brand-indigo" />
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t("vcs.adminTitle")}</h2>
          <p className="mt-1 text-sm text-brand-muted">{t("vcs.adminDescription")}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">{t("vcs.defaultProvider")}</span>
          <select
            className={inputClass}
            value={settings.defaultProvider}
            onChange={(e) => setSettings({ ...settings, defaultProvider: e.target.value as VcsProvider })}
          >
            <option value="gitlab">GitLab</option>
            <option value="github">GitHub</option>
          </select>
        </label>
        <div className="space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.allowPublicRepos}
              onChange={(e) => setSettings({ ...settings, allowPublicRepos: e.target.checked })}
            />
            {t("vcs.allowPublic")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.allowOverrides}
              onChange={(e) => setSettings({ ...settings, allowOverrides: e.target.checked })}
            />
            {t("vcs.allowOverrides")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.allowPmCreateRepo}
              onChange={(e) => setSettings({ ...settings, allowPmCreateRepo: e.target.checked })}
            />
            {t("vcs.allowPmCreateRepo")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.autoCreateOnValidation}
              onChange={(e) => setSettings({ ...settings, autoCreateOnValidation: e.target.checked })}
            />
            {t("vcs.autoCreate")}
          </label>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-100 p-4">
          <h3 className="font-semibold text-slate-900">GitLab</h3>
          {tokenFields("gitlab", settings.tokens.gitlab, gitlabToken, setGitlabToken)}
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.gitlabInstance")}</span>
            <input
              className={inputClass}
              value={settings.gitlab.instanceUrl}
              onChange={(e) =>
                setSettings({ ...settings, gitlab: { ...settings.gitlab, instanceUrl: e.target.value } })
              }
            />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.gitlabGroup")}</span>
            <input
              className={inputClass}
              value={settings.gitlab.defaultGroup}
              onChange={(e) =>
                setSettings({ ...settings, gitlab: { ...settings.gitlab, defaultGroup: e.target.value } })
              }
            />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.visibility")}</span>
            <select
              className={inputClass}
              value={settings.gitlab.defaultVisibility}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  gitlab: { ...settings.gitlab, defaultVisibility: e.target.value as VcsVisibility },
                })
              }
            >
              <option value="private">{t("vcs.private")}</option>
              <option value="public">{t("vcs.public")}</option>
            </select>
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.gitlab.allowOtherGroups}
              onChange={(e) =>
                setSettings({ ...settings, gitlab: { ...settings.gitlab, allowOtherGroups: e.target.checked } })
              }
            />
            {t("vcs.allowOtherGroups")}
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void test("gitlab")}
            className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            {t("vcs.testConnection")}
          </button>
        </div>

        <div className="rounded-lg border border-slate-100 p-4">
          <h3 className="font-semibold text-slate-900">GitHub</h3>
          {tokenFields("github", settings.tokens.github, githubToken, setGithubToken)}
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.githubApi")}</span>
            <input
              className={inputClass}
              value={settings.github.apiBase}
              onChange={(e) =>
                setSettings({ ...settings, github: { ...settings.github, apiBase: e.target.value } })
              }
            />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.githubOrg")}</span>
            <input
              className={inputClass}
              value={settings.github.defaultOrg}
              onChange={(e) =>
                setSettings({ ...settings, github: { ...settings.github, defaultOrg: e.target.value } })
              }
            />
          </label>
          <label className="mt-3 block text-sm">
            <span className="mb-1.5 block font-medium">{t("vcs.visibility")}</span>
            <select
              className={inputClass}
              value={settings.github.defaultVisibility}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  github: { ...settings.github, defaultVisibility: e.target.value as VcsVisibility },
                })
              }
            >
              <option value="private">{t("vcs.private")}</option>
              <option value="public">{t("vcs.public")}</option>
            </select>
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.github.allowOtherOrgs}
              onChange={(e) =>
                setSettings({ ...settings, github: { ...settings.github, allowOtherOrgs: e.target.checked } })
              }
            />
            {t("vcs.allowOtherOrgs")}
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void test("github")}
            className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            {t("vcs.testConnection")}
          </button>
        </div>
      </div>

      {feedback && (
        <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${feedback.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {feedback.text}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="gradient-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("common.save")}
        </button>
      </div>
    </section>
  );
}
