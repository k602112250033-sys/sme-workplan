import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import * as q from "./queries/workplan";
import { generateMom, translateMom, extractActions, correctTranscriptChunk, summarizeSurvey, aggregateSurveyInsights, analyzeEmailReply } from "./ai/service";

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

const newActionSchema = z.object({
  meetingId: z.number().nullable().optional(),
  sectionId: z.number().nullable().optional(),
  source: z.string().optional(),
  code: z.string().optional(),
  action: z.string().min(1),
  detail: z.string().nullable().optional(),
  actionVi: z.string().nullable().optional(),
  detailVi: z.string().nullable().optional(),
  actionEn: z.string().nullable().optional(),
  detailEn: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  startDate: dateStr,
  endDate: dateStr,
  pic: z.string().nullable().optional(),
  product: z.string().nullable().optional(),
  goal: z.string().nullable().optional(),
  persona: z.string().nullable().optional(),
  status: z.string().optional(),
});

export const sectionRouter = createRouter({
  list: publicQuery.query(() => q.listSections()),
  create: publicQuery.input(z.object({ name: z.string().min(1) })).mutation(({ input }) => q.createSection(input.name)),
  rename: publicQuery
    .input(z.object({ id: z.number(), name: z.string().min(1) }))
    .mutation(({ input }) => q.updateSection(input.id, input.name)),
  remove: publicQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await q.deleteSection(input.id);
    return { ok: true };
  }),
  reorder: publicQuery
    .input(z.object({ orderedIds: z.array(z.number()).min(1) }))
    .mutation(async ({ input }) => {
      await q.reorderSections(input.orderedIds);
      return { ok: true };
    }),
});

export const workplanRouter = createRouter({
  list: publicQuery.query(() => q.listActionsWithNotes()),

  create: publicQuery.input(newActionSchema).mutation(({ input }) => q.createAction(input)),

  bulkCreate: publicQuery
    .input(z.object({ items: z.array(newActionSchema).min(1) }))
    .mutation(({ input }) => q.bulkCreateActions(input.items)),

  // Apply tiến độ từ email reply vào weekly update tuần hiện tại của các action.
  applyUpdates: publicQuery
    .input(z.object({ updates: z.array(z.object({ actionId: z.number(), note: z.string().min(1) })).min(1) }))
    .mutation(async ({ input }) => {
      const now = new Date();
      const day = (now.getDay() + 6) % 7; // 0 = Monday
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
      const weekKey = monday.toISOString().slice(0, 10);
      const n = await q.applyProgressUpdates(input.updates, weekKey);
      return { applied: n, weekKey };
    }),

  update: publicQuery
    .input(
      z.object({
        id: z.number(),
        patch: z.object({
          sectionId: z.number().nullable().optional(),
          source: z.string().optional(),
          code: z.string().optional(),
          action: z.string().min(1).optional(),
          detail: z.string().nullable().optional(),
          actionVi: z.string().nullable().optional(),
          detailVi: z.string().nullable().optional(),
          actionEn: z.string().nullable().optional(),
          detailEn: z.string().nullable().optional(),
          link: z.string().nullable().optional(),
          startDate: dateStr,
          endDate: dateStr,
          pic: z.string().nullable().optional(),
          product: z.string().nullable().optional(),
          goal: z.string().nullable().optional(),
          persona: z.string().nullable().optional(),
          status: z.string().optional(),
        }),
      }),
    )
    .mutation(({ input }) => q.updateAction(input.id, input.patch)),

  remove: publicQuery.input(z.object({ id: z.number() })).mutation(({ input }) => q.deleteAction(input.id)),

  upsertNote: publicQuery
    .input(
      z.object({
        actionId: z.number(),
        weekKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        note: z.string(),
        color: z.enum(["black", "red"]).default("black"),
        bold: z.boolean().default(false),
      }),
    )
    .mutation(({ input }) => q.upsertWeekNote(input.actionId, input.weekKey, input.note, input.color, input.bold)),
});

