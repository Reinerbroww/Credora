"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FactorBars, ProbabilityGauge } from "@/components/charts";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  ClipboardCheckIcon,
  FolderIcon,
  ShieldIcon,
  SparkIcon,
  SpinnerIcon,
} from "@/components/icons";
import {
  Card,
  DecisionBadge,
  EmptyState,
  InfoRow,
  InfoTip,
  PageHeader,
  ReviewStatusBadge,
  RiskBadge,
  SectionCard,
  StatusBadge,
} from "@/components/ui";
import {
  ActionError,
  RiskExplainer,
  WorkflowTracker,
  workflowStage,
} from "@/components/workflow";
import { cn } from "@/lib/cn";
import {
  displayId,
  formatCurrency,
  formatDateTime,
  formatPercent,
} from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";
import type { FinalDecision } from "@/lib/types";

const DECISIONS: Array<{
  value: FinalDecision;
  descKey: string;
  selected: string;
  dot: string;
}> = [
  {
    value: "Approved",
    descKey: "review.optApproveDesc",
    selected: "border-risk-low/60 bg-risk-low/[0.12]",
    dot: "bg-risk-low",
  },
  {
    value: "Rejected",
    descKey: "review.optRejectDesc",
    selected: "border-risk-high/60 bg-risk-high/[0.12]",
    dot: "bg-risk-high",
  },
  {
    value: "Manual Review",
    descKey: "review.optManualDesc",
    selected: "border-risk-mid/60 bg-risk-mid/[0.12]",
    dot: "bg-risk-mid",
  },
];

