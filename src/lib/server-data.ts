import bcrypt from "bcryptjs";
import { getSql } from "./db";
import { assessWithModel } from "./ml-client";
import type {
  Application,
  ApplicationInput,
  ContributingFactor,
  CredoraData,
  DefaultFlag,
  FinalDecision,
  HomeOwnership,
  LoanGrade,
  LoanIntent,
  ReviewStatus,
  RiskAssessment,
  RiskCategory,
  Role,
  UnderwritingReview,
} from "./types";

interface ApplicationRow {
  id: string;
  organization_id: string;
  applicant_name: string;
  applicant_email: string;
  age: number | string;
  person_income: number | string;
  employment_length: number | string;
  loan_amnt: number | string;
  loan_int_rate: number | string;
  loan_percent_income: number | string;
  home_ownership: string;
  loan_intent: string;
  loan_grade: string;
  cb_person_cred_hist_length: number | string;
  cb_person_default_on_file: string;
  status: string;
  created_by: string | null;
  created_by_name?: string | null;
  decision_owner_id?: string | null;
  decision_owner_name?: string | null;
  handoff_note?: string | null;
  created_at: unknown;
  updated_at: unknown;
}

interface AssessmentRow {
  id: string;
  application_id: string;
  model_name: string;
  model_version: string;
  default_probability: number | string;
  risk_category: string;
  contributing_factors: unknown;
  assessed_by: string | null;
  assessed_by_name?: string | null;
  assessed_at: unknown;
}

interface ReviewRow {
  id: string;
  application_id: string;
  reviewer_id: string | null;
  reviewer_name?: string | null;
  review_status: string;
  final_decision: string | null;
  decision_reason: string;
  review_notes: string;
  reviewed_at: unknown;
  created_at: unknown;
}

export interface ReviewPayload {
  review_status: ReviewStatus;
  final_decision: FinalDecision;
  decision_reason: string;
  review_notes: string;
}

const APPLICATION_COLUMNS = `a.id, a.organization_id, a.applicant_name, a.applicant_email, a.age,
  a.person_income, a.employment_length, a.loan_amnt, a.loan_int_rate, a.loan_percent_income,
  a.home_ownership, a.loan_intent, a.loan_grade, a.cb_person_cred_hist_length,
  a.cb_person_default_on_file, a.status, a.created_by,
  p.full_name AS created_by_name, a.decision_owner_id, d.full_name AS decision_owner_name,
  a.handoff_note, a.created_at, a.updated_at`;

const APPLICATION_RETURNING = `id, organization_id, applicant_name, applicant_email, age,
  person_income, employment_length, loan_amnt, loan_int_rate, loan_percent_income,
  home_ownership, loan_intent, loan_grade, cb_person_cred_hist_length,
  cb_person_default_on_file, status, created_by, decision_owner_id, handoff_note, created_at, updated_at`;

const ASSESSMENT_COLUMNS = `ra.id, ra.application_id, ra.model_name, ra.model_version,
  ra.default_probability, ra.risk_category, ra.contributing_factors, ra.assessed_by,
  p.full_name AS assessed_by_name, ra.assessed_at`;

const ASSESSMENT_RETURNING = `id, application_id, model_name, model_version,
  default_probability, risk_category, contributing_factors, assessed_by, assessed_at`;

const REVIEW_COLUMNS = `ur.id, ur.application_id, ur.reviewer_id, p.full_name AS reviewer_name,
  ur.review_status, ur.final_decision, ur.decision_reason, ur.review_notes, ur.reviewed_at, ur.created_at`;

const REVIEW_RETURNING = `id, application_id, reviewer_id, review_status, final_decision,
  decision_reason, review_notes, reviewed_at, created_at`;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function toNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value);
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function toNullableIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return toIso(value);
}