export const meetingRouter = createRouter({
  list: publicQuery.query(() => q.listMeetings()),
  byId: publicQuery.input(z.object({ id: z.number() })).query(({ input }) => q.getMeeting(input.id)),
  create: publicQuery
    .input(
      z.object({
        title: z.string().min(1),
        meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        language: z.enum(["vi-VN", "en-US"]),
      }),
    )
    .mutation(({ input }) => q.createMeeting(input)),
  update: publicQuery
    .input(
      z.object({
        id: z.number(),
        patch: z.object({
          title: z.string().min(1).optional(),
          meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
          language: z.enum(["vi-VN", "en-US"]).optional(),
          transcript: z.string().nullable().optional(),
          notes: z.string().nullable().optional(),
          momVi: z.string().nullable().optional(),
          momEn: z.string().nullable().optional(),
        }),
      }),
    )
    .mutation(({ input }) => q.updateMeeting(input.id, input.patch)),
  remove: publicQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await q.deleteMeeting(input.id);
    return { ok: true };
  }),

  generateMom: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const m = await q.getMeeting(input.id);
      if (!m) throw new Error("Meeting not found");
      const transcript = (m.transcript ?? "").trim();
      const notes = (m.notes ?? "").trim();
      if (!transcript && !notes) throw new Error("Chưa có transcript hoặc ghi chú để tạo MoM");
      // Một MoM song ngữ duy nhất — lưu vào cả 2 cột để các check "đã có MoM" nhất quán
      const mom = await generateMom(transcript, "vi", m.meetingDate, notes);
      await q.updateMeeting(input.id, { momVi: mom, momEn: mom });
      return { mom };
    }),

  translate: publicQuery
    .input(z.object({ id: z.number(), target: z.enum(["vi", "en"]) }))
    .mutation(async ({ input }) => {
      const m = await q.getMeeting(input.id);
      if (!m) throw new Error("Meeting not found");
      const source = input.target === "vi" ? m.momEn : m.momVi;
      if (!source?.trim()) throw new Error("Chưa có MoM bản gốc để dịch");
      const translated = await translateMom(source, input.target);
      await q.updateMeeting(input.id, input.target === "vi" ? { momVi: translated } : { momEn: translated });
      return { mom: translated };
    }),

  // Sửa một đoạn transcript thô theo ngữ cảnh (STT post-correction) — chạy liên tục
  // trong lúc ghi âm; lỗi thì trả về bản thô nên frontend không bao giờ mất nội dung.
  correctTranscript: publicQuery
    .input(z.object({ text: z.string().min(1).max(4000), context: z.string().max(2000).default("") }))
    .mutation(async ({ input }) => {
      const corrected = await correctTranscriptChunk(input.text, input.context);
      return { corrected };
    }),

  extractActions: publicQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    const m = await q.getMeeting(input.id);
    if (!m) throw new Error("Meeting not found");
    const base = [m.momVi, m.momEn, m.transcript].find((t) => t?.trim()) ?? "";
    const notes = (m.notes ?? "").trim();
    const text = notes ? `${base}\n\nGhi chú của thư ký trong cuộc họp (nguồn đáng tin, ưu tiên):\n${notes}` : base;
    if (!text.trim()) throw new Error("Chưa có nội dung để trích xuất action");
    const today = new Date().toISOString().slice(0, 10);
    const items = await extractActions(text, today);
    return { items };
  }),
});

export const aiRouter = createRouter({
  extractFromText: publicQuery
    .input(z.object({ text: z.string().min(10) }))
    .mutation(async ({ input }) => {
      const today = new Date().toISOString().slice(0, 10);
      const items = await extractActions(input.text, today);
      return { items };
    }),

  // Import thông minh: nếu topic khớp 1 nhóm action đã có (mail reply "Re: topic"),
  // AI tách riêng action mới và cập nhật tiến độ cho action cũ; không khớp thì extract như thường.
  extractSmart: publicQuery
    .input(z.object({ text: z.string().min(10), topic: z.string().default("") }))
    .mutation(async ({ input }) => {
      const today = new Date().toISOString().slice(0, 10);
      const matched = input.topic.trim() ? await q.findActionsByTopic(input.topic) : [];
      if (matched.length === 0) {
        const items = await extractActions(input.text, today);
        return { mode: "new" as const, matchedTopic: "", items, updates: [] as { actionId: number; code: string; action: string; note: string }[] };
      }
      const matchedTopic = matched[0].source;
      const analysis = await analyzeEmailReply(
        input.text,
        input.topic,
        matched.map((a) => ({ id: a.id, code: a.code, action: a.action, actionVi: a.actionVi, status: a.status, pic: a.pic })),
        today,
      );
      const byId = new Map(matched.map((a) => [a.id, a]));
      return {
        mode: "thread" as const,
        matchedTopic,
        items: analysis.newActions,
        updates: analysis.updates
          .filter((u) => byId.has(u.actionId))
          .map((u) => ({
            actionId: u.actionId,
            code: byId.get(u.actionId)!.code,
            action: byId.get(u.actionId)!.actionVi || byId.get(u.actionId)!.action,
            note: u.note,
          })),
      };
    }),
});

export const shareRouter = createRouter({
  create: publicQuery
    .input(z.object({ kind: z.enum(["workplan", "meeting", "brief"]).default("workplan"), meetingId: z.number().nullable() }))
    .mutation(async ({ input }) => {
      const token = await q.createShareLink(input.kind, input.meetingId);
      return { token };
    }),

  resolve: publicQuery.input(z.object({ token: z.string().min(8) })).query(async ({ input }) => {
    const link = await q.resolveShareToken(input.token);
    if (!link) return null;
    if (link.kind === "meeting" && link.meetingId) {
      const meeting = await q.getMeeting(link.meetingId);
      if (!meeting) return null;
      return { type: "meeting" as const, meeting };
    }
    const [actions, secs] = await Promise.all([q.listActionsWithNotes(), q.listSections()]);
    if (link.kind === "brief") return { type: "brief" as const, actions, sections: secs };
    return { type: "workplan" as const, actions, sections: secs };
  }),
});

