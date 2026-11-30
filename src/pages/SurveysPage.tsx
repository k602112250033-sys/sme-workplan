import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ClipboardList, LayoutGrid, List, Loader2, Plus, Settings2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { Survey } from "@/components/types";
import { fmtVi } from "@/lib/weeks";
import { useLang } from "@/lib/i18n";
import TranslatedMarkdown from "@/components/TranslatedMarkdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Objective = { id: number; name: string };

function SurveyCard({ s }: { s: Survey }) {
  const { t } = useLang();
  return (
    <Link
      to={`/surveys/${s.id}`}
      className="rounded-md border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/40"
    >
      <p className="truncate text-sm font-semibold">{s.customerName || t("unnamedCustomer")}</p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
        {s.mst ? `MST: ${s.mst} · ` : ""}{s.industry || "—"}
      </p>
      <div className="mt-1.5 flex items-center justify-between">
        <span className="font-mono text-[10px] text-muted-foreground">{fmtVi(s.surveyDate)}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${s.summary ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {s.summary ? t("summarized") : t("notSummarized")}
        </span>
      </div>
    </Link>
  );
}

// Danh sách phiếu khảo sát KH: view nhóm theo Chân dung KH → Mục tiêu, hoặc view chung (tất cả).
export default function SurveysPage() {
  const { t } = useLang();
  const utils = trpc.useUtils();
  const listQuery = trpc.survey.list.useQuery();
  const objectivesQuery = trpc.surveyObjective.list.useQuery();
  const [open, setOpen] = useState(false);
  const [objOpen, setObjOpen] = useState(false);
  const [view, setView] = useState<"grouped" | "all" | "insights">("grouped");
  const [newObjective, setNewObjective] = useState("");
  const [insights, setInsights] = useState("");
  const [form, setForm] = useState({
    customerName: "",
    mst: "",
    industry: "",
    persona: "",
    objective: "",
  });

  const objectives = (objectivesQuery.data ?? []) as Objective[];

  const createMut = trpc.survey.create.useMutation({
    onSuccess: (_data, vars) => {
      // Mục tiêu gõ tay mới → tự lưu vào danh mục gợi ý
      const obj = vars.objective.trim();
      if (obj && !objectives.some((o) => o.name.toLowerCase() === obj.toLowerCase())) {
        objectiveCreateMut.mutate({ name: obj });
      }
      utils.survey.list.invalidate();
      setOpen(false);
      setForm({ customerName: "", mst: "", industry: "", persona: "", objective: "" });
      toast.success(t("tSurveyCreated"));
    },
  });

  const objectiveCreateMut = trpc.surveyObjective.create.useMutation({
    onSuccess: () => {
      utils.surveyObjective.list.invalidate();
      setNewObjective("");
    },
  });

  const objectiveDeleteMut = trpc.surveyObjective.remove.useMutation({
    onSuccess: () => utils.surveyObjective.list.invalidate(),
  });

  const insightsQuery = trpc.survey.getInsights.useQuery();
  const insightsMut = trpc.survey.insights.useMutation({
    onSuccess: (data) => {
      setInsights(data.insights);
      utils.survey.getInsights.invalidate();
      toast.success(t("tInsightReady"));
    },
    onError: (err) => toast.error(err.message || t("tInsightFail")),
  });

  const surveys = (listQuery.data ?? []) as Survey[];

  const groups = useMemo(() => {
    const byPersona = new Map<string, Map<string, Survey[]>>();
    for (const s of surveys) {
      const persona = s.persona?.trim() || t("noPersona");
      const objective = s.objective?.trim() || t("noObjective");
      if (!byPersona.has(persona)) byPersona.set(persona, new Map());
      const m = byPersona.get(persona)!;
      if (!m.has(objective)) m.set(objective, []);
      m.get(objective)!.push(s);
    }
    return [...byPersona.entries()].map(([persona, objs]) => ({
      persona,
      objectives: [...objs.entries()].map(([objective, items]) => ({ objective, items })),
    }));
  }, [surveys, t]);

  const allSorted = useMemo(
    () => [...surveys].sort((a, b) => (b.surveyDate || "").localeCompare(a.surveyDate || "") || b.id - a.id),
    [surveys],
  );

  const cachedInsights = insights ?? ((insightsQuery.data?.content ?? "") as string);

  const stats = useMemo(() => {
    const count = (key: (s: Survey) => string) => {
      const m = new Map<string, number>();
      for (const s of surveys) {
        const v = key(s).trim();
        if (v) m.set(v, (m.get(v) ?? 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    return {
      total: surveys.length,
      summarized: surveys.filter((s) => (s.summary ?? "").trim()).length,
      personas: count((s) => s.persona ?? ""),
      objectives: count((s) => s.objective ?? ""),
      industries: count((s) => s.industry ?? ""),
    };
  }, [surveys]);

  return (
    <div className="p-3 md:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight">{t("surveysTitle")}</h1>
          <p className="text-xs text-muted-foreground">{t("surveysSubtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border bg-card p-0.5">
            <button
              onClick={() => setView("grouped")}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${view === "grouped" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <LayoutGrid className="size-3.5" /> {t("viewGrouped")}
            </button>
            <button
              onClick={() => setView("all")}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${view === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <List className="size-3.5" /> {t("viewAll")}
            </button>
            <button
              onClick={() => setView("insights")}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${view === "insights" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Sparkles className="size-3.5" /> {t("viewInsights")}
            </button>
          </div>
          <Button size="sm" variant="outline" className="min-h-11 md:min-h-9" onClick={() => setObjOpen(true)}>
            <Settings2 className="size-4" /> {t("manageObjectives")}
          </Button>
          <Button size="sm" className="min-h-11 md:min-h-9" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> {t("newSurvey")}
          </Button>
        </div>
      </div>

      {listQuery.isLoading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : surveys.length === 0 ? (
        <div className="grid place-items-center rounded-md border border-dashed border-border py-16 text-center">
          <div>
            <ClipboardList className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-2 text-sm text-muted-foreground">{t("noSurveys")}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("noSurveysHint")}</p>
          </div>
        </div>
      ) : view === "insights" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-md border border-border bg-card p-3">
              <p className="text-2xl font-bold text-primary">{stats.total}</p>
              <p className="text-[11px] text-muted-foreground">{t("statSurveys")}</p>
            </div>
            <div className="rounded-md border border-border bg-card p-3">
              <p className="text-2xl font-bold text-emerald-600">{stats.summarized}</p>
              <p className="text-[11px] text-muted-foreground">{t("statSummarized")}</p>
            </div>
            <div className="rounded-md border border-border bg-card p-3">
              <p className="text-2xl font-bold">{stats.personas.length}</p>
              <p className="text-[11px] text-muted-foreground">{t("statPersonas")}</p>
            </div>
            <div className="rounded-md border border-border bg-card p-3">
              <p className="text-2xl font-bold">{stats.industries.length}</p>
              <p className="text-[11px] text-muted-foreground">{t("statIndustries")}</p>
            </div>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            {([
              [t("byPersona"), stats.personas],
              [t("byObjective"), stats.objectives],
              [t("byIndustry"), stats.industries],
            ] as [string, [string, number][]][]).map(([title, rows]) => (
              <div key={title} className="rounded-md border border-border bg-card p-3">
                <p className="micro-label">{title}</p>
                <div className="mt-2 space-y-1.5">
                  {rows.length === 0 && <p className="text-xs text-muted-foreground">—</p>}
                  {rows.map(([name, n]) => (
                    <div key={name} className="flex items-center gap-2">
                      <span className="w-28 truncate text-xs font-medium">{name}</span>
                      <div className="h-2 flex-1 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary"
                          style={{ width: `${Math.max(8, Math.round((n / stats.total) * 100))}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">{n}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-md border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <div>
                <p className="text-sm font-bold tracking-tight">{t("aiInsights")}</p>
                <p className="text-[11px] text-muted-foreground">{t("insightsHint")}</p>
              </div>
              <Button size="sm" disabled={insightsMut.isPending || stats.summarized === 0} onClick={() => insightsMut.mutate()}>
                {insightsMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {insightsMut.isPending ? t("generatingInsights") : t("generateInsights")}
              </Button>
            </div>
            <div className="px-4 py-3">
              {insightsMut.isPending ? (
                <p className="py-6 text-center text-xs text-muted-foreground">{t("generatingInsights")}</p>
              ) : cachedInsights ? (
                <TranslatedMarkdown
                  text={cachedInsights}
                  sourceLang="vi"
                  translate={(target) =>
                    utils.client.survey.translateInsights.mutate({ target }).then((r) => r.insights)
                  }
                />
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">{t("noInsightsYet")}</p>
              )}
            </div>
          </div>
        </div>
      ) : view === "all" ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {allSorted.map((s) => <SurveyCard key={s.id} s={s} />)}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.persona}>
              <div className="flex items-center gap-2 border-b border-border pb-1.5">
                <span className="inline-block h-4 w-1 rounded-full bg-primary" />
                <h2 className="text-sm font-bold tracking-tight">{g.persona}</h2>
                <span className="text-[11px] text-muted-foreground">
                  {g.objectives.reduce((n, o) => n + o.items.length, 0)} {t("surveysCount")}
                </span>
              </div>
              <div className="mt-2 space-y-3">
                {g.objectives.map((o) => (
                  <div key={o.objective}>
                    <p className="micro-label mb-1.5">{o.objective}</p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {o.items.map((s) => <SurveyCard key={s.id} s={s} />)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("newSurvey")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="sv-name">{t("svCustomerName")}</Label>
              <Input id="sv-name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="min-h-11" placeholder="Công ty ABC" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sv-mst">MST</Label>
                <Input id="sv-mst" value={form.mst} onChange={(e) => setForm({ ...form, mst: e.target.value })} className="min-h-11" placeholder="0300…" />
              </div>
              <div>
                <Label htmlFor="sv-ind">{t("svIndustry")}</Label>
                <Input id="sv-ind" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="min-h-11" placeholder="XNK gỗ" />
              </div>
            </div>
            <div>
              <Label htmlFor="sv-persona">{t("svPersona")}</Label>
              <Input id="sv-persona" value={form.persona} onChange={(e) => setForm({ ...form, persona: e.target.value })} className="min-h-11" placeholder="IMEX / Value Chain / Cashrich / Bidding / B2C…" />
            </div>
            <div>
              <Label htmlFor="sv-obj">{t("svObjective")}</Label>
              <Input
                id="sv-obj"
                list="sv-objectives"
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="min-h-11"
                placeholder={t("objectivePlaceholder")}
              />
              <datalist id="sv-objectives">
                {objectives.map((o) => <option key={o.id} value={o.name} />)}
              </datalist>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button
              disabled={!form.customerName.trim() || createMut.isPending}
              onClick={() =>
                createMut.mutate({
                  ...form,
                  surveyDate: new Date().toISOString().slice(0, 10),
                  language: "vi-VN",
                })
              }
            >
              {createMut.isPending ? <Loader2 className="size-4 animate-spin" /> : t("newSurvey")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={objOpen} onOpenChange={setObjOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("manageObjectives")}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">{t("manageObjectivesDesc")}</p>
          <div className="flex gap-2">
            <Input
              value={newObjective}
              onChange={(e) => setNewObjective(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && newObjective.trim()) objectiveCreateMut.mutate({ name: newObjective }); }}
              className="min-h-11"
              placeholder={t("objectivePlaceholder")}
            />
            <Button
              className="min-h-11"
              disabled={!newObjective.trim() || objectiveCreateMut.isPending}
              onClick={() => objectiveCreateMut.mutate({ name: newObjective })}
            >
              {objectiveCreateMut.isPending ? <Loader2 className="size-4 animate-spin" /> : t("addObjective")}
            </Button>
          </div>
          <div className="space-y-1">
            {objectives.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">{t("noObjectives")}</p>
            ) : (
              objectives.map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2">
                  <span className="text-sm">{o.name}</span>
                  <button
                    onClick={() => objectiveDeleteMut.mutate({ id: o.id })}
                    className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Delete"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
