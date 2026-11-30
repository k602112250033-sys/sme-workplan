import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ExternalLink, FileText, Link2, Loader2, Paperclip, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { ActionWithNotes } from "./types";
import { fmtShort } from "@/lib/weeks";
import { useLang, pickLang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Panel chi tiết action kiểu Notion: phần trên là thông tin + ghi chú + file đính kèm,
// phần dưới là dòng tiến độ (weekly notes) đã nhập theo thời gian.

interface Attachment {
  id: number;
  actionId: number;
  filename: string;
  storedName: string;
  mime: string;
  size: number;
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export default function ActionDetailPanel({
  action,
  readOnly,
  onClose,
  onEdit,
}: {
  action: ActionWithNotes | null;
  readOnly?: boolean;
  onClose: () => void;
  onEdit?: (a: ActionWithNotes) => void;
}) {
  const { t, lang } = useLang();
  const utils = trpc.useUtils();
  const [linkDraft, setLinkDraft] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const attQuery = trpc.attachment.listFor.useQuery(
    { actionId: action?.id ?? 0 },
    { enabled: !!action },
  );
  const attachments = (attQuery.data ?? []) as Attachment[];

  const updateMut = trpc.workplan.update.useMutation({
    onSuccess: () => {
      utils.workplan.list.invalidate();
    },
  });

  useEffect(() => {
    setLinkDraft(action?.link ?? "");
  }, [action?.id, action?.link]);

  const progress = useMemo(() => {
    if (!action) return [];
    return Object.entries(action.weeklyNotes)
      .map(([week, note]) => ({ week, ...note }))
      .sort((a, b) => (a.week < b.week ? 1 : -1)); // mới nhất trước
  }, [action]);

  if (!action) return null;

  const title = pickLang(lang, action.action, action.actionVi, action.actionEn);
  const detail = pickLang(lang, action.detail, action.detailVi, action.detailEn);

  const saveLink = async () => {
    setSavingLink(true);
    await updateMut.mutateAsync({ id: action.id, patch: { link: linkDraft.trim() || null } });
    setSavingLink(false);
    toast.success(t("tActionSaved"));
  };

  const uploadFile = async (f: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch(`/api/files/upload?actionId=${action.id}`, { method: "POST", body: form });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error || "Upload thất bại");
      }
      await utils.attachment.listFor.invalidate({ actionId: action.id });
      await utils.attachment.counts.invalidate();
      toast.success(t("tFileUploaded"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("tFileUploadFail"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const deleteFile = async (id: number) => {
    try {
      await fetch(`/api/files/${id}`, { method: "DELETE" });
      await utils.attachment.listFor.invalidate({ actionId: action.id });
      await utils.attachment.counts.invalidate();
      toast.success(t("tFileDeleted"));
    } catch {
      toast.error(t("tFileDeleteFail"));
    }
  };

  return (
    <>
      {/* backdrop */}
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      {/* panel */}
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-border bg-background shadow-2xl">
        <div className="flex items-start gap-2 border-b border-border p-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-semibold text-primary">{action.code}</p>
            <h2 className="mt-0.5 text-base font-bold leading-snug tracking-tight">{title}</h2>
          </div>
          {!readOnly && onEdit && (
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => onEdit(action)}>
              {t("edit")}
            </Button>
          )}
          <button
            type="button"
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {/* meta */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {[
              [t("fStatus"), action.status],
              ["PIC", action.pic ?? "—"],
              [t("fStart"), fmtShort(action.startDate)],
              [t("fEnd"), fmtShort(action.endDate)],
              [t("fProduct"), action.product ?? "—"],
              [t("fSection"), action.source ?? "—"],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <p className="micro-label">{k}</p>
                <p className="mt-0.5 text-[13px]">{v}</p>
              </div>
            ))}
          </div>

          {detail ? (
            <div>
              <p className="micro-label">{t("fDetail")}</p>
              <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">{detail}</p>
            </div>
          ) : null}

          {/* link */}
          <div>
            <p className="micro-label flex items-center gap-1"><Link2 className="size-3" /> {t("attachedLink")}</p>
            {readOnly ? (
              action.link ? (
                <a href={action.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
                  <ExternalLink className="size-3.5" /> {action.link}
                </a>
              ) : (
                <p className="mt-1 text-[13px] text-muted-foreground">—</p>
              )
            ) : (
              <div className="mt-1 flex gap-2">
                <Input
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https://…"
                  className="h-9 text-[13px]"
                />
                <Button size="sm" variant="outline" className="shrink-0 h-9" disabled={savingLink || linkDraft === (action.link ?? "")} onClick={saveLink}>
                  {savingLink ? <Loader2 className="size-4 animate-spin" /> : t("save")}
                </Button>
              </div>
            )}
          </div>

          {/* attachments */}
          <div>
            <div className="flex items-center justify-between">
              <p className="micro-label flex items-center gap-1"><Paperclip className="size-3" /> {t("attachments")}</p>
              {!readOnly && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadFile(f);
                    }}
                  />
                  <Button size="sm" variant="outline" className="h-8" disabled={uploading} onClick={() => fileRef.current?.click()}>
                    {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-3.5" />}
                    {t("uploadFile2")}
                  </Button>
                </>
              )}
            </div>
            {attachments.length === 0 ? (
              <p className="mt-1.5 text-[13px] text-muted-foreground">{t("noAttachments")}</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {attachments.map((f) => (
                  <li key={f.id} className="group flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{f.filename}</p>
                      <p className="text-[11px] text-muted-foreground">{fmtSize(f.size)}</p>
                    </div>
                    <a
                      href={`/api/files/${f.id}/download`}
                      className="grid size-8 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label="Download"
                    >
                      <Download className="size-4" />
                    </a>
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label="Delete file"
                        className="grid size-8 shrink-0 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => void deleteFile(f.id)}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* progress timeline */}
          <div>
            <p className="micro-label">{t("progressHistory")}</p>
            {progress.length === 0 ? (
              <p className="mt-1.5 text-[13px] text-muted-foreground">{t("noProgress")}</p>
            ) : (
              <ol className="mt-2 space-y-2 border-l border-border pl-3">
                {progress.map((p) => (
                  <li key={p.week} className="relative">
                    <span className="absolute -left-[17px] top-1.5 size-2 rounded-full bg-primary" />
                    <p className="font-mono text-[11px] font-semibold text-muted-foreground">{fmtShort(p.week)}</p>
                    <p
                      className={cn(
                        "mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed",
                        p.bold && "font-semibold",
                        p.color === "red" ? "text-red-600" : "text-foreground/90",
                      )}
                    >
                      {p.text}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