// ---- attachments (metadata; nội dung file qua /api/files) ----
export const attachmentRouter = createRouter({
  listFor: publicQuery.input(z.object({ actionId: z.number() })).query(({ input }) => q.listAttachments(input.actionId)),
  listForMany: publicQuery.input(z.object({ actionIds: z.array(z.number()) })).query(({ input }) => q.listAttachmentsForActions(input.actionIds)),
  counts: publicQuery.query(() => q.countAttachmentsByAction()),
});

// ---- surveys (khảo sát khách hàng) ----
export const surveyRouter = createRouter({
  list: publicQuery.query(() => q.listSurveys()),
  byId: publicQuery.input(z.object({ id: z.number() })).query(({ input }) => q.getSurvey(input.id)),
  create: publicQuery
    .input(z.object({
      persona: z.string().default(""),
      objective: z.string().default(""),
      customerName: z.string().default(""),
      mst: z.string().default(""),
      industry: z.string().default(""),
      surveyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      language: z.enum(["vi-VN", "en-US"]).default("vi-VN"),
    }))
    .mutation(({ input }) => q.createSurvey(input)),
  update: publicQuery
    .input(z.object({
      id: z.number(),
      patch: z.object({
        persona: z.string().optional(),
        objective: z.string().optional(),
        customerName: z.string().optional(),
        mst: z.string().optional(),
        industry: z.string().optional(),
        surveyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        language: z.enum(["vi-VN", "en-US"]).optional(),
        transcript: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
        summary: z.string().nullable().optional(),
        summaryEn: z.string().nullable().optional(),
      }),
    }))
    .mutation(({ input }) => q.updateSurvey(input.id, input.patch)),
  remove: publicQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await q.deleteSurvey(input.id);
    return { ok: true };
  }),
  summarize: publicQuery.input(z.object({ id: z.number(), template: z.string().default("") })).mutation(async ({ input }) => {
    const s = await q.getSurvey(input.id);
    if (!s) throw new Error("Survey not found");
    const transcript = (s.transcript ?? "").trim();
    const notes = (s.notes ?? "").trim();
    if (!transcript && !notes) throw new Error("Chưa có transcript hoặc ghi chú để tóm tắt");
    const summary = await summarizeSurvey(transcript, notes, input.template, {
      customerName: s.customerName, mst: s.mst, industry: s.industry, persona: s.persona, objective: s.objective,
    });
    await q.updateSurvey(input.id, { summary, summaryEn: "" });
    return { summary };
  }),
  insights: publicQuery.mutation(async () => {
    const all = await q.listSurveys();
    const withSummary = all.filter((s) => (s.summary ?? "").trim().length > 0);
    if (withSummary.length === 0) throw new Error("Chưa có khảo sát nào được tóm tắt — hãy Summarize từng phiếu trước.");
    const insights = await aggregateSurveyInsights(withSummary.map((s) => ({
      customerName: s.customerName, persona: s.persona, objective: s.objective,
      industry: s.industry, surveyDate: s.surveyDate, summary: s.summary ?? "",
    })));
    await q.replaceSurveyInsights(insights);
    return { insights, count: withSummary.length };
  }),
  getInsights: publicQuery.query(() => q.getSurveyInsights()),
  clearInsights: publicQuery.mutation(async () => {
    await q.clearSurveyInsights();
    return { ok: true };
  }),
  translateInsights: publicQuery.input(z.object({ target: z.enum(["vi", "en"]) })).mutation(async ({ input }) => {
    const row = await q.getSurveyInsights();
    const cached = input.target === "vi" ? row?.content : row?.contentEn;
    if (cached?.trim()) return { insights: cached };
    const source = input.target === "vi" ? row?.contentEn : row?.content;
    if (!source?.trim()) throw new Error("Chưa có insights để dịch");
    const translated = await translateMom(source, input.target);
    await q.saveSurveyInsights(input.target === "vi" ? translated : null, input.target === "en" ? translated : null);
    return { insights: translated };
  }),
  translateSummary: publicQuery.input(z.object({ id: z.number(), target: z.enum(["vi", "en"]) })).mutation(async ({ input }) => {
    const s = await q.getSurvey(input.id);
    if (!s) throw new Error("Survey not found");
    const cached = input.target === "en" ? s.summaryEn : s.summary;
    if (cached?.trim()) return { summary: cached };
    const source = input.target === "en" ? s.summary : s.summaryEn;
    if (!source?.trim()) throw new Error("Chưa có bản tóm tắt để dịch");
    const translated = await translateMom(source, input.target);
    await q.updateSurvey(input.id, input.target === "en" ? { summaryEn: translated } : { summary: translated });
    return { summary: translated };
  }),
});

export const surveyObjectiveRouter = createRouter({
  list: publicQuery.query(() => q.listSurveyObjectives()),
  create: publicQuery.input(z.object({ name: z.string().min(1).max(255) })).mutation(({ input }) => q.createSurveyObjective(input.name)),
  remove: publicQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await q.deleteSurveyObjective(input.id);
    return { ok: true };
  }),
});
