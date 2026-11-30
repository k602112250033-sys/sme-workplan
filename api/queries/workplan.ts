import { eq, asc, and, inArray } from "drizzle-orm";
import { getDb } from "./connection";
import { actions, weeklyUpdates, meetings, shareLinks, sections, attachments, surveys, surveyObjectives, surveyInsights } from "@db/schema";

export type ActionRow = typeof actions.$inferSelect;
export type SectionRow = typeof sections.$inferSelect;

export interface NoteValue {
  text: string;
  color: "black" | "red";
  bold: boolean;
}

export interface ActionWithNotes extends ActionRow {
  weeklyNotes: Record<string, NoteValue>;
}

// ---- sections ----

export async function listSections(): Promise<SectionRow[]> {
  return getDb().select().from(sections).orderBy(asc(sections.sortOrder), asc(sections.id));
}

export async function createSection(name: string): Promise<SectionRow> {
  const db = getDb();
  const all = await db.select({ s: sections.sortOrder }).from(sections);
  const sortOrder = all.reduce((m, r) => Math.max(m, r.s), 0) + 1;
  const [res] = await db.insert(sections).values({ name, sortOrder });
  const [row] = await db.select().from(sections).where(eq(sections.id, res.insertId));
  return row;
}

export async function updateSection(id: number, name: string): Promise<void> {
  await getDb().update(sections).set({ name }).where(eq(sections.id, id));
}

// Cập nhật thứ tự hiển thị của các section sau khi kéo-thả
export async function reorderSections(orderedIds: number[]): Promise<void> {
  const db = getDb();
  for (let i = 0; i < orderedIds.length; i++) {
    await db.update(sections).set({ sortOrder: i + 1 }).where(eq(sections.id, orderedIds[i]));
  }
}

export async function deleteSection(id: number): Promise<void> {
  const db = getDb();
  // Actions trong section bị xoá sẽ rơi về section đầu tiên còn lại
  const rest = await db.select().from(sections).orderBy(asc(sections.sortOrder));
  const fallback = rest.find((s) => s.id !== id);
  await db.delete(sections).where(eq(sections.id, id));
  if (fallback) {
    await db.update(actions).set({ sectionId: fallback.id }).where(eq(actions.sectionId, id));
  }
}

/** Map source (tên cuộc họp) → section tương ứng; tự tạo nếu thiếu. */
export async function sectionForSource(source: string): Promise<number> {
  const s = source.trim();
  let wanted = "Ad-hoc";
  if (/^ps\s*sme/i.test(s)) wanted = "PS SME";
  else if (/^ps\s*ceo|^psceo/i.test(s)) wanted = "PS CEO";
  const all = await listSections();
  const found = all.find((x) => x.name.toLowerCase() === wanted.toLowerCase());
  if (found) return found.id;
  const created = await createSection(wanted);
  return created.id;
}

// ---- actions ----

export async function listActionsWithNotes(): Promise<ActionWithNotes[]> {
  const db = getDb();
  const rows = await db.select().from(actions).orderBy(asc(actions.sortOrder), asc(actions.id));
  const notes = await db.select().from(weeklyUpdates);
  const byAction = new Map<number, Record<string, NoteValue>>();
  for (const n of notes) {
    const m = byAction.get(n.actionId) ?? {};
    m[n.weekKey] = {
      text: n.note,
      color: n.color === "red" ? "red" : "black",
      bold: n.bold === "true",
    };
    byAction.set(n.actionId, m);
  }
  return rows.map((r) => ({ ...r, weeklyNotes: byAction.get(r.id) ?? {} }));
}

export interface NewAction {
  meetingId?: number | null;
  sectionId?: number | null;
  source?: string;
  code?: string;
  action: string;
  detail?: string | null;
  actionVi?: string | null;
  detailVi?: string | null;
  actionEn?: string | null;
  detailEn?: string | null;
  link?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  pic?: string | null;
  product?: string | null;
  goal?: string | null;
  persona?: string | null;
  status?: string;
}

