"use client";

import { AlertIcon, CheckIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type {
  RiskAssessment,
  RiskCategory,
  UnderwritingReview,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Workflow tracker: Created → Assessed → Decision recorded            */
/* ------------------------------------------------------------------ */

export type WorkflowStage = "assess" | "review" | "done";

export function workflowStage(
  assessment: RiskAssessment | undefined | null,
  review: UnderwritingReview | undefined | null,
): WorkflowStage {
  if (!assessment) return "assess";
  if (review?.final_decision && review.final_decision !== "Manual Review") {
    return "done";
  }
  return "review";
}

export function WorkflowTracker({
  stage,
  className,
}: {
  stage: WorkflowStage;
  className?: string;
}) {
  const { t } = useI18n();
  const steps = [
    { key: "created", label: t("flow.created"), who: t("flow.createdWho") },
    { key: "assess", label: t("flow.assessed"), who: t("flow.assessedWho") },
    { key: "review", label: t("flow.decided"), who: t("flow.decidedWho") },
  ];
  // Index of the step that is waiting to happen (3 = everything done).
  const current = stage === "assess" ? 1 : stage === "review" ? 2 : 3;

  return (
    <ol
      aria-label={t("flow.label")}
      className={cn("grid grid-cols-3 gap-2", className)}
    >
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={step.key}
            aria-current={active ? "step" : undefined}
            className="min-w-0"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-semibold",
                  done && "border-risk-low/40 bg-risk-low/20 text-[#8fd3ab]",
                  active && "border-risk-mid/50 bg-risk-mid/15 text-[#f0cf78]",
                  !done && !active && "border-line bg-white/[0.03] text-muted",
                )}
              >
                {done ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
              </span>
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 flex-1 rounded-full",
                    done ? "bg-risk-low/50" : "bg-line",
                  )}
                />
              )}
            </div>
            <p
              className={cn(
                "mt-2 text-[13px] font-medium leading-tight",
                done || active ? "text-white" : "text-muted",
              )}
            >
              {step.label}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
              {done
                ? t("flow.statusDone")
                : active
                  ? t("flow.statusWaiting", { who: step.who })
                  : t("flow.statusLater")}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Plain-language explanation of a default probability                 */
/* ------------------------------------------------------------------ */

const BANDS: Array<{
  category: RiskCategory;
  labelKey: string;
  range: string;
  from: number;
  to: number;
  bar: string;
}> = [
  { category: "Low Risk", labelKey: "assess.thresholdLow", range: "< 18%", from: 0, to: 18, bar: "bg-risk-low" },
  { category: "Medium Risk", labelKey: "assess.thresholdMedium", range: "18–42%", from: 18, to: 42, bar: "bg-risk-mid" },
  { category: "High Risk", labelKey: "assess.thresholdHigh", range: "≥ 42%", from: 42, to: 100, bar: "bg-risk-high" },
];

const TONE: Record<RiskCategory, string> = {
  "Low Risk": "border-risk-low/30 bg-risk-low/[0.08]",
  "Medium Risk": "border-risk-mid/30 bg-risk-mid/[0.08]",
  "High Risk": "border-risk-high/30 bg-risk-high/[0.08]",
};

export function RiskExplainer({
  probability,
  category,
}: {
  probability: number;
  category: RiskCategory;
}) {
  const { t } = useI18n();
  const outOf100 = Math.max(0, Math.min(100, Math.round(probability * 100)));
  const marker = Math.max(1, Math.min(99, probability * 100));

  return (
    <div className={cn("rounded-xl border p-4", TONE[category])}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {t("explain.title")}
      </p>
      <p className="mt-1.5 text-[15px] leading-relaxed text-white">
        {outOf100 < 1
          ? t("explain.lessThanOne")
          : t("explain.outOf100", { count: outOf100 })}
      </p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
        {t("explain.basedOn", { percent: formatPercent(probability, 1) })}
      </p>

      {/* Scale: where this result falls between low and high risk. */}
      <div className="mt-4" aria-hidden="true">
        <div className="relative">
          <div className="flex h-2.5 overflow-hidden rounded-full">
            {BANDS.map((band) => (
              <span
                key={band.category}
                className={cn(
                  band.bar,
                  band.category === category ? "opacity-100" : "opacity-30",
                )}
                style={{ width: `${band.to - band.from}%` }}
              />
            ))}
          </div>
          <span
            className="absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgba(17,23,20,0.9)]"
            style={{ left: `${marker}%` }}
          />
        </div>
      </div>
      <ul className="mt-2.5 grid grid-cols-3 gap-2 text-[11.5px]">
        {BANDS.map((band) => (
          <li
            key={band.category}
            className={cn(
              band.category === category ? "font-medium text-white" : "text-muted",
              band.category === "Medium Risk" && "text-center",
              band.category === "High Risk" && "text-right",
            )}
          >
            {t(band.labelKey)}
            <span className="block text-muted">{band.range}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inline error for actions that failed (e.g. risk engine offline)     */
/* ------------------------------------------------------------------ */

export function ActionError({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border border-risk-high/30 bg-risk-high/10 px-3.5 py-3 text-[13px] leading-relaxed text-[#f3938f]",
        className,
      )}
    >
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
