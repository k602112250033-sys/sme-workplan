import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  Link2,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { Meeting, ProposedAction } from "@/components/types";
import { useSpeechRecognition, isSpeechSupported } from "@/hooks/useSpeechRecognition";
import { useMicLevel } from "@/hooks/useMicLevel";
import Markdown from "@/components/Markdown";
import TranslatedMarkdown from "@/components/TranslatedMarkdown";
import { syncMeetingToOneDrive } from "@/lib/onedrive";
import ActionReview from "@/components/ActionReview";
import { fmtVi } from "@/lib/weeks";
import { normalizeTranscript } from "@contracts/speechFix";
import { useLang, type DictKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function aiErrorKey(err: unknown): DictKey {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("额度耗尽") || msg.includes("AiUnavailable")) return "tAiQuota";
  if (msg.includes("未注入") || msg.includes("重新部署")) return "tAiConfig";
  return "tAiBusy";
}

export default function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const meetingId = Number(id);
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const { t } = useLang();

  const meetingQuery = trpc.meeting.byId.useQuery({ id: meetingId }, { enabled: Number.isFinite(meetingId) });
  const meeting = meetingQuery.data as Meeting | null | undefined;

  const [transcript, setTranscript] = useState("");
  const [notes, setNotes] = useState("");
  const [dirty, setDirty] = useState(false);
  const [lang, setLang] = useState<"vi-VN" | "en-US">("vi-VN");
  const [proposed, setProposed] = useState<ProposedAction[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (meeting) {
      setTranscript(meeting.transcript ?? "");
      setNotes(meeting.notes ?? "");
      setLang((meeting.language as "vi-VN" | "en-US") ?? "vi-VN");
      setDirty(false);
    }
  }, [meeting?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const speech = useSpeechRecognition(lang);
  const mic = useMicLevel();
  const supported = isSpeechSupported();

  // ---- STT post-correction theo ngữ cảnh (cơ chế của AI meeting notes kiểu Notion) ----
  // Engine trình duyệt chỉ nghe từng cụm ngắn nên hay sai từ. Mỗi cụm final được
  // xếp hàng, gửi lên server để LLM sửa theo ngữ cảnh câu + glossary nghiệp vụ rồi
  // mới nối vào transcript. Lỗi mạng/quota → dùng bản thô, không bao giờ mất nội dung.
  const transcriptRef = useRef("");
  const pendingRef = useRef<string[]>([]);
  const correctingRef = useRef(false);
  const lastCallAtRef = useRef(0);
  const prevFixRef = useRef("");
  const stableCountRef = useRef(0);
  const [aiFixing, setAiFixing] = useState(false);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const flushCorrection = useCallback(async () => {
    if (correctingRef.current) return;
    const raw = pendingRef.current.join(" ").trim();
    if (!raw) return;

    // Văn nói thay đổi liên tục: nếu đoạn giống hệt lần sửa trước ≥2 lần thì coi là
    // vùng ổn định và bỏ qua — tránh gọi LLM lặp lại trên cùng một đoạn.
    if (raw === prevFixRef.current) {
      stableCountRef.current += 1;
      if (stableCountRef.current >= 2) {
        pendingRef.current = [];
        setTranscript((t0) => (t0 ? t0.replace(/\s+$/, "") + " " + raw : raw));
        setDirty(true);
        return;
      }
    } else {
      stableCountRef.current = 0;
    }

    // Nhịp tối đa ~1 lần/3s để không dội request (văn nói ra chữ rất nhanh).
    const wait = 3000 - (Date.now() - lastCallAtRef.current);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (pendingRef.current.join(" ").trim() !== raw) {
      // Trong lúc chờ đã có thêm cụm mới — gộp lại và chạy lượt sau.
      void flushCorrection();
      return;
    }

    pendingRef.current = [];
    correctingRef.current = true;
    setAiFixing(true);
    let out = raw;
    try {
      lastCallAtRef.current = Date.now();
      const res = await utils.client.meeting.correctTranscript.mutate({
        text: raw,
        context: transcriptRef.current.slice(-1500),
      });
      out = (res.corrected ?? raw).trim() || raw;
      prevFixRef.current = raw;
    } catch {
      out = raw;
    } finally {
      correctingRef.current = false;
      setAiFixing(false);
    }
    setTranscript((t0) => (t0 ? t0.replace(/\s+$/, "") + " " + out : out));
    setDirty(true);
    if (pendingRef.current.length) void flushCorrection();
  }, [utils]);

  const queueFinal = useCallback(
    (finalText: string) => {
      // Sửa nhanh tại chỗ trước (từ viết tắt phiên âm), phần còn lại LLM xử lý theo ngữ cảnh
      const fixed = normalizeTranscript(finalText).trim();
      if (!fixed) return;
      pendingRef.current.push(fixed);
      void flushCorrection();
    },
    [flushCorrection],
  );

  // Watchdog: mic vẫn thu được tiếng nói liên tục nhưng engine >7s không trả kết quả
  // (= engine "chết lặng", nguyên nhân chính của nghe ngắt quãng) → khởi động lại.
  // lastResultAt được đặt = lúc bấm ghi nên không kick ngay khi engine mới khởi động.
  useEffect(() => {
    if (!speech.recording) return;
    let lastKick = 0;
    const iv = setInterval(() => {
      const now = Date.now();
      const speaking = now - (mic.lastLoudAt.current || 0) < 3000;
      const stalled = now - (speech.lastResultAt.current || now) > 7000;
      if (speaking && stalled && now - lastKick > 8000) {
        lastKick = now;
        speech.kick();
      }
    }, 2000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.recording]);

  const updateMut = trpc.meeting.update.useMutation({
    onSuccess: () => {
      utils.meeting.byId.invalidate({ id: meetingId });
      utils.meeting.list.invalidate();
    },
  });
  const genMomMut = trpc.meeting.generateMom.useMutation({
    onSuccess: (data) => {
      utils.meeting.byId.invalidate({ id: meetingId });
      toast.success(t("tMomReady"));
      if (meeting) syncMeetingToOneDrive({ ...meeting, transcript, notes, momVi: data.mom });
    },
    onError: (e) => toast.error(t(aiErrorKey(e))),
  });
  const extractMut = trpc.meeting.extractActions.useMutation({
    onSuccess: ({ items }) => {
      setProposed(items.map((x) => ({ ...x, selected: true })));
      if (items.length === 0) toast.info(t("tNoActions"));
      else toast.success(`${items.length} ${t("tExtracted")}`);
    },
    onError: (e) => toast.error(t(aiErrorKey(e))),
  });
  const bulkMut = trpc.workplan.bulkCreate.useMutation({
    onSuccess: (n) => {
      utils.workplan.list.invalidate();
      setProposed([]);
      toast.success(`${n} ${t("tAddedN")}`);
    },
    onError: () => toast.error(t("tBulkFail")),
  });
  const shareMut = trpc.share.create.useMutation({
    onSuccess: ({ token }) => {
      setShareUrl(`${window.location.origin}/share/${token}`);
      setShareOpen(true);
      setCopied(false);
    },
    onError: () => toast.error(t("tShareFail")),
  });
  const deleteMut = trpc.meeting.remove.useMutation({
    onSuccess: () => {
      toast.success(t("tMeetingDeleted"));
      navigate("/meetings");
    },
  });

  const mom = (lang === "en-US" ? meeting?.momEn : meeting?.momVi) || meeting?.momVi || meeting?.momEn || "";
  const busy = genMomMut.isPending || extractMut.isPending;

  if (meetingQuery.isLoading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!meeting) {
    return (
      <div className="p-5">
        <p className="text-sm">{t("meetingNotFound")}</p>
        <Button variant="link" onClick={() => navigate("/meetings")}>
          ← {t("backToList")}
        </Button>
      </div>
    );
  }

  const saveTranscript = () => {
    updateMut.mutate(
      { id: meetingId, patch: { transcript, notes, language: lang } },
      { onSuccess: () => {
        setDirty(false);
        toast.success(t("tTranscriptSaved"));
        if (meeting) syncMeetingToOneDrive({ ...meeting, transcript, notes });
      } },
    );
  };

  const downloadMom = () => {
    const blob = new Blob([mom], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `MoM_${meeting.title.replace(/[^\w-]+/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="p-3 md:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/meetings"
          className="grid size-11 md:size-9 place-items-center rounded-md border border-border bg-card hover:bg-accent"
          aria-label={t("backToList")}
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{meeting.title}</h1>
          <p className="text-xs text-muted-foreground font-mono">
            {fmtVi(meeting.meetingDate)} · {meeting.language === "vi-VN" ? "Tiếng Việt" : "English"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 md:min-h-9"
          disabled={shareMut.isPending}
          onClick={() => shareMut.mutate({ kind: "meeting", meetingId })}
        >
          {shareMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
          {t("shareMom")}
        </Button>
        <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" /> {t("delete")}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* LEFT: recorder + transcript */}
        <section className="space-y-3">
          <div className="rounded-md border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="micro-label">{t("recorderTitle")}</h2>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as "vi-VN" | "en-US")}
                disabled={speech.recording}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t("recLang")}
              >
                <option value="vi-VN">{t("recVi")}</option>
                <option value="en-US">{t("recEn")}</option>
              </select>
            </div>

            {supported ? (
              <div className="mt-3 flex items-center gap-3">
                {speech.recording ? (
                  <Button
                    variant="destructive"
                    className="min-h-11"
                    onClick={() => {
                      speech.stop();
                      mic.stop();
                      void flushCorrection();
                    }}
                  >
                    <Square className="size-4" /> {t("stopRec")}
                  </Button>
                ) : (
                  <Button
                    className="min-h-11"
                    onClick={() => {
                      void mic.start();
                      speech.start(queueFinal);
                    }}
                  >
                    <Mic className="size-4" /> {t("startRec")}
                  </Button>
                )}
                {speech.recording && aiFixing && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Sparkles className="size-3.5 animate-pulse text-primary" />
                    {t("aiFixing")}
                  </span>
                )}
                {speech.recording && (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-destructive">
                    <span className="relative flex size-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-60" />
                      <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
                    </span>
                    {t("recording")}
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
                {t("speechUnsupported")}
              </p>
            )}
            {speech.error === "mic-denied" && (
              <p className="mt-2 text-xs text-destructive">{t("micDenied")}</p>
            )}
            {speech.recording && mic.active && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-3.5 flex-1 items-end gap-0.5 overflow-hidden rounded-sm bg-secondary p-0.5">
                    {Array.from({ length: 24 }, (_, i) => {
                      const on = mic.level * 24 > i;
                      const hot = i >= 18;
                      return (
                        <span
                          key={i}
                          className={`w-full rounded-[1px] transition-all duration-100 ${
                            on ? (hot ? "bg-destructive" : "bg-emerald-500") : "bg-border"
                          }`}
                          style={{ height: `${35 + (i % 3) * 20}%` }}
                        />
                      );
                    })}
                  </div>
                  <span className="w-10 text-right font-mono text-[10px] text-muted-foreground">
                    {Math.round(mic.level * 100)}%
                  </span>
                </div>
                {mic.lowSignal && (
                  <p className="text-xs font-medium text-amber-600">{t("micLowWarn")}</p>
                )}
              </div>
            )}
            {speech.interim && (
              <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm italic text-muted-foreground">…{speech.interim}</p>
            )}
          </div>

          {/* Ghi chú tay của thư ký — AI ưu tiên nguồn này khi tạo MoM (kiểu Notion AI notes) */}
          <div className="rounded-md border border-border bg-card p-4">
            <h2 className="micro-label">{t("notesTitle")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("notesHint")}</p>
            <Textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setDirty(true);
              }}
              placeholder={t("notesPlaceholder")}
              className="mt-2 min-h-28 text-sm"
            />
          </div>

          <div className="rounded-md border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="micro-label">{t("transcript")}</h2>
              <Button size="sm" variant={dirty ? "default" : "outline"} disabled={updateMut.isPending || !dirty} onClick={saveTranscript}>
                {updateMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("saveTranscript")}
              </Button>
            </div>
            <Textarea
              value={transcript}
              onChange={(e) => {
                setTranscript(e.target.value);
                setDirty(true);
              }}
              rows={14}
              placeholder={t("transcriptPlaceholder")}
              className="mt-2 text-sm leading-relaxed"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy || (!transcript.trim() && !notes.trim())}
                onClick={() => {
                  if (dirty) updateMut.mutate({ id: meetingId, patch: { transcript, notes, language: lang } });
                  genMomMut.mutate({ id: meetingId });
                }}
              >
                {genMomMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {t("generateMom")}
              </Button>
            </div>
          </div>
        </section>

        {/* RIGHT: MoM (bilingual, one document) */}
        <section className="rounded-md border border-border bg-card p-4 lg:sticky lg:top-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="micro-label">{t("momTitle")}</h2>
            {mom && (
              <Button size="sm" variant="ghost" className="h-8 px-2" onClick={downloadMom} aria-label={t("downloadMom")}>
                <Download className="size-3.5" />
              </Button>
            )}
          </div>

          <div className="mt-3 min-h-40">
            {genMomMut.isPending && !mom ? (
              <div className="grid place-items-center py-16 text-sm text-muted-foreground">
                <Loader2 className="mb-2 size-5 animate-spin" />
                {t("momWriting")}
              </div>
            ) : mom ? (
              <TranslatedMarkdown
                text={mom}
                sourceLang={lang === "en-US" ? "en" : "vi"}
                translate={(target) =>
                  utils.client.meeting.translate.mutate({ id: meetingId, target }).then((r) => r.mom)
                }
              />
            ) : (
              <div className="grid place-items-center rounded-md border border-dashed border-border py-16 text-center">
                <div>
                  <FileText className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-2 max-w-xs text-sm text-muted-foreground">{t("momEmpty")}</p>
                </div>
              </div>
            )}
          </div>

          {mom && (
            <div className="mt-4 border-t border-border pt-3">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => extractMut.mutate({ id: meetingId })}>
                {extractMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {t("extractActions")}
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* Extracted actions review */}
      {proposed.length > 0 && (
        <section className="rounded-md border border-primary/40 bg-card p-4">
          <ActionReview
            items={proposed}
            onChange={setProposed}
            confirming={confirming || bulkMut.isPending}
            onConfirm={async (items) => {
              setConfirming(true);
              try {
                await bulkMut.mutateAsync({
                  items: items.map((x) => ({
                    meetingId,
                    source: meeting.title,
                    action: x.actionEn,
                    actionEn: x.actionEn,
                    actionVi: x.actionVi,
                    detailEn: x.detailEn,
                    detailVi: x.detailVi,
                    pic: x.pic,
                    startDate: x.startDate,
                    endDate: x.endDate,
                    product: x.product,
                    goal: x.goal,
                    persona: x.persona,
                    status: x.status,
                  })),
                });
              } finally {
                setConfirming(false);
              }
            }}
          />
        </section>
      )}

      {/* Share dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="size-4 text-primary" /> {t("shareMomTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input readOnly value={shareUrl} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button
              variant="outline"
              className="shrink-0 min-h-11"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(shareUrl);
                } catch {
                  /* fallback */
                }
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
              {copied ? t("copied") : t("copy")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteMeetingTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              “{meeting.title}” — {t("deleteMeetingDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteMut.mutate({ id: meetingId })}>
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