async function nextCode(source: string): Promise<string> {
  const db = getDb();
  const rows = await db.select().from(actions).where(eq(actions.source, source));
  let max = 0;
  for (const r of rows) {
    const m = /^A(\d+)$/.exec(r.code ?? "");
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `A${max + 1}`;
}

async function maxSortOrder(): Promise<number> {
  const rows = await getDb().select({ s: actions.sortOrder }).from(actions);
  return rows.reduce((m, r) => Math.max(m, r.s), 0);
}

export async function createAction(input: NewAction): Promise<ActionRow> {
  const db = getDb();
  const sortOrder = (await maxSortOrder()) + 1;
  const code = input.code?.trim() || (await nextCode(input.source ?? ""));
  const sectionId = input.sectionId ?? (await sectionForSource(input.source ?? ""));
  const [res] = await db.insert(actions).values({
    meetingId: input.meetingId ?? null,
    sectionId,
    source: input.source ?? "",
    code,
    action: input.action,
    detail: input.detail ?? null,
    actionVi: input.actionVi ?? null,
    detailVi: input.detailVi ?? null,
    actionEn: input.actionEn ?? null,
    detailEn: input.detailEn ?? null,
    link: input.link ?? null,
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
    pic: input.pic ?? null,
    product: input.product ?? null,
    goal: input.goal ?? null,
    persona: input.persona ?? null,
    status: input.status ?? "Not started",
    sortOrder,
  });
  const [row] = await db.select().from(actions).where(eq(actions.id, res.insertId));
  return row;
}

export async function bulkCreateActions(items: NewAction[]): Promise<number> {
  let sort = await maxSortOrder();
  let created = 0;
  for (const item of items) {
    const db = getDb();
    const code = item.code?.trim() || (await nextCode(item.source ?? ""));
    const sectionId = item.sectionId ?? (await sectionForSource(item.source ?? ""));
    sort += 1;
    await db.insert(actions).values({
      meetingId: item.meetingId ?? null,
      sectionId,
      source: item.source ?? "",
      code,
      action: item.action,
      detail: item.detail ?? null,
      actionVi: item.actionVi ?? null,
      detailVi: item.detailVi ?? null,
      actionEn: item.actionEn ?? null,
      detailEn: item.detailEn ?? null,
      link: item.link ?? null,
      startDate: item.startDate ?? null,
      endDate: item.endDate ?? null,
      pic: item.pic ?? null,
      product: item.product ?? null,
      goal: item.goal ?? null,
      persona: item.persona ?? null,
      status: item.status ?? "Not started",
      sortOrder: sort,
    });
    created += 1;
  }
  return created;
}

export async function updateAction(
  id: number,
  patch: Partial<Omit<ActionRow, "id" | "createdAt">>,
): Promise<void> {
  await getDb().update(actions).set(patch).where(eq(actions.id, id));
}

export async function deleteAction(id: number): Promise<void> {
  const db = getDb();
  await db.delete(weeklyUpdates).where(eq(weeklyUpdates.actionId, id));
  await db.delete(actions).where(eq(actions.id, id));
}

// ---- email thread: tìm actions thuộc cùng topic (subject mail, đã bỏ Re:/Fwd:) ----
function normTopic(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9à-ỹđ]+/gi, " ").replace(/\s+/g, " ").trim();
}

export async function findActionsByTopic(topic: string) {
  const db = getDb();
  const rows = await db.select().from(actions);
  const t = normTopic(topic);
  if (!t) return [];
  return rows.filter((r) => {
    const src = normTopic(r.source ?? "");
    if (!src) return false;
    // match khi 1 trong 2 chứa nhau (đủ 4 ký tự trở lên để tránh match rác)
    return (src.includes(t) || t.includes(src)) && Math.min(src.length, t.length) >= 4;
  });
}

// ---- email thread: apply tiến độ (weekly update cho tuần hiện tại) ----
export async function applyProgressUpdates(updates: { actionId: number; note: string }[], weekKey: string) {
  for (const u of updates) {
    if (u.note.trim()) await upsertWeekNote(u.actionId, weekKey, u.note.trim(), "black", false);
  }
  return updates.length;
}

export async function upsertWeekNote(
  actionId: number,
  weekKey: string,
  note: string,
  color: string,
  bold: boolean,
): Promise<void> {
  const db = getDb();
  if (!note.trim()) {
    await db
      .delete(weeklyUpdates)
      .where(and(eq(weeklyUpdates.actionId, actionId), eq(weeklyUpdates.weekKey, weekKey)));
    return;
  }
  const values = { note, color: color === "red" ? "red" : "black", bold: bold ? "true" : "false" };
  const [existing] = await db
    .select()
    .from(weeklyUpdates)
    .where(and(eq(weeklyUpdates.actionId, actionId), eq(weeklyUpdates.weekKey, weekKey)));
  if (existing) {
    await db.update(weeklyUpdates).set(values).where(eq(weeklyUpdates.id, existing.id));
  } else {
    await db.insert(weeklyUpdates).values({ actionId, weekKey, ...values });
  }
}

// ---- meetings ----
export async function listMeetings() {
  return getDb().select().from(meetings).orderBy(asc(meetings.meetingDate), asc(meetings.id));
}

export async function getMeeting(id: number) {
  const [row] = await getDb().select().from(meetings).where(eq(meetings.id, id));
  return row ?? null;
}

export async function createMeeting(input: { title: string; meetingDate: string; language: string }) {
  const db = getDb();
  const [res] = await db.insert(meetings).values(input);
  return getMeeting(res.insertId);
}

export async function updateMeeting(
  id: number,
  patch: Partial<Pick<typeof meetings.$inferSelect, "title" | "meetingDate" | "language" | "transcript" | "notes" | "momVi" | "momEn">>,
) {
  await getDb().update(meetings).set(patch).where(eq(meetings.id, id));
  return getMeeting(id);
}

export async function deleteMeeting(id: number) {
  await getDb().delete(meetings).where(eq(meetings.id, id));
}

// ---- share links ----
export async function createShareLink(kind: "workplan" | "meeting" | "brief", meetingId: number | null) {
  const token = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  await getDb().insert(shareLinks).values({ token, kind, meetingId });
  return token;
}

