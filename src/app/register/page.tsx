"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRightIcon,
  BuildingIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from "@/components/icons";
import { AuthShell } from "@/components/auth-shell";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Mode = "create" | "join";

type FieldId =
  | "fullName"
  | "organizationName"
  | "joinCode"
  | "email"
  | "password"
  | "confirmPassword";

// Error text shown right under the field it belongs to.
function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 text-[12.5px] text-[#f3938f]">
      {children}
    </p>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { login, session, ready } = useCredora();
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("create");
  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("Risk Analyst");
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<FieldId | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && session) {
      router.replace("/dashboard");
    }
  }, [ready, session, router]);

  const fail = (message: string, field: FieldId | null = null) => {
    setError(message);
    setErrorField(field);
    setSubmitting(false);
    if (field) {
      setTimeout(() => document.getElementById(field)?.focus(), 0);
    }
  };

  // Props that link a field to its error message.
  const errorProps = (field: FieldId) =>
    errorField === field
      ? { "aria-invalid": true, "aria-describedby": `${field}-error` }
      : {};

  const fieldError = (field: FieldId) =>
    errorField === field && error ? (
      <FieldError id={`${field}-error`}>{error}</FieldError>
    ) : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setErrorField(null);

    const name = fullName.trim();
    const organization = organizationName.trim();
    const code = joinCode.trim().toUpperCase();
    const address = email.trim().toLowerCase();

    if (name.length < 2) {
      fail(t("register.errName"), "fullName");
      return;
    }
    if (mode === "create" && organization.length < 2) {
      fail(t("register.errOrg"), "organizationName");
      return;
    }
    if (mode === "join" && code.length < 6) {
      fail(t("register.errJoinCode"), "joinCode");
      return;
    }
    if (!EMAIL_PATTERN.test(address)) {
      fail(t("register.errEmail"), "email");
      return;
    }
    if (password.length < 8) {
      fail(t("register.errPassword"), "password");
      return;
    }
    if (password !== confirmPassword) {
      fail(t("register.errConfirm"), "confirmPassword");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name,
          organization_name: organization || undefined,
          join_code: code || undefined,
          mode,
          email: address,
          password,
          role,
        }),
      });

      if (response.status === 409) {
        fail(t("register.errExists"), "email");
        return;
      }
      if (response.status === 404) {
        fail(t("register.errCodeNotFound"), "joinCode");
        return;
      }
      if (!response.ok) {
        fail(t("register.errGeneric"));
        return;
      }

      const result = await login(address, password);
      if (!result.ok) {
        fail(t("register.errSignIn"));
        return;
      }

      router.replace("/dashboard");
    } catch {
      fail(t("register.errGeneric"));
    }
  };

  return (
    <AuthShell
      eyebrow={t("register.eyebrow")}
      title={t("register.title")}
      subtitle={t("register.subtitle")}
      footer={
        <p className="text-[13.5px] text-muted">
          {t("register.haveAccount")}{" "}
          <Link
            href="/login"
            className="font-medium text-sage transition-colors hover:text-sage-bright"
          >
            {t("register.signIn")}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <p className="label" id="workspace-mode-label">
            {t("register.workspaceMode")}
          </p>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-labelledby="workspace-mode-label"
          >
            <button
              type="button"
              onClick={() => setMode("create")}
              aria-pressed={mode === "create"}
              className={`min-h-11 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors ${mode === "create" ? "border-sage/30 bg-sage/10 text-sage" : "border-line text-muted hover:text-white"}`}
            >
              {t("register.createWorkspace")}
            </button>
            <button
              type="button"
              onClick={() => setMode("join")}
              aria-pressed={mode === "join"}
              className={`min-h-11 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors ${mode === "join" ? "border-sage/30 bg-sage/10 text-sage" : "border-line text-muted hover:text-white"}`}
            >
              {t("register.joinWorkspace")}
            </button>
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
            {mode === "join" ? t("register.joinHint") : t("register.createHint")}
          </p>
        </div>

        <div>
          <label htmlFor="fullName" className="label">
            {t("register.fullName")}
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              {...errorProps("fullName")}
              className="field pl-9"
              placeholder={t("register.fullNamePlaceholder")}
            />
          </div>
          {fieldError("fullName")}
        </div>

        {mode === "create" ? (
          <div>
            <label htmlFor="organizationName" className="label">
              {t("register.organization")}
            </label>
            <div className="relative">
              <BuildingIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="organizationName"
                type="text"
                autoComplete="organization"
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                {...errorProps("organizationName")}
                className="field pl-9"
                placeholder={t("register.organizationPlaceholder")}
              />
            </div>
            {fieldError("organizationName")}
          </div>
        ) : (
          <div>
            <label htmlFor="joinCode" className="label">
              {t("register.joinCode")}
            </label>
            <input
              id="joinCode"
              type="text"
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              {...errorProps("joinCode")}
              className="field font-mono tracking-[0.12em]"
              placeholder={t("register.joinCodePlaceholder")}
            />
            {fieldError("joinCode")}
          </div>
        )}

        <div>
          <label htmlFor="role" className="label">
            {t("register.role")}
          </label>
          <select
            id="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="field"
          >
            <option value="Risk Analyst">{t("role.Risk Analyst")}</option>
            <option value="Credit Officer">{t("role.Credit Officer")}</option>
          </select>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            {role === "Credit Officer"
              ? t("register.roleHelpCO")
              : t("register.roleHelpRA")}
          </p>
        </div>

        <div>
          <label htmlFor="email" className="label">
            {t("login.workEmail")}
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              {...errorProps("email")}
              className="field pl-9"
              placeholder={t("login.emailPlaceholder")}
            />
          </div>
          {fieldError("email")}
        </div>

        <div>
          <label htmlFor="password" className="label">
            {t("login.password")}
          </label>
          <div className="relative">
            <LockIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              {...(errorField === "password"
                ? { "aria-invalid": true, "aria-describedby": "password-error" }
                : { "aria-describedby": "password-help" })}
              className="field pl-9"
              placeholder={t("register.passwordPlaceholder")}
            />
          </div>
          {fieldError("password") ?? (
            <p
              id="password-help"
              className={`mt-1.5 text-[12.5px] ${password.length >= 8 ? "text-[#8fd3ab]" : "text-muted"}`}
            >
              {password.length >= 8 ? "✓ " : ""}
              {t("register.passwordHelp")}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="label">
            {t("register.confirmPassword")}
          </label>
          <div className="relative">
            <LockIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              {...errorProps("confirmPassword")}
              className="field pl-9"
              placeholder={t("register.confirmPasswordPlaceholder")}
            />
          </div>
          {fieldError("confirmPassword") ??
            (confirmPassword && (
              <p
                aria-live="polite"
                className={`mt-1.5 text-[12.5px] ${confirmPassword === password ? "text-[#8fd3ab]" : "text-muted"}`}
              >
                {confirmPassword === password
                  ? `✓ ${t("register.passwordsMatch")}`
                  : t("register.passwordsNoMatch")}
              </p>
            ))}
        </div>

        {error && !errorField && (
          <div
            role="alert"
            className="rounded-lg border border-risk-high/25 bg-risk-high/10 px-3 py-2.5 text-[13px] text-[#f3938f]"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn-primary w-full"
        >
          {submitting && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {submitting ? t("register.submitting") : t("register.submit")}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-4 text-[12px] leading-relaxed text-muted/80">
        {mode === "join" ? t("register.joinNote") : t("register.note")}
      </p>
    </AuthShell>
  );
}
