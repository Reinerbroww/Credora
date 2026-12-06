"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertIcon,
  CheckIcon,
  UserIcon,
  WalletIcon,
  BuildingIcon,
} from "@/components/icons";
import { Card, FieldLabel, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCurrency } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";
import type {
  DefaultFlag,
  HomeOwnership,
  LoanGrade,
  LoanIntent,
} from "@/lib/types";

interface FormState {
  applicant_name: string;
  applicant_email: string;
  age: string;
  person_income: string;
  loan_amnt: string;
  loan_int_rate: string;
  employment_length: string;
  home_ownership: HomeOwnership;
  loan_intent: LoanIntent;
  loan_grade: LoanGrade;
  cb_person_cred_hist_length: string;
  cb_person_default_on_file: DefaultFlag;
}

const INITIAL_FORM: FormState = {
  applicant_name: "",
  applicant_email: "",
  age: "",
  person_income: "",
  loan_amnt: "",
  loan_int_rate: "",
  employment_length: "",
  home_ownership: "RENT",
  loan_intent: "PERSONAL",
  loan_grade: "B",
  cb_person_cred_hist_length: "",
  cb_person_default_on_file: "N",
};

const HOME_OPTIONS: HomeOwnership[] = ["RENT", "OWN", "MORTGAGE", "OTHER"];

const INTENT_OPTIONS: LoanIntent[] = [
  "PERSONAL",
  "EDUCATION",
  "MEDICAL",
  "VENTURE",
  "HOMEIMPROVEMENT",
  "DEBTCONSOLIDATION",
];

const GRADE_OPTIONS: Array<{ value: LoanGrade; labelKey: string }> = [
  { value: "A", labelKey: "newapp.gradeA" },
  { value: "B", labelKey: "newapp.gradeB" },
  { value: "C", labelKey: "newapp.gradeC" },
  { value: "D", labelKey: "newapp.gradeD" },
  { value: "E", labelKey: "newapp.gradeE" },
  { value: "F", labelKey: "newapp.gradeF" },
  { value: "G", labelKey: "newapp.gradeG" },
];

const DEFAULT_OPTIONS: Array<{ value: DefaultFlag; labelKey: string }> = [
  { value: "N", labelKey: "newapp.defaultNo" },
  { value: "Y", labelKey: "newapp.defaultYes" },
];

function toNumber(value: string): number {
  return Number(value.replace(/[^\d.]/g, ""));
}