export async function resolveShareToken(token: string) {
  const [row] = await getDb().select().from(shareLinks).where(eq(shareLinks.token, token));
  return row ?? null;
}

// ---- attachments (file đính kèm action) ----
export async function listAttachments(actionId: number) {
  return getDb().select().from(attachments).where(eq(attachments.actionId, actionId)).orderBy(asc(attachments.id));
}

export async function createAttachment(input: { actionId: number; filename: string; storedName: string; mime: string; size: number }) {
  const db = getDb();
  const [res] = await db.insert(attachments).values(input);
  const [row] = await db.select().from(attachments).where(eq(attachments.id, res.insertId));
  return row ?? null;
}

export async function getAttachment(id: number) {
  const [row] = await getDb().select().from(attachments).where(eq(attachments.id, id));
  return row ?? null;
}

export async function deleteAttachment(id: number) {
  await getDb().delete(attachments).where(eq(attachments.id, id));
}

// Đếm số file đính kèm theo từng action (để hiện badge trên grid)
export async function countAttachmentsByAction() {
  const rows = await getDb().select().from(attachments);
  const map: Record<number, number> = {};
  for (const r of rows) map[r.actionId] = (map[r.actionId] ?? 0) + 1;
  return map;
}

// Lấy attachments của nhiều action một lúc (cho panel chi tiết / share view)
export async function listAttachmentsForActions(actionIds: number[]) {
  if (actionIds.length === 0) return [];
  return getDb().select().from(attachments).where(inArray(attachments.actionId, actionIds)).orderBy(asc(attachments.id));
}

// ---- surveys (khảo sát khách hàng) ----
export async function listSurveys() {
  return getDb().select().from(surveys).orderBy(asc(surveys.surveyDate), asc(surveys.id));
}

export async function getSurvey(id: number) {
  const [row] = await getDb().select().from(surveys).where(eq(surveys.id, id));
  return row ?? null;
}

export async function createSurvey(input: {
  persona: string; objective: string; customerName: string; mst: string; industry: string;
  surveyDate: string; language: string;
}) {
  const db = getDb();
  const [res] = await db.insert(surveys).values(input);
  return getSurvey(res.insertId);
}

export async function updateSurvey(
  id: number,
  patch: Partial<Pick<typeof surveys.$inferSelect, "persona" | "objective" | "customerName" | "mst" | "industry" | "surveyDate" | "language" | "transcript" | "notes" | "summary" | "summaryEn">>,
) {
  await getDb().update(surveys).set(patch).where(eq(surveys.id, id));
  return getSurvey(id);
}

export async function deleteSurvey(id: number) {
  await getDb().delete(surveys).where(eq(surveys.id, id));
}

// ---- survey objectives (danh mục mục tiêu phỏng vấn) ----
export async function listSurveyObjectives() {
  return getDb().select().from(surveyObjectives).orderBy(asc(surveyObjectives.name));
}

export async function createSurveyObjective(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const db = getDb();
  const [dup] = await db.select().from(surveyObjectives).where(eq(surveyObjectives.name, trimmed));
  if (dup) return dup;
  const [res] = await db.insert(surveyObjectives).values({ name: trimmed });
  const [row] = await db.select().from(surveyObjectives).where(eq(surveyObjectives.id, res.insertId));
  return row ?? null;
}

export async function deleteSurveyObjective(id: number) {
  await getDb().delete(surveyObjectives).where(eq(surveyObjectives.id, id));
}

export async function clearSurveyInsights() {
  await getDb().delete(surveyInsights);
}

// ---- survey insights cache (1 row, ghi đè) ----
export async function getSurveyInsights() {
  const [row] = await getDb().select().from(surveyInsights).orderBy(asc(surveyInsights.id)).limit(1);
  return row ?? null;
}

export async function saveSurveyInsights(content: string | null, contentEn: string | null) {
  const db = getDb();
  const existing = await getSurveyInsights();
  if (existing) {
    const patch: Partial<{ content: string; contentEn: string }> = {};
    if (content !== null) patch.content = content;
    if (contentEn !== null) patch.contentEn = contentEn;
    await db.update(surveyInsights).set(patch).where(eq(surveyInsights.id, existing.id));
    return getSurveyInsights();
  }
  const [res] = await db.insert(surveyInsights).values({ content: content ?? "", contentEn: contentEn ?? "" });
  const [row] = await db.select().from(surveyInsights).where(eq(surveyInsights.id, res.insertId));
  return row ?? null;
}

// Generate mới: ghi đè bản gốc và XOÁ luôn bản dịch cache (bản dịch cũ không còn khớp).
export async function replaceSurveyInsights(content: string) {
  const db = getDb();
  const existing = await getSurveyInsights();
  if (existing) {
    await db.update(surveyInsights).set({ content, contentEn: "" }).where(eq(surveyInsights.id, existing.id));
    return getSurveyInsights();
  }
  const [res] = await db.insert(surveyInsights).values({ content, contentEn: "" });
  const [row] = await db.select().from(surveyInsights).where(eq(surveyInsights.id, res.insertId));
  return row ?? null;
}
