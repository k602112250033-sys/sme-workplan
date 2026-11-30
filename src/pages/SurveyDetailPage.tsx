import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Loader2, Mic, Sparkles, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { Survey } from "@/components/types";
import { useSpeechRecognition, isSpeechSupported } from "@/hooks/useSpeechRecognition";
import { useMicLevel } from "@/hooks/useMicLevel";
import { normalizeTranscript } from "@contracts/speechFix";
import TranslatedMarkdown from "@/components/TranslatedMarkdown";
import { syncSurveyToOneDrive } from "@/lib/onedrive";
import { fmtVi } from "@/lib/weeks";
import { useLang, type DictKey } from "@/lib/i18n";
import { DEFAULT_SURVEY_TEMPLATE } from "@/lib/surveyTemplate";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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

export default function SurveyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const surveyId = Number(id);
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const { t } = useLang();

  const surveyQuery = trpc.survey.byId.useQuery({ id: surveyId }, { enabled: Number.isFinite(surveyId) });
  const survey = surveyQuery.data as Survey | null | undefined;

  const [transcript, setTranscript] = useState("");
  const [notes, setNotes] = useState("");
  const [template, setTemplate] = useState(DEFAULT_SURVEY_TEMPLATE);
  const [lang, setLang] = useState<"vi-VN" | "en-US">("vi-VN");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [aiFixing, setAiFixing] = useState(false);

  useEffect(() => {
    if (survey) {
      setTranscript(survey.transcript ?? "");
      setNotes(survey.notes ?? "");
      setLang((survey.language as "vi-VN" | "en-US") ?? "vi-VN");
      setDirty(false);
    }
  }, [survey?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const speech = useSpeechRecognition(lang);
  const mic = useMicLevel();
  const supported = isSpeechSupported();

  const transcriptRef = useRef("");
  const pendingRef = useRef<string[]>([]);
  const correctingRef = useRef(false);
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const flushCorrection = useCallback(async () => {
    if (correctingRef.current) return;
    const raw = pendingRef.current.join(" ").trim();
    if (!raw) return;
    pendingRef.current = [];
    correctingRef.current = true;
    setAiFixing(true);
    let out = raw;
    try {
      const res = await utils.client.meeting.correctTranscript.mutate({ text: raw, context: transcriptRef.current.slice(-1500) });
      out = (res.corrected ?? raw).trim() || raw;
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
      const fixed = normalizeTranscript(finalText).trim();
      if (!fixed) return;
      pendingRef.current.push(fixed);
      void flushCorrection();
    },
    [flushCorrection],
  );

  const updateMut = trpc.survey.update.useMutation({
    onSuccess: () => {
      utils.survey.byId.invalidate({ id: surveyId });
      utils.survey.list.invalidate();
    },
  });
  const summarizeMut = trpc.survey.summarize.useMutation({
    onSuccess: (data) => {
      utils.survey.byId.invalidate({ id: surveyId });
      utils.survey.list.invalidate();
      toast.success(t("tSummaryReady"));
      if (survey) syncSurveyToOneDrive({ ...survey, transcript, notes, summary: data.summary });
    },
    onError: (e) => toast.error(t(aiErrorKey(e))),
  });
  const deleteMut = trpc.survey.remove.useMutation({
    onSuccess: () => {
      toast.success(t("tSurveyDeleted"));
      navigate("/surveys");
    },
  });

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

  if (surveyQuery.isLoading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!survey) {
    return (
      <div className="p-5">
        <p className="text-sm">{t("surveyNotFound")}</p>
        <Button variant="link" onClick={() => navigate("/surveys")}>← {t("backToSurveys")}</Button>
      </div>
    );
  }

  const saveAll = () => {
    updateMut.mutate(
      { id: surveyId, patch: { transcript, notes, language: lang } },
      { onSuccess: () => {
        setDirty(false);
        toast.success(t("tSaved"));
        if (survey) syncSurveyToOneDrive({ ...survey, transcript, notes });
      } },
    );
  };

  const busy = summarizeMut.isPending;

  return (
    <div className="p-3 md:p-5 space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/surveys" className="grid size-11 md:size-9 place-items-center rounded-md border border-border bg-card hover:bg-accent" aria-label={t("backToSurveys")}>
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{survey.customerName || t("unnamedCustomer")}</h1>
          <p className="text-xs text-muted-foreground font-mono">
            {survey.mst ? `MST ${survey.mst} · ` : ""}{survey.persona} · {survey.objective} · {fmtVi(survey.surveyDate)}
          </p>
        </div>
        <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" /> {t("delete")}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* LEFT: recorder + template + transcript + notes */}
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
              <div className="mt-3 flex items-center gap-3 flex-wrap">
                {speech.recording ? (
                  <Button variant="destructive" className="min-h-11" onClick={() => { speech.stop(); mic.stop(); void flushCorrection(); }}>
                    <Square className="size-4" /> {t("stopRec")}
                  </Button>
                ) : (
                  <Button className="min-h-11" onClick={() => { void mic.start(); speech.start(queueFinal); }}>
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
              <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">{t("speechUnsupported")}</p>
            )}
            {speech.error === "mic-denied" && <p className="mt-2 text-xs text-destructive">{t("micDenied")}</p>}
            {speech.recording && mic.active && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-3.5 flex-1 items-end gap-0.5 overflow-hidden rounded-sm bg-secondary p-0.5">
                    {Array.from({ length: 24 }, (_, i) => {
                      const on = mic.level * 24 > i;
                      return (
                        <span key={i} className={`w-full rounded-[1px] transition-all duration-100 ${on ? (i >= 18 ? "bg-destructive" : "bg-emerald-500") : "bg-border"}`} style={{ height: `${35 + (i % 3) * 20}%` }} />
                      );
                    })}
                  </div>
                  <span className="w-10 text-right font-mono text-[10px] text-muted-foreground">{Math.round(mic.level * 100)}%</span>
                </div>
                {mic.lowSignal && <p className="text-xs font-medium text-amber-600">{t("micLowWarn")}</p>}
              </div>
            )}
            {speech.interim && <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm italic text-muted-foreground">…{speech.interim}</p>}
          </div>

          {/* template linh hoạt */}
          <div className="rounded-md border border-border bg-card p-4">
            <h2 className="micro-label">{t("templateTitle")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("templateHint")}</p>
            <Textarea value={template} onChange={(e) => setTemplate(e.target.value)} rows={9} className="mt-2 font-mono text-[12px] leading-relaxed" />
          </div>

          {/* notes */}
          <div className="rounded-md border border-border bg-card p-4">
            <h2 className="micro-label">{t("notesTitle")}</h2>
            <Textarea value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} placeholder={t("notesPlaceholder")} className="mt-2 min-h-24 text-sm" />
          </div>

          {/* transcript */}
          <div className="rounded-md border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="micro-label">{t("transcript")}</h2>
              <Button size="sm" variant={dirty ? "default" : "outline"} disabled={updateMut.isPending || !dirty} onClick={saveAll}>
                {updateMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("save")}
              </Button>
            </div>
            <Textarea value={transcript} onChange={(e) => { setTranscript(e.target.value); setDirty(true); }} rows={10} placeholder={t("transcriptPlaceholder")} className="mt-2 text-sm leading-relaxed" />
            <div className="mt-3">
              <Button
                size="sm"
                disabled={busy || (!transcript.trim() && !notes.trim())}
                onClick={() => {
                  if (dirty) updateMut.mutate({ id: surveyId, patch: { transcript, notes, language: lang } });
                  summarizeMut.mutate({ id: surveyId, template });
                }}
              >
                {summarizeMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {t("summarizeSurvey")}
              </Button>
            </div>
          </div>
        </section>

        {/* RIGHT: summary */}
        <section className="space-y-3 lg:sticky lg:top-4">
          <div className="rounded-md border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="micro-label">{t("surveySummary")}</h2>
            </div>
            <div className="mt-2 min-h-40">
              {summarizeMut.isPending ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> {t("summarizing")}
                </p>
              ) : survey.summary ? (
                <TranslatedMarkdown
                  text={survey.summary}
                  sourceLang={lang === "en-US" ? "en" : "vi"}
                  translate={(target) =>
                    utils.client.survey.translateSummary.mutate({ id: surveyId, target }).then((r) => r.summary)
                  }
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t("noSummary")}</p>
              )}
            </div>
          </div>
        </section>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteSurveyTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteSurveyDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteMut.mutate({ id: surveyId })}>
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