function toCurrency(value: string): number {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function formatThousands(value: string): string {
  if (!value) return "";
  const numeric = value.replace(/[^\d]/g, "");
  if (!numeric) return "";
  return new Intl.NumberFormat("id-ID").format(Number(numeric));
}

const digitsOnly = (value: string) => value.replace(/[^\d]/g, "");
const decimalOnly = (value: string) =>
  value.replace(",", ".").replace(/[^\d.]/g, "");

type FieldKey = keyof FormState;
type FieldErrors = Partial<Record<FieldKey, string>>;

// Required fields per section, in on-screen order (also the error-summary order).
const SECTIONS: Array<{ key: string; fields: FieldKey[] }> = [
  { key: "customer", fields: ["applicant_name", "applicant_email", "age"] },
  {
    key: "financial",
    fields: [
      "person_income",
      "loan_amnt",
      "loan_int_rate",
      "cb_person_cred_hist_length",
    ],
  },
  { key: "employment", fields: ["employment_length"] },
];

const REQUIRED_FIELDS = SECTIONS.flatMap((section) => section.fields);

const LABEL_KEYS: Partial<Record<FieldKey, string>> = {
  applicant_name: "newapp.fullName",
  applicant_email: "newapp.email",
  age: "newapp.age",
  person_income: "newapp.annualIncome",
  loan_amnt: "newapp.loanAmount",
  loan_int_rate: "newapp.interestRate",
  cb_person_cred_hist_length: "newapp.creditHistory",
  employment_length: "newapp.employmentLength",
};

const isFilled = (form: FormState, field: FieldKey) =>
  String(form[field]).trim() !== "";

export default function AddApplicationPage() {
  const router = useRouter();
  const { addApplication } = useCredora();
  const { t, home, intent } = useI18n();
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showSummary, setShowSummary] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [summaryRequest, setSummaryRequest] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  // After a failed save, bring the error summary into view and focus it.
  useEffect(() => {
    if (summaryRequest === 0) return;
    summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    summaryRef.current?.focus({ preventScroll: true });
  }, [summaryRequest]);

  const income = toCurrency(form.person_income);
  const loan = toCurrency(form.loan_amnt);
  const ratio = income > 0 && loan > 0 ? loan / income : 0;
  const missing = REQUIRED_FIELDS.filter((field) => !isFilled(form, field)).length;
  const completion = Math.round(
    ((REQUIRED_FIELDS.length - missing) / REQUIRED_FIELDS.length) * 100,
  );

  const computeErrors = (values: FormState): FieldErrors => {
    const next: FieldErrors = {};
    const age = toNumber(values.age);
    const incomeValue = toCurrency(values.person_income);
    const loanValue = toCurrency(values.loan_amnt);
    const rate = toNumber(values.loan_int_rate);
    const employment = toNumber(values.employment_length);
    const creditHistory = toNumber(values.cb_person_cred_hist_length);

    if (values.applicant_name.trim().length < 3) {
      next.applicant_name = t("newapp.errName");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.applicant_email.trim())) {
      next.applicant_email = t("newapp.errEmail");
    }
    if (!values.age.trim() || !Number.isFinite(age) || age < 18 || age > 80) {
      next.age = t("newapp.errAge");
    }
    if (!Number.isFinite(incomeValue) || incomeValue <= 0) {
      next.person_income = t("newapp.errIncome");
    }
    if (!Number.isFinite(loanValue) || loanValue <= 0) {
      next.loan_amnt = t("newapp.errLoan");
    }
    if (!Number.isFinite(rate) || rate <= 0 || rate > 60) {
      next.loan_int_rate = t("newapp.errRate");
    }
    if (
      !values.employment_length.trim() ||
      !Number.isFinite(employment) ||
      employment < 0 ||
      employment > 60
    ) {
      next.employment_length = t("newapp.errEmployment");
    }
    if (
      !values.cb_person_cred_hist_length.trim() ||
      !Number.isFinite(creditHistory) ||
      creditHistory < 0 ||
      creditHistory > 80
    ) {
      next.cb_person_cred_hist_length = t("newapp.errCreditHistory");
    }
    return next;
  };

  const updateField = (field: FieldKey, value: string) => {
    setForm((current) => ({ ...current, [field]: value }) as FormState);
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Check a field when the user leaves it, but don't flag fields they skipped.
  const checkField = (field: FieldKey) => {
    if (!isFilled(form, field)) return;
    const fieldError = computeErrors(form)[field];
    setErrors((current) => ({ ...current, [field]: fieldError }));
  };

  const focusField = (field: FieldKey) => {
    const element = document.getElementById(field);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
    element?.focus({ preventScroll: true });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const next = computeErrors(form);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setShowSummary(true);
      setSummaryRequest((count) => count + 1);
      return;
    }
    setShowSummary(false);

    setSubmitting(true);
    setSubmitError("");
    try {
      const id = await addApplication({
        applicant_name: form.applicant_name.trim(),
        applicant_email: form.applicant_email.trim(),
        age: Math.round(toNumber(form.age)),
        person_income: toCurrency(form.person_income),
        employment_length: toNumber(form.employment_length),
        loan_amnt: toCurrency(form.loan_amnt),
        loan_int_rate: toNumber(form.loan_int_rate),
        home_ownership: form.home_ownership,
        loan_intent: form.loan_intent,
        loan_grade: form.loan_grade,
        cb_person_cred_hist_length: Math.round(
          toNumber(form.cb_person_cred_hist_length),
        ),
        cb_person_default_on_file: form.cb_person_default_on_file,
      });
      router.push(`/applications/${id}`);
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : t("newapp.errSave"),
      );
      setSubmitting(false);
    }
  };

  const errorList = REQUIRED_FIELDS.filter((field) => errors[field]);
  const plainLabel = (field: FieldKey) =>
    t(LABEL_KEYS[field] ?? field).replace(/\s*\*$/, "");

  // Shared props for a text input: value, change, blur and error wiring.
  const inputProps = (
    field: FieldKey,
    transform: (value: string) => string = (value) => value,
  ) => ({
    id: field,
    name: field,
    value: form[field],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      updateField(field, transform(event.target.value)),
    onBlur: () => checkField(field),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": `${field}-help${errors[field] ? ` ${field}-error` : ""}`,
    className: "field",
  });

  const sectionStatus = (key: string) => {
    const fields = SECTIONS.find((section) => section.key === key)?.fields ?? [];
    const done = fields.filter((field) => isFilled(form, field)).length;
    return { done, total: fields.length };
  };

  const ratioLevel =
    ratio <= 0 ? null : ratio < 0.3 ? "low" : ratio <= 0.5 ? "mid" : "high";

  return (
    <div className="fade-in space-y-5">
      <PageHeader
        eyebrow={t("newapp.eyebrow")}
        title={t("newapp.title")}
        description={t("newapp.description")}
        actions={
          <Link href="/applications" className="btn-secondary">
            {t("common.cancel")}
          </Link>
        }
      />

      {showSummary && errorList.length > 0 && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="fade-in rounded-xl border border-risk-high/35 bg-risk-high/10 p-4 focus:outline-none"
        >
          <div className="flex items-start gap-2.5">
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-risk-high" />
            <div className="min-w-0">
              <p className="text-[14.5px] font-semibold text-white">
                {t("newapp.errorSummaryTitle", { count: errorList.length })}
              </p>
              <p className="mt-0.5 text-[13px] text-[#f3c3c0]">
                {t("newapp.errorSummaryDesc")}
              </p>
              <ul className="mt-2.5 space-y-1">
                {errorList.map((field) => (
                  <li key={field}>
                    <button
                      type="button"
                      onClick={() => focusField(field)}
                      className="text-left text-[13.5px] text-[#f8b4b1] underline decoration-[#f8b4b1]/40 underline-offset-2 hover:text-white"
                    >
                      <span className="font-medium">{plainLabel(field)}:</span>{" "}
                      {errors[field]}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-4 lg:grid-cols-[1.55fr_0.85fr]"
      >
        <div className="space-y-4">
          <FormSection
            step={1}
            icon={<UserIcon className="h-4 w-4" />}
            title={t("newapp.customerInfo")}
            description={t("newapp.customerInfoDesc")}
            status={sectionStatus("customer")}
          >
            <Field
              field="applicant_name"
              label={t("newapp.fullName")}
              error={errors.applicant_name}
              className="sm:col-span-2"
            >
              <input
                {...inputProps("applicant_name")}
                autoComplete="off"
                placeholder={t("newapp.fullNamePlaceholder")}
              />
            </Field>

            <Field
              field="applicant_email"
              label={t("newapp.email")}
              error={errors.applicant_email}
              className="sm:col-span-2"
            >
              <input
                {...inputProps("applicant_email")}
                type="email"
                autoComplete="off"
                placeholder={t("newapp.emailPlaceholder")}
              />
            </Field>

            <Field
              field="age"
              label={t("newapp.age")}
              help={t("newapp.helpAge")}
              error={errors.age}
            >
              <WithAffix suffix={t("newapp.unitYears")}>
                <input
                  {...inputProps("age", digitsOnly)}
                  inputMode="numeric"
                  maxLength={2}
                  placeholder={t("newapp.agePlaceholder")}
                />
              </WithAffix>
            </Field>

            <Field
              field="home_ownership"
              label={t("newapp.homeOwnership")}
              hint={t("hint.homeOwnership")}
            >
              <select
                id="home_ownership"
                value={form.home_ownership}
                onChange={(event) =>
                  updateField("home_ownership", event.target.value)
                }
                className="field"
              >
                {HOME_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {home(option)}
                  </option>
                ))}
              </select>
            </Field>
          </FormSection>

          <FormSection
            step={2}
            icon={<WalletIcon className="h-4 w-4" />}
            title={t("newapp.financialInfo")}
            description={t("newapp.financialInfoDesc")}
            status={sectionStatus("financial")}
          >
            <Field
              field="person_income"
              label={t("newapp.annualIncome")}
              hint={t("hint.annualIncome")}
              help={t("newapp.helpIncome")}
              error={errors.person_income}
            >
              <WithAffix prefix="Rp">
                <input
                  {...inputProps("person_income", formatThousands)}
                  inputMode="numeric"
                  placeholder={t("newapp.incomePlaceholder")}
                />
              </WithAffix>
            </Field>

            <Field
              field="loan_amnt"
              label={t("newapp.loanAmount")}
              hint={t("hint.loanAmount")}
              help={t("newapp.helpLoan")}
              error={errors.loan_amnt}
            >
              <WithAffix prefix="Rp">
                <input
                  {...inputProps("loan_amnt", formatThousands)}
                  inputMode="numeric"
                  placeholder={t("newapp.loanPlaceholder")}
                />
              </WithAffix>
            </Field>

            <Field
              field="loan_int_rate"
              label={t("newapp.interestRate")}
              hint={t("hint.interestRate")}
              help={t("newapp.helpRate")}
              error={errors.loan_int_rate}
            >
              <WithAffix suffix="%">
                <input
                  {...inputProps("loan_int_rate", decimalOnly)}
                  inputMode="decimal"
                  placeholder={t("newapp.interestPlaceholder")}
                />
              </WithAffix>
            </Field>

            <Field
              field="loan_intent"
              label={t("newapp.loanPurpose")}
              hint={t("hint.loanPurpose")}
            >
              <select
                id="loan_intent"
                value={form.loan_intent}
                onChange={(event) => updateField("loan_intent", event.target.value)}
                className="field"
              >
                {INTENT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {intent(option)}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              field="loan_grade"
              label={t("newapp.loanGrade")}
              hint={t("hint.loanGrade")}
            >
              <select
                id="loan_grade"
                value={form.loan_grade}
                onChange={(event) => updateField("loan_grade", event.target.value)}
                className="field"
              >
                {GRADE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              field="cb_person_cred_hist_length"
              label={t("newapp.creditHistory")}
              hint={t("hint.creditHistory")}
              help={t("newapp.helpCreditHistory")}
              error={errors.cb_person_cred_hist_length}
            >
              <WithAffix suffix={t("newapp.unitYears")}>
                <input
                  {...inputProps("cb_person_cred_hist_length", digitsOnly)}
                  inputMode="numeric"
                  maxLength={2}
                  placeholder={t("newapp.creditHistoryPlaceholder")}
                />
              </WithAffix>
            </Field>

            <Field
              field="cb_person_default_on_file"
              label={t("newapp.historicalDefault")}
              hint={t("hint.historicalDefault")}
              className="sm:col-span-2"
            >
              <select
                id="cb_person_default_on_file"
                value={form.cb_person_default_on_file}
                onChange={(event) =>
                  updateField("cb_person_default_on_file", event.target.value)
                }
                className="field"
              >
                {DEFAULT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </select>
            </Field>
          </FormSection>

          <FormSection
            step={3}
            icon={<BuildingIcon className="h-4 w-4" />}
            title={t("newapp.employmentInfo")}
            description={t("newapp.employmentInfoDesc")}
            status={sectionStatus("employment")}
          >
            <Field
              field="employment_length"
              label={t("newapp.employmentLength")}
              hint={t("hint.employmentLength")}
              help={t("newapp.helpEmployment")}
              error={errors.employment_length}
            >
              <WithAffix suffix={t("newapp.unitYears")}>
                <input
                  {...inputProps("employment_length", decimalOnly)}
                  inputMode="decimal"
                  placeholder={t("newapp.employmentPlaceholder")}
                />
              </WithAffix>
            </Field>
          </FormSection>
        </div>

        <div className="space-y-4 lg:sticky lg:top-[88px] lg:self-start">
          <Card className="p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-white">
              {t("newapp.summary")}
            </h2>
            <div className="mt-3 space-y-2.5">
              <SummaryRow label={t("newapp.applicant")} value={form.applicant_name || "—"} />
              <SummaryRow
                label={t("newapp.annualIncomeShort")}
                value={income > 0 ? formatCurrency(income) : "—"}
              />
              <SummaryRow
                label={t("newapp.loanAmountShort")}
                value={loan > 0 ? formatCurrency(loan) : "—"}
              />
              <SummaryRow
                label={t("newapp.loanToIncome")}
                value={ratio > 0 ? `${(ratio * 100).toFixed(1)}%` : "—"}
              />
            </div>

            {ratioLevel && (
              <div
                className={cn(
                  "mt-3 rounded-lg border px-3 py-2 text-[12.5px] leading-relaxed",
                  ratioLevel === "low" && "border-risk-low/25 bg-risk-low/10 text-[#a9dcbd]",
                  ratioLevel === "mid" && "border-risk-mid/25 bg-risk-mid/10 text-[#f0cf78]",
                  ratioLevel === "high" && "border-risk-high/25 bg-risk-high/10 text-[#f3938f]",
                )}
              >
                <p className="font-medium">
                  {t(
                    ratioLevel === "low"
                      ? "newapp.ratioLow"
                      : ratioLevel === "mid"
                        ? "newapp.ratioMid"
                        : "newapp.ratioHigh",
                  )}
                </p>
                <p className="mt-0.5 text-muted">{t("newapp.ratioGuide")}</p>
              </div>
            )}

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                <span className="text-muted">
                  {missing > 0
                    ? t("newapp.missingFields", { count: missing })
                    : t("newapp.readyToSave")}
                </span>
                <span className="stat-number font-medium text-white">{completion}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-white/[0.06]"
                role="progressbar"
                aria-label={t("newapp.completion")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completion}
              >
                <div
                  className="h-full rounded-full bg-sage transition-[width] duration-300"
                  style={{ width: `${completion}%` }}
                />
              </div>
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-risk-high/25 bg-risk-high/10 px-3 py-2 text-[13px] text-[#f3938f]"
              >
                {submitError}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="btn-primary mt-5 w-full"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <CheckIcon className="h-4 w-4" />
              )}
              {submitting ? t("newapp.saving") : t("newapp.save")}
            </button>
            <Link
              href="/applications"
              className="mt-2 flex min-h-10 w-full items-center justify-center rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:text-white"
            >
              {t("newapp.cancelReturn")}
            </Link>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-[14px] font-semibold text-white">
              {t("newapp.nextTitle")}
            </h2>
            <ol className="mt-3 space-y-2.5">
              {["newapp.next1", "newapp.next2", "newapp.next3"].map((key, index) => (
                <li key={key} className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-sage/25 bg-sage/10 text-[12px] font-semibold text-sage">
                    {index + 1}
                  </span>
                  <span className="pt-0.5 text-[13px] leading-relaxed text-[#c5d0c9]">
                    {t(key)}
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-risk-mid" />
              <div>
                <p className="text-[13.5px] font-medium text-white">
                  {t("newapp.validationNote")}
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                  {t("newapp.validationDesc")}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}

function FormSection({
  step,
  icon,
  title,
  description,
  status,
  children,
}: {
  step: number;
  icon: ReactNode;
  title: string;
  description: string;
  status: { done: number; total: number };
  children: ReactNode;
}) {
  const { t } = useI18n();
  const complete = status.done === status.total;
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-5 flex items-start gap-3">
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-lg border",
            complete
              ? "border-risk-low/35 bg-risk-low/15 text-[#8fd3ab]"
              : "border-sage/20 bg-sage/[0.08] text-sage",
          )}
        >
          {complete ? <CheckIcon className="h-4 w-4" /> : icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage/80">
            {t("newapp.stepLabel", { n: step })}
          </p>
          <h2 className="text-[15px] font-semibold text-white">{title}</h2>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
            {description}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-medium",
            complete
              ? "border-risk-low/30 bg-risk-low/10 text-[#8fd3ab]"
              : "border-line bg-white/[0.03] text-muted",
          )}
        >
          {complete
            ? t("newapp.sectionComplete")
            : t("newapp.sectionProgress", { done: status.done, total: status.total })}
        </span>
      </div>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

function Field({
  field,
  label,
  hint,
  help,
  error,
  className,
  children,
}: {
  field: string;
  label: string;
  hint?: string;
  help?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <FieldLabel htmlFor={field} hint={hint}>
        {label}
      </FieldLabel>
      {children}
      {error && (
        <p
          id={`${field}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-[#f3938f]"
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {help && !error ? (
        <p id={`${field}-help`} className="mt-1.5 text-[12px] leading-snug text-muted">
          {help}
        </p>
      ) : (
        <span id={`${field}-help`} hidden />
      )}
    </div>
  );
}

function WithAffix({
  prefix,
  suffix,
  children,
}: {
  prefix?: string;
  suffix?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative",
        prefix && "[&>input]:pl-10",
        suffix && (suffix.length > 2 ? "[&>input]:pr-16" : "[&>input]:pr-9"),
      )}
    >
      {prefix && (
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
          {prefix}
        </span>
      )}
      {children}
      {suffix && (
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line-soft pb-2.5 last:border-b-0 last:pb-0">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="max-w-[170px] truncate text-right text-[13.5px] font-medium text-white">
        {value}
      </span>
    </div>
  );
}