function toFactors(value: unknown): ContributingFactor[] {
  if (Array.isArray(value)) return value as ContributingFactor[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as ContributingFactor[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapApplication(row: ApplicationRow): Application {
  return {
    id: row.id,
    organization_id: row.organization_id,
    applicant_name: row.applicant_name,
    applicant_email: row.applicant_email,
    age: toNumber(row.age),
    person_income: toNumber(row.person_income),
    employment_length: toNumber(row.employment_length),
    loan_amnt: toNumber(row.loan_amnt),
    loan_int_rate: toNumber(row.loan_int_rate),
    loan_percent_income: toNumber(row.loan_percent_income),
    home_ownership: row.home_ownership as HomeOwnership,
    loan_intent: row.loan_intent as LoanIntent,
    loan_grade: row.loan_grade as LoanGrade,
    cb_person_cred_hist_length: toNumber(row.cb_person_cred_hist_length),
    cb_person_default_on_file: row.cb_person_default_on_file as DefaultFlag,
    status: row.status as Application["status"],
    created_by: row.created_by ?? "",
    created_by_name: row.created_by_name ?? null,
    decision_owner_id: row.decision_owner_id ?? null,
    decision_owner_name: row.decision_owner_name ?? null,
    handoff_note: row.handoff_note ?? "",
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

function mapAssessment(row: AssessmentRow): RiskAssessment {
  return {
    id: row.id,
    application_id: row.application_id,
    model_name: row.model_name,
    model_version: row.model_version,
    default_probability: toNumber(row.default_probability),
    risk_category: row.risk_category as RiskCategory,
    contributing_factors: toFactors(row.contributing_factors),
    assessed_by: row.assessed_by ?? "",
    assessed_by_name: row.assessed_by_name ?? null,
    assessed_at: toIso(row.assessed_at),
  };
}

function mapReview(row: ReviewRow): UnderwritingReview {
  return {
    id: row.id,
    application_id: row.application_id,
    reviewer_id: row.reviewer_id ?? "",
    reviewer_name: row.reviewer_name ?? null,
    review_status: row.review_status as ReviewStatus,
    final_decision: (row.final_decision as FinalDecision | null) ?? null,
    decision_reason: row.decision_reason,
    review_notes: row.review_notes,
    reviewed_at: toNullableIso(row.reviewed_at),
    created_at: toIso(row.created_at),
  };
}

async function attachApplicationActors(
  rows: ApplicationRow[],
): Promise<Application[]> {
  if (rows.length === 0) return [];
  const sql = getSql();
  const ids = Array.from(
    new Set(
      rows
        .flatMap((r) => [r.created_by, r.decision_owner_id])
        .filter((v): v is string => Boolean(v)),
    ),
  );
  if (ids.length === 0) return rows.map(mapApplication);
  const people = (await sql`
    SELECT id, full_name FROM profiles WHERE id = ANY(${ids}::uuid[])
  `) as Array<{ id: string; full_name: string }>;
  const nameById = new Map(people.map((p) => [p.id, p.full_name]));
  return rows.map((row) =>
    mapApplication({
      ...row,
      created_by_name: row.created_by ? nameById.get(row.created_by) ?? null : null,
      decision_owner_name: row.decision_owner_id
        ? nameById.get(row.decision_owner_id) ?? null
        : null,
    }),
  );
}

async function attachAssessmentActors(rows: AssessmentRow[]): Promise<RiskAssessment[]> {
  if (rows.length === 0) return [];
  const sql = getSql();
  const ids = Array.from(new Set(rows.map((r) => r.assessed_by).filter((v): v is string => Boolean(v))));
  if (ids.length === 0) return rows.map(mapAssessment);
  const people = (await sql`SELECT id, full_name FROM profiles WHERE id = ANY(${ids}::uuid[])`) as Array<{id:string;full_name:string}>;
  const nameById = new Map(people.map((p) => [p.id, p.full_name]));
  return rows.map((row) => mapAssessment({ ...row, assessed_by_name: row.assessed_by ? nameById.get(row.assessed_by) ?? null : null }));
}

async function attachReviewActors(rows: ReviewRow[]): Promise<UnderwritingReview[]> {
  if (rows.length === 0) return [];
  const sql = getSql();
  const ids = Array.from(new Set(rows.map((r) => r.reviewer_id).filter((v): v is string => Boolean(v))));
  if (ids.length === 0) return rows.map(mapReview);
  const people = (await sql`SELECT id, full_name FROM profiles WHERE id = ANY(${ids}::uuid[])`) as Array<{id:string;full_name:string}>;
  const nameById = new Map(people.map((p) => [p.id, p.full_name]));
  return rows.map((row) => mapReview({ ...row, reviewer_name: row.reviewer_id ? nameById.get(row.reviewer_id) ?? null : null }));
}

export async function listData(organizationId: string): Promise<CredoraData> {
  const sql = getSql();
  const [applicationRows, assessmentRows, reviewRows] = await sql.transaction([
    sql`SELECT ${sql.unsafe(APPLICATION_COLUMNS)} FROM applications a
        LEFT JOIN profiles p ON p.id = a.created_by
        LEFT JOIN profiles d ON d.id = a.decision_owner_id
        WHERE a.organization_id = ${organizationId}
        ORDER BY a.created_at DESC`,
    sql`SELECT ${sql.unsafe(ASSESSMENT_COLUMNS)} FROM risk_assessments ra
        LEFT JOIN profiles p ON p.id = ra.assessed_by
        WHERE ra.application_id IN (
          SELECT id FROM applications WHERE organization_id = ${organizationId}
        )
        ORDER BY ra.assessed_at DESC`,
    sql`SELECT ${sql.unsafe(REVIEW_COLUMNS)} FROM underwriting_reviews ur
        LEFT JOIN profiles p ON p.id = ur.reviewer_id
        WHERE ur.application_id IN (
          SELECT id FROM applications WHERE organization_id = ${organizationId}
        )
        ORDER BY ur.created_at DESC`,
  ]);

  return {
    applications: (applicationRows as ApplicationRow[]).map(mapApplication),
    assessments: (assessmentRows as AssessmentRow[]).map(mapAssessment),
    reviews: (reviewRows as ReviewRow[]).map(mapReview),
  };
}

export async function createApplication(
  organizationId: string,
  userId: string,
  input: ApplicationInput,
): Promise<Application> {
  const sql = getSql();
  const loanPercentIncome = Number(
    (input.loan_amnt / input.person_income).toFixed(4),
  );

  const rows = await sql`
    INSERT INTO applications (
      organization_id, applicant_name, applicant_email, age, person_income,
      employment_length, loan_amnt, loan_int_rate, loan_percent_income,
      home_ownership, loan_intent, loan_grade, cb_person_cred_hist_length,
      cb_person_default_on_file, status, created_by, handoff_note
    ) VALUES (
      ${organizationId}, ${input.applicant_name}, ${input.applicant_email},
      ${input.age}, ${input.person_income}, ${input.employment_length},
      ${input.loan_amnt}, ${input.loan_int_rate}, ${loanPercentIncome},
      ${input.home_ownership}, ${input.loan_intent}, ${input.loan_grade},
      ${input.cb_person_cred_hist_length}, ${input.cb_person_default_on_file},
      'Pending Review', ${userId}, ''
    )
    RETURNING ${sql.unsafe(APPLICATION_RETURNING)}
  `;

  const mapped = await attachApplicationActors(rows as ApplicationRow[]);
  return mapped[0];
}

export async function createAssessment(
  organizationId: string,
  userId: string,
  applicationId: string,
): Promise<RiskAssessment | null> {
  if (!isUuid(applicationId)) return null;

  const sql = getSql();
  const applicationRows = await sql`
    SELECT ${sql.unsafe(APPLICATION_RETURNING)} FROM applications
    WHERE id = ${applicationId} AND organization_id = ${organizationId}
    LIMIT 1
  `;
  const applicationRow = (applicationRows as ApplicationRow[])[0];
  if (!applicationRow) return null;

  const application = mapApplication(applicationRow);
  const result = await assessWithModel(application);

  const assessmentRows = await sql`
    INSERT INTO risk_assessments (
      application_id, model_name, model_version, default_probability,
      risk_category, contributing_factors, assessed_by
    ) VALUES (
      ${applicationId}, ${result.model_name}, ${result.model_version},
      ${result.default_probability}, ${result.risk_category},
      ${JSON.stringify(result.contributing_factors)}::jsonb, ${userId}
    )
    RETURNING ${sql.unsafe(ASSESSMENT_RETURNING)}
  `;

  await sql`
    UPDATE applications
    SET status = CASE WHEN status = 'Pending Review' THEN 'Assessed' ELSE status END,
        updated_at = now()
    WHERE id = ${applicationId} AND organization_id = ${organizationId}
  `;

  const mapped = await attachAssessmentActors(assessmentRows as AssessmentRow[]);
  return mapped[0];
}

export async function saveReview(
  organizationId: string,
  userId: string,
  applicationId: string,
  payload: ReviewPayload,
): Promise<{ review: UnderwritingReview; application: Application } | null> {
  if (!isUuid(applicationId)) return null;

  const sql = getSql();
  const applicationRows = await sql`
    SELECT id FROM applications
    WHERE id = ${applicationId} AND organization_id = ${organizationId}
    LIMIT 1
  `;
  if (!applicationRows[0]) return null;

  const nextStatus: Application["status"] =
    payload.final_decision === "Manual Review"
      ? "Under Review"
      : payload.final_decision === "Approved"
        ? "Approved"
        : payload.final_decision === "Rejected"
          ? "Rejected"
          : "Assessed";

  const reviewStatus: ReviewStatus =
    payload.review_status === "Pending" ? "In Review" : payload.review_status;

  const existingRows = await sql`
    SELECT id FROM underwriting_reviews
    WHERE application_id = ${applicationId}
    ORDER BY created_at DESC
    LIMIT 1
  `;

  const existing = existingRows[0];
  let reviewRows;

  if (existing) {
    reviewRows = await sql`
      UPDATE underwriting_reviews
      SET review_status = ${reviewStatus},
          final_decision = ${payload.final_decision},
          decision_reason = ${payload.decision_reason},
          review_notes = ${payload.review_notes},
          reviewer_id = ${userId},
          reviewed_at = now()
      WHERE id = ${existing.id}
      RETURNING ${sql.unsafe(REVIEW_RETURNING)}
    `;
  } else {
    reviewRows = await sql`
      INSERT INTO underwriting_reviews (
        application_id, reviewer_id, review_status, final_decision,
        decision_reason, review_notes, reviewed_at
      ) VALUES (
        ${applicationId}, ${userId}, ${reviewStatus}, ${payload.final_decision},
        ${payload.decision_reason}, ${payload.review_notes}, now()
      )
      RETURNING ${sql.unsafe(REVIEW_RETURNING)}
    `;
  }

  const updatedApplicationRows = await sql`
    UPDATE applications
    SET status = ${nextStatus}, decision_owner_id = ${userId}, updated_at = now()
    WHERE id = ${applicationId} AND organization_id = ${organizationId}
    RETURNING ${sql.unsafe(APPLICATION_RETURNING)}
  `;

  const review = (await attachReviewActors(reviewRows as ReviewRow[]))[0];
  const application = (await attachApplicationActors(updatedApplicationRows as ApplicationRow[]))[0];
  return { review, application };
}

export interface ProfileInfo {
  full_name: string;
  email: string;
  role: string;
  organization_id: string;
  organization_name: string;
  join_code: string;
}

export interface WorkspaceMember {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  created_at: string;
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  join_code: string;
  members: WorkspaceMember[];
}

export async function getProfile(userId: string): Promise<ProfileInfo | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT p.full_name, u.email, p.role, p.organization_id,
           o.name AS organization_name, o.join_code
    FROM profiles p
    JOIN users u ON u.id = p.id
    JOIN organizations o ON o.id = p.organization_id
    WHERE p.id = ${userId}
    LIMIT 1
  `;

  return (rows[0] as ProfileInfo | undefined) ?? null;
}

export async function getWorkspace(
  organizationId: string,
): Promise<WorkspaceInfo | null> {
  const sql = getSql();
  const orgRows = await sql`
    SELECT id, name, join_code FROM organizations WHERE id = ${organizationId} LIMIT 1
  `;
  const org = orgRows[0] as { id: string; name: string; join_code: string } | undefined;
  if (!org) return null;
  const members = (await sql`
    SELECT p.id, p.full_name, u.email, p.role, p.created_at
    FROM profiles p
    JOIN users u ON u.id = p.id
    WHERE p.organization_id = ${organizationId}
    ORDER BY p.created_at ASC
  `) as Array<{ id: string; full_name: string; email: string; role: Role; created_at: unknown }>;
  return {
    id: org.id,
    name: org.name,
    join_code: org.join_code,
    members: members.map((m) => ({
      id: m.id,
      full_name: m.full_name,
      email: m.email,
      role: m.role,
      created_at: toIso(m.created_at),
    })),
  };
}

export async function updateProfile(
  userId: string,
  patch: { full_name?: string; email?: string },
): Promise<ProfileInfo | null> {
  const sql = getSql();
  const fullName = patch.full_name?.trim();
  const email = patch.email?.trim().toLowerCase();

  if (fullName) {
    await sql`UPDATE profiles SET full_name = ${fullName} WHERE id = ${userId}`;
    await sql`UPDATE users SET name = ${fullName} WHERE id = ${userId}`;
  }
  if (email) {
    await sql`UPDATE users SET email = ${email} WHERE id = ${userId}`;
  }

  return getProfile(userId);
}

export interface RegisterAccountInput {
  full_name: string;
  organization_name?: string;
  join_code?: string;
  email: string;
  password: string;
  role: Role;
  mode?: "create" | "join";
}

export async function registerAccount(
  input: RegisterAccountInput,
): Promise<{ id: string; organization_id: string }> {
  const sql = getSql();
  const passwordHash = await bcrypt.hash(input.password, 10);
  const userId = crypto.randomUUID();
  const email = input.email.trim().toLowerCase();

  const existing = await sql`
    SELECT 1 FROM users WHERE lower(email) = ${email} LIMIT 1
  `;
  if (existing.length > 0) {
    throw new Error("EMAIL_EXISTS");
  }

  const mode = input.mode ?? (input.join_code ? "join" : "create");

  if (mode === "join") {
    const code = String(input.join_code ?? "").trim().toUpperCase();
    if (!code) throw new Error("JOIN_CODE_REQUIRED");
    const orgRows = await sql`
      SELECT id FROM organizations WHERE upper(join_code) = ${code} LIMIT 1
    `;
    const org = orgRows[0] as { id: string } | undefined;
    if (!org) throw new Error("ORG_NOT_FOUND");

    await sql.transaction([
      sql`
        INSERT INTO users (id, name, email, password_hash)
        VALUES (${userId}, ${input.full_name}, ${email}, ${passwordHash})
      `,
      sql`
        INSERT INTO profiles (id, organization_id, full_name, role)
        VALUES (${userId}, ${org.id}, ${input.full_name}, ${input.role})
      `,
    ]);
    return { id: userId, organization_id: org.id };
  }

  const organizationId = crypto.randomUUID();
  const joinCode = crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  const organizationName = String(input.organization_name ?? "").trim();
  if (!organizationName) throw new Error("ORG_NAME_REQUIRED");

  await sql.transaction([
    sql`
      INSERT INTO organizations (id, name, join_code)
      VALUES (${organizationId}, ${organizationName}, ${joinCode})
    `,
    sql`
      INSERT INTO users (id, name, email, password_hash)
      VALUES (${userId}, ${input.full_name}, ${email}, ${passwordHash})
    `,
    sql`
      INSERT INTO profiles (id, organization_id, full_name, role)
      VALUES (${userId}, ${organizationId}, ${input.full_name}, ${input.role})
    `,
  ]);

  return { id: userId, organization_id: organizationId };
}
