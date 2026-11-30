import {
  mysqlTable,
  serial,
  varchar,
  text,
  timestamp,
  bigint,
  int,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

export const sections = mysqlTable("sections", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const meetings = mysqlTable("meetings", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  meetingDate: varchar("meeting_date", { length: 10 }).notNull(),
  language: varchar("language", { length: 10 }).notNull().default("vi-VN"),
  transcript: text("transcript"),
  // Ghi chú tay của thư ký trong lúc họp — AI ưu tiên nguồn này khi tạo MoM
  notes: text("notes"),
  momVi: text("mom_vi"),
  momEn: text("mom_en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const actions = mysqlTable("actions", {
  id: serial("id").primaryKey(),
  meetingId: bigint("meeting_id", { mode: "number", unsigned: true }),
  sectionId: bigint("section_id", { mode: "number", unsigned: true }),
  source: varchar("source", { length: 255 }).notNull().default(""),
  code: varchar("code", { length: 32 }).notNull().default(""),
  action: text("action").notNull(),
  detail: text("detail"),
  // Bản dịch hiển thị theo ngôn ngữ UI; rỗng → fallback về action/detail gốc
  actionVi: text("action_vi"),
  detailVi: text("detail_vi"),
  actionEn: text("action_en"),
  detailEn: text("detail_en"),
  link: varchar("link", { length: 512 }),
  startDate: varchar("start_date", { length: 10 }),
  endDate: varchar("end_date", { length: 10 }),
  pic: varchar("pic", { length: 255 }),
  product: varchar("product", { length: 255 }),
  goal: varchar("goal", { length: 255 }),
  persona: varchar("persona", { length: 255 }),
  status: varchar("status", { length: 32 }).notNull().default("Not started"),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const weeklyUpdates = mysqlTable(
  "weekly_updates",
  {
    id: serial("id").primaryKey(),
    actionId: bigint("action_id", { mode: "number", unsigned: true }).notNull(),
    // Monday of the week, yyyy-mm-dd
    weekKey: varchar("week_key", { length: 10 }).notNull(),
    note: text("note").notNull(),
    color: varchar("color", { length: 8 }).notNull().default("black"),
    bold: varchar("bold", { length: 5 }).notNull().default("false"),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [uniqueIndex("action_week").on(t.actionId, t.weekKey)],
);

// File đính kèm của một action (Notion-style). Nội dung file lưu trong thư mục
// data/uploads của app; bảng này chỉ lưu metadata + đường dẫn tương đối.
export const attachments = mysqlTable("attachments", {
  id: serial("id").primaryKey(),
  actionId: bigint("action_id", { mode: "number", unsigned: true }).notNull(),
  filename: varchar("filename", { length: 512 }).notNull(),
  storedName: varchar("stored_name", { length: 512 }).notNull(),
  mime: varchar("mime", { length: 128 }).notNull().default("application/octet-stream"),
  size: int("size").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Phiếu khảo sát khách hàng (ghi âm + AI tóm tắt theo template linh hoạt).
export const surveys = mysqlTable("surveys", {
  id: serial("id").primaryKey(),
  // Chân dung KH (persona): vd IMEX, Value Chain, Cashrich, Bidding, B2C...
  persona: varchar("persona", { length: 128 }).notNull().default(""),
  // Mục tiêu phỏng vấn: vd BO-Biz, chân dung IMEX...
  objective: varchar("objective", { length: 255 }).notNull().default(""),
  customerName: varchar("customer_name", { length: 255 }).notNull().default(""),
  mst: varchar("mst", { length: 64 }).notNull().default(""),
  industry: varchar("industry", { length: 255 }).notNull().default(""),
  surveyDate: varchar("survey_date", { length: 10 }).notNull(),
  language: varchar("language", { length: 10 }).notNull().default("vi-VN"),
  transcript: text("transcript"),
  notes: text("notes"),
  // AI tóm tắt theo template (markdown)
  summary: text("summary"),
  // Bản dịch tiếng Anh của summary (cache — tự dịch khi xem ở chế độ EN)
  summaryEn: text("summary_en"),
  // Template câu hỏi linh hoạt (markdown) — user chỉnh được, dùng chung
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Danh mục mục tiêu phỏng vấn — user quản lý (thêm/xoá), dùng gợi ý khi tạo khảo sát.
export const surveyObjectives = mysqlTable("survey_objectives", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Cache các bản tóm tắt/insights xuyên suốt khảo sát (1 row, ghi đè mỗi lần generate).
export const surveyInsights = mysqlTable("survey_insights", {
  id: serial("id").primaryKey(),
  content: text("content"),
  contentEn: text("content_en"),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
});

export const shareLinks = mysqlTable("share_links", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  // "workplan" (toàn bộ) | "meeting" (1 MoM) | "brief" (weekly brief)
  kind: varchar("kind", { length: 16 }).notNull().default("workplan"),
  meetingId: bigint("meeting_id", { mode: "number", unsigned: true }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
