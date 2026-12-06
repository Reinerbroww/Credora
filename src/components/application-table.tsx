"use client";

import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { RiskBadge, StatusBadge } from "@/components/ui";
import { latestAssessments } from "@/lib/analytics";
import {
  displayId,
  formatCurrency,
  formatDate,
} from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Application, RiskAssessment } from "@/lib/types";

export function ApplicationTable({
  applications,
  assessments,
  showApplicant = true,
}: {
  applications: Application[];
  assessments: RiskAssessment[];
  showApplicant?: boolean;
}) {
  const latest = latestAssessments(assessments);
  const { t } = useI18n();

  const initials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

  return (
    <>
    {/* Phones: one tappable card per application instead of a wide table. */}
    <ul className="divide-y divide-line-soft md:hidden">
      {applications.map((application) => {
        const assessment = latest.get(application.id);
        return (
          <li key={application.id}>
            <Link
              href={`/applications/${application.id}`}
              className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-sage/[0.04] active:bg-sage/[0.06]"
            >
              {showApplicant && (
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border border-sage/15 bg-sage/[0.08] text-[11.5px] font-semibold text-sage">
                  {initials(application.applicant_name)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {showApplicant && (
                      <p className="truncate text-[14.5px] font-medium text-white">
                        {application.applicant_name}
                      </p>
                    )}
                    <p className="font-mono text-[12px] text-sage">
                      {displayId(application.id)}
                    </p>
                  </div>
                  <p className="stat-number shrink-0 text-[14.5px] font-semibold text-white">
                    {formatCurrency(application.loan_amnt)}
                  </p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={application.status} />
                  {assessment ? (
                    <RiskBadge category={assessment.risk_category} />
                  ) : (
                    <span className="text-[12px] text-muted">
                      {t("table.notAssessed")}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] text-muted">
                  {t("table.applied")}: {formatDate(application.created_at)}
                </p>
              </div>
              <ChevronRightIcon className="mt-2 h-4 w-4 shrink-0 text-muted" />
            </Link>
          </li>
        );
      })}
    </ul>

    <div className="table-shell hidden md:block">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t("table.appId")}</th>
            {showApplicant && <th>{t("table.applicant")}</th>}
            <th>{t("table.applied")}</th>
            <th>{t("table.loanAmount")}</th>
            <th>{t("table.status")}</th>
            <th>{t("table.risk")}</th>
            <th className="text-right">{t("table.action")}</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => {
            const assessment = latest.get(application.id);
            return (
              <tr key={application.id}>
                <td>
                  <Link
                    href={`/applications/${application.id}`}
                    className="font-mono text-[12.5px] font-medium text-sage transition-colors hover:text-sage-bright"
                  >
                    {displayId(application.id)}
                  </Link>
                </td>
                {showApplicant && (
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-sage/15 bg-sage/[0.08] text-[11px] font-semibold text-sage">
                        {initials(application.applicant_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-white">
                          {application.applicant_name}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {application.applicant_email}
                        </p>
                      </div>
                    </div>
                  </td>
                )}
                <td className="whitespace-nowrap text-muted">
                  {formatDate(application.created_at)}
                </td>
                <td className="stat-number whitespace-nowrap">
                  {formatCurrency(application.loan_amnt)}
                </td>
                <td>
                  <StatusBadge status={application.status} />
                </td>
                <td>
                  {assessment ? (
                    <RiskBadge category={assessment.risk_category} />
                  ) : (
                    <span className="text-[12.5px] text-muted">
                      {t("table.notAssessed")}
                    </span>
                  )}
                </td>
                <td className="text-right">
                  <Link
                    href={`/applications/${application.id}`}
                    aria-label={`${t("table.view")} ${application.applicant_name}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-[13px] font-medium text-sage transition-colors hover:text-sage-bright"
                  >
                    {t("table.view")}
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}
