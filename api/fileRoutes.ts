// api/fileRoutes.ts — upload/download file đính kèm cho action.
// Nội dung file lưu trong thư mục data/uploads của app (không đẩy lên GitHub);
// bảng attachments chỉ lưu metadata. Route này tách khỏi tRPC vì cần multipart.
import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { bodyLimit } from "hono/body-limit";
import * as fs from "node:fs";
import * as path from "node:path";
import * as q from "./queries/workplan";

const UPLOAD_DIR = path.resolve(process.cwd(), "data", "uploads");
const MAX_SIZE = 25 * 1024 * 1024; // 25MB / file

function ensureDir() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Tên file an toàn để lưu đĩa (giữ phần mở rộng, bỏ ký tự lạ)
function safeStoredName(original: string): string {
  const ext = path.extname(original).slice(0, 16).replace(/[^.\w]/g, "");
  return `${crypto.randomUUID().replace(/-/g, "")}${ext}`;
}

export function registerFileRoutes(app: Hono<{ Bindings: HttpBindings }>) {
  // Upload: multipart form, field "file", query actionId
  app.post(
    "/api/files/upload",
    bodyLimit({ maxSize: MAX_SIZE, onError: (c) => c.json({ error: "File quá lớn (tối đa 25MB)" }, 413) }),
    async (c) => {
      const actionId = Number(c.req.query("actionId"));
      if (!Number.isFinite(actionId)) return c.json({ error: "Thiếu actionId" }, 400);
      let form: FormData;
      try {
        form = await c.req.formData();
      } catch {
        return c.json({ error: "Không đọc được form" }, 400);
      }
      const file = form.get("file");
      if (!(file instanceof File)) return c.json({ error: "Thiếu file" }, 400);
      if (file.size > MAX_SIZE) return c.json({ error: "File quá lớn (tối đa 25MB)" }, 413);

      ensureDir();
      const storedName = safeStoredName(file.name || "file");
      const dest = path.join(UPLOAD_DIR, storedName);
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(dest, buf);

      const row = await q.createAttachment({
        actionId,
        filename: file.name || storedName,
        storedName,
        mime: file.type || "application/octet-stream",
        size: buf.length,
      });
      return c.json({ attachment: row });
    },
  );

  // Download: stream nội dung file theo id
  app.get("/api/files/:id/download", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isFinite(id)) return c.json({ error: "id không hợp lệ" }, 400);
    const row = await q.getAttachment(id);
    if (!row) return c.json({ error: "Không tìm thấy file" }, 404);
    const fp = path.join(UPLOAD_DIR, row.storedName);
    if (!fs.existsSync(fp)) return c.json({ error: "File đã bị xoá khỏi đĩa" }, 404);
    const data = fs.readFileSync(fp);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": row.mime || "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
        "Content-Length": String(data.length),
      },
    });
  });

  // Xoá file (metadata + trên đĩa)
  app.delete("/api/files/:id", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isFinite(id)) return c.json({ error: "id không hợp lệ" }, 400);
    const row = await q.getAttachment(id);
    if (row) {
      const fp = path.join(UPLOAD_DIR, row.storedName);
      try {
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      } catch {
        /* noop */
      }
      await q.deleteAttachment(id);
    }
    return c.json({ ok: true });
  });
}
