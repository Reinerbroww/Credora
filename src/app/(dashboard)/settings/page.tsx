"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  BuildingIcon,
  CheckIcon,
  LogoutIcon,
  ShieldIcon,
  UserIcon,
} from "@/components/icons";
import { Avatar, Card, PageHeader, SectionCard } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";

interface WorkspaceMember {
  id: string;
  full_name: string;
  email: string;
  role: "Risk Analyst" | "Credit Officer";
  created_at: string;
}
interface WorkspaceInfo {
  id: string;
  name: string;
  join_code: string;
  members: WorkspaceMember[];
}

export default function SettingsPage() {
  const router = useRouter();
  const { session, updateSession, logout } = useCredora();
  const { t, role } = useI18n();
  const [fullName, setFullName] = useState(session?.full_name ?? "");
  const [email, setEmail] = useState(session?.email ?? "");
  const [profileSaved, setProfileSaved] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/workspace", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (active && payload?.workspace) setWorkspace(payload.workspace as WorkspaceInfo);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    await updateSession({ full_name: fullName.trim(), email: email.trim() });
    setProfileSaved(true);
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const copyCode = async () => {
    if (!workspace?.join_code) return;
    try {
      await navigator.clipboard.writeText(workspace.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fade-in space-y-5">
      <PageHeader
        eyebrow={t("settings.eyebrow")}
        title={t("settings.title")}
        description={t("settings.description")}
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.9fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar
                name={session?.full_name ?? t("common.credoraUser")}
                className="h-12 w-12 text-[15px]"
              />
              <div>
                <p className="text-[15px] font-semibold text-white">
                  {session?.full_name ?? t("common.credoraUser")}
                </p>
                <p className="text-[12.5px] text-muted">
                  {role(session?.role ?? "Risk Analyst")} · {session?.organization_name ?? t("settings.workspaceFallback")}
                </p>
              </div>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-sage/20 bg-sage/[0.08] px-2.5 py-1 text-[11.5px] font-medium text-sage">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                {t("settings.active")}
              </span>
            </div>
          </Card>

          <SectionCard
            title={t("settings.profileInfo")}
            subtitle={t("settings.profileInfoSub")}
            action={<UserIcon className="h-4 w-4 text-muted" />}
          >
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="full_name" className="label">
                    {t("settings.fullName")}
                  </label>
                  <input
                    id="full_name"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      setProfileSaved(false);
                    }}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="profile_email" className="label">
                    {t("settings.email")}
                  </label>
                  <input
                    id="profile_email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setProfileSaved(false);
                    }}
                    className="field"
                  />
                </div>
              </div>

              {profileSaved && (
                <div className="flex items-center gap-2 rounded-lg border border-risk-low/25 bg-risk-low/10 px-3 py-2 text-[12.5px] text-[#8fd3ab]">
                  <CheckIcon className="h-4 w-4" />
                  {t("settings.profileUpdated")}
                </div>
              )}

              <button type="submit" className="btn-primary">
                <CheckIcon className="h-4 w-4" />
                {t("settings.saveChanges")}
              </button>
            </form>
          </SectionCard>

          <SectionCard
            title={t("settings.teamTitle")}
            subtitle={t("settings.teamSub")}
            action={<BuildingIcon className="h-4 w-4 text-muted" />}
          >
            {workspace?.members?.length ? (
              <ul className="divide-y divide-line-soft">
                {workspace.members.map((member) => (
                  <li key={member.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={member.full_name} className="h-8 w-8 text-[11.5px]" />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-white">
                          {member.full_name}
                          {member.id === session?.id ? <span className="ml-2 text-[11.5px] text-sage">({t("settings.you")})</span> : null}
                        </p>
                        <p className="truncate text-[12px] text-muted">{member.email}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-white/[0.02] px-2.5 py-1 text-[11.5px] font-medium text-muted">
                      {role(member.role)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted">{t("settings.teamEmpty")}</p>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-sage/20 bg-sage/[0.08] text-sage">
                <BuildingIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[13.5px] font-medium text-white">{t("settings.workspaceConnection")}</p>
                <p className="text-[12px] text-muted">{t("settings.workspaceConnectionSub")}</p>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-line bg-black/20 p-3">
              <p className="text-[11.5px] uppercase tracking-[0.14em] text-muted/75">{t("settings.joinCode")}</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 rounded-md border border-line bg-white/[0.02] px-3 py-2 font-mono text-[13px] tracking-[0.16em] text-white">
                  {workspace?.join_code ?? "••••••••••"}
                </code>
                <button type="button" onClick={copyCode} className="btn-secondary px-3 py-2">
                  {copied ? t("settings.copied") : t("settings.copy")}
                </button>
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {t("settings.joinCodeHint")}
              </p>
            </div>
          </Card>

          <SectionCard
            title={t("settings.security")}
            subtitle={t("settings.securitySub")}
            action={<ShieldIcon className="h-4 w-4 text-muted" />}
          >
            <div className="space-y-3 text-[12.5px] leading-relaxed text-muted">
              <p>{t("settings.securityDesc")}</p>
            </div>
          </SectionCard>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-risk-high/20 bg-risk-high/[0.08] text-risk-high">
                <LogoutIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[13.5px] font-medium text-white">{t("settings.signOut")}</p>
                <p className="text-[12px] text-muted">{t("settings.signOutSub")}</p>
              </div>
            </div>
            <button type="button" onClick={handleLogout} className="btn-secondary mt-3 w-full">
              <LogoutIcon className="h-4 w-4" />
              {t("settings.logout")}
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