export default function UnderwritingDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    session,
    applicationById,
    latestAssessment,
    latestReview,
    saveReview,
    runAssessment,
  } = useCredora();
  const {
    t,
    home,
    intent,
    status: translateStatus,
    risk,
    decision: translateDecision,
    reviewStatus: translateReviewStatus,
    role,
  } = useI18n();

  const application = applicationById(params.id);
  const assessment = latestAssessment(params.id);
  const review = latestReview(params.id);
  const canAssess = session?.role === "Risk Analyst";
  const canDecide = session?.role === "Credit Officer";

  const [notes, setNotes] = useState(review?.review_notes ?? "");
  const [decision, setDecision] = useState<FinalDecision | "">(
    review?.final_decision ?? "",
  );
  const [reason, setReason] = useState(review?.decision_reason ?? "");
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<"decision" | "reason" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningAssessment, setRunningAssessment] = useState(false);
  const [runError, setRunError] = useState("");

  if (!application) {
    return (
      <Card>
        <EmptyState
          icon={<FolderIcon className="h-5 w-5" />}
          title={t("uwDetail.notFoundTitle")}
          description={t("uwDetail.notFoundDesc")}
          action={
            <Link href="/underwriting" className="btn-primary">
              {t("uwDetail.backToReviews")}
            </Link>
          }
        />
      </Card>
    );
  }

  const handleReview = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setErrorField(null);
    setSaved(false);

    if (!decision) {
      setError(t("uwDetail.errDecision"));
      setErrorField("decision");
      setTimeout(() => document.getElementById("decision-Approved")?.focus(), 0);
      return;
    }
    if (reason.trim().length < 10) {
      setError(t("uwDetail.errReason"));
      setErrorField("reason");
      setTimeout(() => document.getElementById("decision_reason")?.focus(), 0);
      return;
    }
    setConfirming(true);
    setTimeout(
      () => document.getElementById("confirm-panel")?.focus(),
      0,
    );
  };

  const handleSave = async () => {
    if (!decision) return;
    setError("");
    setSaving(true);
    const ok = await saveReview(application.id, {
      review_status: decision === "Manual Review" ? "In Review" : "Completed",
      final_decision: decision,
      decision_reason: reason.trim(),
      review_notes: notes.trim(),
    });
    setSaving(false);

    if (!ok) {
      setError(t("uwDetail.errSave"));
      return;
    }

    setConfirming(false);
    setSaved(true);
  };

  const reasonLength = reason.trim().length;
  const mismatch =
    assessment && decision === "Approved" && assessment.risk_category === "High Risk"
      ? t("review.mismatchApprove")
      : assessment && decision === "Rejected" && assessment.risk_category === "Low Risk"
        ? t("review.mismatchReject")
        : "";
  const statusAfterSave =
    decision === "Manual Review"
      ? translateReviewStatus("In Review")
      : decision
        ? translateReviewStatus("Completed")
        : "—";

  return (
    <div className="fade-in space-y-5">
      <div>
        <Link
          href="/underwriting"
          className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-white"
        >
          <span className="rotate-180">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>
          {t("uwDetail.backToUnderwriting")}
        </Link>
        <PageHeader
          eyebrow={`${displayId(application.id)} · ${t("uwDetail.eyebrowReview")}`}
          title={application.applicant_name}
          description={`${application.applicant_email} · ${t("detail.applied", {
            date: formatDateTime(application.created_at),
          })}`}
          actions={
            <>
              <Link
                href={`/applications/${application.id}`}
                className="btn-secondary"
              >
                {t("uwDetail.applicationDetail")}
              </Link>
              <StatusBadge status={application.status} />
            </>
          }
        />
      </div>

      <Card className="p-4 sm:p-5">
        <WorkflowTracker stage={workflowStage(assessment, review)} />
      </Card>

      {runError && <ActionError message={runError} />}

      {!assessment ? (
        <Card>
          <EmptyState
            icon={<SparkIcon className="h-5 w-5" />}
            title={t("uwDetail.assessmentRequired")}
            description={
              canAssess
                ? t("uwDetail.assessmentRequiredDesc")
                : t("perm.assess")
            }
            action={
              canAssess ? (
                <button
                  type="button"
                  onClick={async () => {
                    setRunningAssessment(true);
                    setRunError("");
                    const result = await runAssessment(application.id);
                    if (!result) setRunError(t("assess.errRun"));
                    setRunningAssessment(false);
                  }}
                  disabled={runningAssessment}
                  className="btn-primary"
                >
                  {runningAssessment ? (
                    <SpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <SparkIcon className="h-4 w-4" />
                  )}
                  {runningAssessment ? t("assess.assessing") : t("assess.run")}
                </button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
          <div className="space-y-4">
            <SectionCard
              title={t("uwDetail.predictionResult")}
              subtitle={formatDateTime(assessment.assessed_at)}
            >
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
                <ProbabilityGauge value={assessment.default_probability} />
                <div className="w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge category={assessment.risk_category} />
                    <span className="flex items-center gap-1.5 text-[13px] text-muted">
                      {t("uwDetail.defaultProb")}{" "}
                      <span className="font-medium text-white">
                        {formatPercent(assessment.default_probability, 2)}
                      </span>
                      <InfoTip text={t("hint.defaultProbability")} />
                    </span>
                  </div>
                  <div className="mt-4">
                    <RiskExplainer
                      probability={assessment.default_probability}
                      category={assessment.risk_category}
                    />
                  </div>
                </div>
              </div>
              {assessment.contributing_factors.length > 0 && (
                <div className="mt-6 border-t border-line-soft pt-5">
                  <h3 className="text-[14px] font-semibold text-white">
                    {t("assess.contributing")}
                  </h3>
                  <p className="mb-4 mt-0.5 text-[12.5px] leading-relaxed text-muted">
                    {t("assess.factorsHow")}
                  </p>
                  <FactorBars factors={assessment.contributing_factors} />
                </div>
              )}
            </SectionCard>

            <SectionCard
              title={t("uwDetail.appCustomerInfo")}
              subtitle={t("uwDetail.verify")}
            >
              <div className="grid gap-x-8 sm:grid-cols-2">
                <InfoRow
                  label={t("uwDetail.fullName")}
                  value={application.applicant_name}
                />
                <InfoRow
                  label={t("uwDetail.email")}
                  value={application.applicant_email}
                />
                <InfoRow
                  label={t("uwDetail.age")}
                  value={t("common.years", { value: application.age })}
                />
                <InfoRow
                  label={t("uwDetail.homeOwnership")}
                  hint={t("hint.homeOwnership")}
                  value={home(application.home_ownership)}
                />
                <InfoRow
                  label={t("uwDetail.annualIncome")}
                  hint={t("hint.annualIncome")}
                  value={formatCurrency(application.person_income)}
                />
                <InfoRow
                  label={t("uwDetail.loanAmount")}
                  hint={t("hint.loanAmount")}
                  value={formatCurrency(application.loan_amnt)}
                />
                <InfoRow
                  label={t("uwDetail.interestRate")}
                  hint={t("hint.interestRate")}
                  value={`${application.loan_int_rate.toFixed(2)}%`}
                />
                <InfoRow
                  label={t("uwDetail.loanToIncome")}
                  hint={t("hint.loanToIncome")}
                  value={formatPercent(application.loan_percent_income)}
                />
                <InfoRow
                  label={t("uwDetail.loanPurpose")}
                  hint={t("hint.loanPurpose")}
                  value={intent(application.loan_intent)}
                />
                <InfoRow
                  label={t("uwDetail.employmentLength")}
                  hint={t("hint.employmentLength")}
                  value={t("common.years", {
                    value: application.employment_length.toFixed(1),
                  })}
                />
              </div>
            </SectionCard>

            <Card className="p-4 sm:p-5" >
              <div id="record-decision" className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg border border-sage/20 bg-sage/[0.08] text-sage">
                    <ClipboardCheckIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold text-white">
                      {t("uwDetail.recordDecision")}
                    </h2>
                    <p className="text-[12.5px] text-muted">
                      {t("uwDetail.recordDecisionSub")}
                    </p>
                  </div>
                </div>
                {review && (
                  <ReviewStatusBadge status={review.review_status} />
                )}
              </div>

              {canDecide ? (
                <form onSubmit={handleReview} noValidate className="mt-5 space-y-5">
                  <fieldset
                    aria-describedby={errorField === "decision" ? "decision-error" : undefined}
                  >
                    <legend className="label">{t("uwDetail.finalDecision")}</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {DECISIONS.map((option) => {
                        const checked = decision === option.value;
                        return (
                          <label
                            key={option.value}
                            className={cn(
                              "flex cursor-pointer flex-col gap-1 rounded-lg border px-3.5 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sage",
                              checked
                                ? option.selected
                                : "border-line bg-white/[0.02] hover:border-sage/30",
                              errorField === "decision" && !checked && "border-risk-high/50",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                id={`decision-${option.value.replace(" ", "")}`}
                                type="radio"
                                name="final_decision"
                                value={option.value}
                                checked={checked}
                                disabled={confirming}
                                onChange={() => {
                                  setDecision(option.value);
                                  setSaved(false);
                                  if (errorField === "decision") {
                                    setError("");
                                    setErrorField(null);
                                  }
                                }}
                                className="h-4 w-4 accent-[#b8d9a8]"
                              />
                              <span className={cn("h-2 w-2 rounded-full", option.dot)} />
                              <span className="text-[14px] font-medium text-white">
                                {translateDecision(option.value)}
                              </span>
                            </span>
                            <span className="text-[12.5px] leading-snug text-muted">
                              {t(option.descKey)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {errorField === "decision" && (
                      <p id="decision-error" className="mt-1.5 text-[12.5px] text-[#f3938f]">
                        {error}
                      </p>
                    )}
                  </fieldset>

                  <div>
                    <label htmlFor="decision_reason" className="label">
                      {t("uwDetail.decisionReason")}
                    </label>
                    <textarea
                      id="decision_reason"
                      value={reason}
                      disabled={confirming}
                      onChange={(event) => {
                        setReason(event.target.value);
                        setSaved(false);
                        if (errorField === "reason") {
                          setError("");
                          setErrorField(null);
                        }
                      }}
                      rows={3}
                      aria-invalid={errorField === "reason" ? true : undefined}
                      aria-describedby={`reason-count${errorField === "reason" ? " reason-error" : ""}`}
                      className="field resize-y"
                      placeholder={t("uwDetail.decisionReasonPlaceholder")}
                    />
                    {errorField === "reason" && (
                      <p id="reason-error" className="mt-1.5 text-[12.5px] text-[#f3938f]">
                        {error}
                      </p>
                    )}
                    <p
                      id="reason-count"
                      className={cn(
                        "mt-1.5 text-[12px]",
                        reasonLength >= 10 ? "text-[#8fd3ab]" : "text-muted",
                      )}
                    >
                      {reasonLength >= 10
                        ? `✓ ${t("review.reasonOk")}`
                        : t("review.reasonCount", { count: reasonLength })}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="review_notes" className="label">
                      {t("uwDetail.reviewNotes")}
                    </label>
                    <textarea
                      id="review_notes"
                      value={notes}
                      disabled={confirming}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      className="field resize-y"
                      placeholder={t("uwDetail.reviewNotesPlaceholder")}
                    />
                  </div>

                  {error && !errorField && <ActionError message={error} />}

                  {saved && (
                    <div
                      role="status"
                      className="flex flex-col gap-3 rounded-lg border border-risk-low/30 bg-risk-low/10 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="flex items-center gap-2 text-[13.5px] text-[#8fd3ab]">
                        <CheckIcon className="h-4 w-4 shrink-0" />
                        {t("uwDetail.saved")}
                      </span>
                      <Link href="/underwriting" className="btn-secondary shrink-0">
                        {t("review.backToQueue")}
                      </Link>
                    </div>
                  )}

                  {confirming ? (
                    <div
                      id="confirm-panel"
                      tabIndex={-1}
                      role="region"
                      aria-label={t("review.confirmTitle")}
                      className="fade-in rounded-xl border border-sage/30 bg-sage/[0.06] p-4 focus:outline-none"
                    >
                      <p className="text-[15px] font-semibold text-white">
                        {t("review.confirmTitle")}
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted">
                        {t("review.confirmDesc")}
                      </p>
                      <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                        <div>
                          <dt className="text-muted">{t("review.confirmApplicant")}</dt>
                          <dd className="font-medium text-white">
                            {application.applicant_name} · {formatCurrency(application.loan_amnt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">{t("review.confirmDecision")}</dt>
                          <dd className="mt-0.5">
                            {decision && <DecisionBadge decision={decision} />}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">{t("review.confirmAi")}</dt>
                          <dd className="mt-0.5">
                            {assessment && <RiskBadge category={assessment.risk_category} />}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">{t("review.confirmStatus")}</dt>
                          <dd className="font-medium text-white">{statusAfterSave}</dd>
                        </div>
                      </dl>
                      {mismatch && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-risk-mid/30 bg-risk-mid/10 px-3 py-2.5 text-[13px] leading-relaxed text-[#f0cf78]">
                          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                          {mismatch}
                        </div>
                      )}
                      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => setConfirming(false)}
                          disabled={saving}
                          className="btn-secondary"
                        >
                          {t("review.backToEdit")}
                        </button>
                        <button
                          type="button"
                          onClick={handleSave}
                          disabled={saving}
                          aria-busy={saving}
                          className="btn-primary"
                        >
                          {saving ? (
                            <SpinnerIcon className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckIcon className="h-4 w-4" />
                          )}
                          {saving ? t("uwDetail.saving") : t("review.confirmSave")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button type="submit" className="btn-primary">
                        <ArrowRightIcon className="h-4 w-4" />
                        {t("review.continue")}
                      </button>
                      <Link
                        href={`/applications/${application.id}/assessment`}
                        className="btn-secondary"
                      >
                        {t("uwDetail.viewAssessment")}
                      </Link>
                    </div>
                  )}
                </form>
              ) : (
                <div className="mt-4 rounded-lg border border-line bg-white/[0.02] px-3.5 py-3 text-[13px] leading-relaxed text-muted">
                  {t("perm.decide")}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-4 lg:sticky lg:top-[88px] lg:self-start">
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold text-white">
                {t("uwDetail.reviewContext")}
              </h2>
              <div className="mt-3">
                <InfoRow
                  label={t("uwDetail.appId")}
                  value={displayId(application.id)}
                  mono
                />
                <InfoRow
                  label={t("uwDetail.status")}
                  value={translateStatus(application.status)}
                />
                <InfoRow
                  label={t("uwDetail.riskCategory")}
                  value={risk(assessment.risk_category)}
                />
                <InfoRow
                  label={t("uwDetail.assessedAt")}
                  value={formatDateTime(assessment.assessed_at)}
                />
                <InfoRow
                  label={t("uwDetail.assessedBy")}
                  value={assessment.assessed_by_name || role("Risk Analyst")}
                />
              </div>
            </Card>

            {review && (
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-white">
                    {t("uwDetail.latestReview")}
                  </h2>
                  {review.final_decision ? (
                    <DecisionBadge decision={review.final_decision} />
                  ) : (
                    <ReviewStatusBadge status={review.review_status} />
                  )}
                </div>
                <div className="mt-3 space-y-2.5 text-[13px]">
                  <div>
                    <p className="text-muted">{t("uwDetail.notes")}</p>
                    <p className="mt-0.5 leading-relaxed text-white">
                      {review.review_notes || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">
                      {t("uwDetail.decisionReasonLabel")}
                    </p>
                    <p className="mt-0.5 leading-relaxed text-white">
                      {review.decision_reason || "—"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-line-soft pt-2.5">
                    <span className="text-muted">
                      {t("uwDetail.reviewedAt")}
                    </span>
                    <span className="text-white">
                      {formatDateTime(review.reviewed_at)}
                    </span>
                  </div>
                </div>
              </Card>
            )}

            <Card className="p-5">
              <div className="flex items-start gap-2.5">
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-risk-mid" />
                <div>
                  <p className="text-[13.5px] font-medium text-white">
                    {t("uwDetail.humanTitle")}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    {t("uwDetail.humanDesc")}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldIcon className="h-4 w-4 text-sage" />
                <p className="text-[13px] font-medium text-white">
                  {t("uwDetail.guardrails")}
                </p>
              </div>
              <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-muted">
                <li>• {t("uwDetail.guardrail1")}</li>
                <li>• {t("uwDetail.guardrail2")}</li>
                <li>• {t("uwDetail.guardrail3")}</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
