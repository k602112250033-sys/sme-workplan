# SME Work Manager

Công cụ quản lý công việc cho đội SME: ghi âm cuộc họp → AI viết biên bản (MoM) song ngữ Anh–Việt → trích xuất action → quản lý trên Gantt chart theo tuần (giống file "SME Workplan.xlsx").

## Tính năng

- **Workplan (Gantt tuần)**: cột Code / Action / PIC / Start / End / Status + các cột tuần `W…`; nhóm theo Source (cuộc họp); click ô tuần để ghi update; highlight khoảng start→end; filter theo status, tìm kiếm.
- **Cuộc họp & MoM**: ghi âm trực tiếp bằng Web Speech API (vi-VN / en-US, real-time, khuyến nghị Chrome/Edge) → transcript → AI tạo MoM tiếng Việt hoặc English → dịch Anh↔Việt → trích xuất action (review & confirm trước khi thêm vào workplan).
- **Import MoM**: paste text hoặc upload `.txt` / `.md` / `.docx` → AI trích xuất action → confirm → thêm vào workplan.
- **Share link**: link chỉ-đọc cho toàn bộ workplan hoặc từng MoM, không cần đăng nhập.

## Chạy

```bash
npm install
npm run db:push && npx tsx db/seed.ts   # seed sẵn workplan từ file SME Workplan.xlsx
npm run dev                              # dev server :3000
npm run build && npm start               # production
```

## Kiến trúc

- Frontend: React + Vite + Tailwind + shadcn/ui (`src/`)
- Backend: Hono + tRPC (`api/`), Drizzle ORM + MySQL (`db/schema.ts`)
- AI (MoM / dịch / trích xuất action): `api/ai/` qua gateway LLM của platform, credential server-side
- PWA: manifest + service worker (`public/sw.js`, network-first cho HTML)
