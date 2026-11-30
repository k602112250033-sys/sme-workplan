import { useRef, useState } from "react";
import { FileUp, GitBranch, Loader2, Mail, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { ProposedAction } from "@/components/types";
import ActionReview from "@/components/ActionReview";
import { baseTopic, extractPdfText, parseEml } from "@/lib/emailFile";
import { useLang, type DictKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

async function readFileText(file: File): Promise<{ text: string; topic: string }> {
  if (/\.docx$/i.test(file.name)) {
    const mammoth = await import("mammoth/mammoth.browser");
    const buf = await file.arrayBuffer();
    const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
    return { text: value, topic: file.name.replace(/\.docx$/i, "") };
  }
  if (/\.pdf$/i.test(file.name)) {
    const text = await extractPdfText(file);
    return { text, topic: file.name.replace(/\.pdf$/i, "") };
  }
  if (/\.eml$/i.test(file.name)) {
    const raw = await file.text();
    const parsed = parseEml(raw);
    return { text: parsed.body, topic: baseTopic(parsed.subject) || file.name.replace(/\.eml$/i, "") };
  }
  return { text: await file.text(), topic: file.name.replace(/\.(txt|md)$/i, "") };
}

function aiErrorKey(err: unknown): DictKey {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("额度耗尽") || msg.includes("AiUnavailable")) return "tAiQuota";
  if (msg.includes("未注入") || msg.includes("重新部署")) return "tAiConfig";
  return "tAiBusy";
}

interface ProposedUpdate {
  actionId: number;
  code: string;
  action: string;
  note: string;
  selected: boolean;
}

export default function ImportPage() {
  const utils = trpc.useUtils();
  const { t } = useLang();
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [proposed, setProposed] = useState<ProposedAction[]>([]);
  const [proposedUpdates, setProposedUpdates] = useState<ProposedUpdate[]>([]);
  const [matchedTopic, setMatchedTopic] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [isEmail, setIsEmail] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const extractMut = trpc.ai.extractSmart.useMutation({
    onSuccess: (data) => {
      setProposed(data.items.map((x) => ({ ...x, selected: true })));
      setProposedUpdates(data.updates.map((u) => ({ ...u, selected: true })));
      setMatchedTopic(data.mode === "thread" ? data.matchedTopic : "");
      if (data.mode === "thread") {
        toast.success(t("tThreadMatched"));
        if (data.matchedTopic && data.matchedTopic !== source) setSource(data.matchedTopic);
      }
      const n = data.items.length + data.updates.length;
      if (n === 0) toast.info(t("tNoActions"));
    },
    onError: (e) => toast.error(t(aiErrorKey(e))),
  });

  const bulkMut = trpc.workplan.bulkCreate.useMutation({
    onError: () => toast.error(t("tBulkFail")),
  });
  const applyMut = trpc.workplan.applyUpdates.useMutation({
    onError: () => toast.error(t("tBulkFail")),
  });

  const handleFile = async (file: File) => {
    setReadingFile(true);
    setIsEmail(/\.eml$/i.test(file.name));
    try {
      const { text: content, topic } = await readFileText(file);
      setText(content.trim());
      if (topic) setSource(topic);
      toast.success(`${t("tFileOk")}: ${file.name}`);
    } catch {
      toast.error(t("tFileFail"));
    } finally {
      setReadingFile(false);
    }
  };

  const hasProposal = proposed.length > 0 || proposedUpdates.length > 0;

  const confirmAll = async (items: ProposedAction[]) => {
    setConfirming(true);
    try {
      const src = source.trim() || "Imported";
      let added = 0;
      let updated = 0;
      if (items.length > 0) {
        added = await bulkMut.mutateAsync({
          items: items.map((x) => ({
            source: src,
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
      }
      const chosenUpdates = proposedUpdates.filter((u) => u.selected);
      if (chosenUpdates.length > 0) {
        const r = await applyMut.mutateAsync({ updates: chosenUpdates.map((u) => ({ actionId: u.actionId, note: u.note })) });
        updated = r.applied;
      }
      utils.workplan.list.invalidate();
      setProposed([]);
      setProposedUpdates([]);
      setMatchedTopic("");
      setText("");
      toast.success(
        [added > 0 && `${added} ${t("tAddedN")}`, updated > 0 && `${updated} ${t("tUpdatedN")}`].filter(Boolean).join(" · ") || t("tSaved"),
      );
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="p-3 md:p-5 space-y-4 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold tracking-tight">{t("importTitle")}</h1>
        <p className="text-xs text-muted-foreground">{t("importSubtitle")}</p>
      </div>

      <div className="rounded-md border border-border bg-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <Label htmlFor="imp-source">{t("importSource")}</Label>
            <Input
              id="imp-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. PS SME_27 Nov / subject email…"
              className="min-h-11"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">{t("importSourceHint")}</p>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.docx,.eml,.pdf,text/plain,text/markdown,message/rfc822,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
            <Button variant="outline" className="min-h-11 w-full sm:w-auto" disabled={readingFile} onClick={() => fileRef.current?.click()}>
              {readingFile ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
              {t("uploadFile")}
            </Button>
            <p className="mt-1 text-[11px] text-muted-foreground">.txt .md .docx .eml .pdf</p>
          </div>
        </div>
        {isEmail && (
          <p className="flex items-center gap-1.5 rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-700">
            <Mail className="size-3.5" /> {t("emailDetected")}
          </p>
        )}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder={t("importPlaceholder")}
          className="text-sm leading-relaxed"
        />
        <div className="flex justify-end">
          <Button
            disabled={text.trim().length < 10 || extractMut.isPending}
            onClick={() => extractMut.mutate({ text, topic: baseTopic(source) })}
            className="min-h-11"
          >
            {extractMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {t("extractWithAi")}
          </Button>
        </div>
      </div>

      {hasProposal && (
        <div className="space-y-3">
          {matchedTopic && (
            <p className="flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
              <GitBranch className="size-3.5" /> {t("threadOf")}: {matchedTopic}
            </p>
          )}

          {proposedUpdates.length > 0 && (
            <div className="rounded-md border border-emerald-300 bg-card p-4">
              <p className="micro-label mb-2">{t("progressUpdates")}</p>
              <div className="space-y-2">
                {proposedUpdates.map((u, i) => (
                  <label key={u.actionId} className="flex items-start gap-2.5 rounded-md border border-border bg-background p-2.5">
                    <input
                      type="checkbox"
                      checked={u.selected}
                      onChange={(e) =>
                        setProposedUpdates(proposedUpdates.map((x, j) => (j === i ? { ...x, selected: e.target.checked } : x)))
                      }
                      className="mt-0.5 size-4 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-mono text-[11px] font-semibold text-primary">[{u.code}]</span>{" "}
                      <span className="text-xs font-medium">{u.action}</span>
                      <Textarea
                        value={u.note}
                        onChange={(e) =>
                          setProposedUpdates(proposedUpdates.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))
                        }
                        rows={2}
                        className="mt-1 text-xs"
                      />
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">{t("progressUpdatesHint")}</p>
            </div>
          )}

          {proposed.length > 0 && (
            <div className="rounded-md border border-primary/40 bg-card p-4">
              <ActionReview
                items={proposed}
                onChange={setProposed}
                confirming={confirming || bulkMut.isPending || applyMut.isPending}
                onConfirm={confirmAll}
              />
            </div>
          )}

          {proposed.length === 0 && proposedUpdates.length > 0 && (
            <div className="flex justify-end">
              <Button
                disabled={confirming || applyMut.isPending || !proposedUpdates.some((u) => u.selected)}
                onClick={() => void confirmAll([])}
                className="min-h-11"
              >
                {confirming || applyMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("confirm")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
