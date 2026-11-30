import { useMemo, useState } from "react";
import { Check, Copy, Link2, Loader2, Plus, Search, Share2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { ActionWithNotes, Section } from "@/components/types";
import WorkplanGrid from "@/components/WorkplanGrid";
import ActionDialog, { type ActionFormValues } from "@/components/ActionDialog";
import ActionDetailPanel from "@/components/ActionDetailPanel";
import { STATUSES } from "@/lib/status";
import { isOverdue } from "@/lib/weeks";
import { useLang, pickLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function WorkplanPage() {
  const { t, lang } = useLang();
  const utils = trpc.useUtils();
  const listQuery = trpc.workplan.list.useQuery();
  const sectionsQuery = trpc.section.list.useQuery();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [picFilter, setPicFilter] = useState<string>("");
  const [productFilter, setProductFilter] = useState<string>("");
  const [editing, setEditing] = useState<ActionWithNotes | null>(null);
  const [detailAction, setDetailAction] = useState<ActionWithNotes | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [defaultSectionId, setDefaultSectionId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<ActionWithNotes | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  // section management
  const [renaming, setRenaming] = useState<Section | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingSection, setDeletingSection] = useState<Section | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");

  const invalidate = () => utils.workplan.list.invalidate();
  const invalidateSections = () => utils.section.list.invalidate();

  const updateMut = trpc.workplan.update.useMutation({ onSuccess: invalidate });
  const createMut = trpc.workplan.create.useMutation({ onSuccess: invalidate });
  const removeMut = trpc.workplan.remove.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success(t("tActionDeleted"));
    },
  });
  const noteMut = trpc.workplan.upsertNote.useMutation({ onSuccess: invalidate });
  const shareMut = trpc.share.create.useMutation({
    onSuccess: ({ token }) => {
      setShareUrl(`${window.location.origin}/share/${token}`);
      setShareOpen(true);
      setCopied(false);
    },
    onError: () => toast.error(t("tShareFail")),
  });
  const sectionCreateMut = trpc.section.create.useMutation({
    onSuccess: () => {
      invalidateSections();
      setAddingSection(false);
      setNewSectionName("");
      toast.success(t("tSectionAdded"));
    },
  });
  const sectionRenameMut = trpc.section.rename.useMutation({
    onSuccess: () => {
      invalidateSections();
      setRenaming(null);
      toast.success(t("tSectionRenamed"));
    },
  });
  const sectionReorderMut = trpc.section.reorder.useMutation({
    onSuccess: () => invalidateSections(),
  });
  const sectionDeleteMut = trpc.section.remove.useMutation({
    onSuccess: () => {
      invalidateSections();
      invalidate();
      setDeletingSection(null);
      toast.success(t("tSectionDeleted"));
    },
  });

  const actions = (listQuery.data ?? []) as ActionWithNotes[];
  const sections = (sectionsQuery.data ?? []) as Section[];
  const attCountsQuery = trpc.attachment.counts.useQuery();
  const attachmentCounts = (attCountsQuery.data ?? {}) as Record<number, number>;
  // đồng bộ action đang mở trong panel với dữ liệu mới nhất
  const detailLive = detailAction ? (actions.find((a) => a.id === detailAction.id) ?? detailAction) : null;

  const picOptions = useMemo(
    () => [...new Set(actions.map((a) => a.pic).filter((x): x is string => !!x?.trim()))].sort(),
    [actions],
  );
  const productOptions = useMemo(
    () => [...new Set(actions.map((a) => a.product).filter((x): x is string => !!x?.trim()))].sort(),
    [actions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return actions.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false;
      if (picFilter && a.pic !== picFilter) return false;
      if (productFilter && a.product !== productFilter) return false;
      if (!q) return true;
      return [a.action, a.actionVi, a.actionEn, a.detail, a.pic, a.source, a.code, a.product, a.persona]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(q));
    });
  }, [actions, search, statusFilter, picFilter, productFilter]);

  const handleSubmit = async (v: ActionFormValues, id: number | null) => {
    const payload = {
      sectionId: v.sectionId,
      source: v.source.trim(),
      code: v.code.trim(),
      action: v.action.trim(),
      detail: v.detail.trim() || null,
      actionVi: v.actionVi.trim() || null,
      detailVi: v.detailVi.trim() || null,
      actionEn: null,
      detailEn: null,
      link: v.link.trim() || null,
      startDate: v.startDate || null,
      endDate: v.endDate || null,
      pic: v.pic.trim() || null,
      product: v.product.trim() || null,
      goal: v.goal.trim() || null,
      persona: v.persona.trim() || null,
      status: v.status,
    };
    if (id) {
      await updateMut.mutateAsync({ id, patch: payload });
      toast.success(t("tActionSaved"));
    } else {
      await createMut.mutateAsync(payload);
      toast.success(t("tActionAdded"));
    }
  };

  const overdueN = actions.filter((a) => isOverdue(a.endDate, a.status)).length;

  return (
    <div className="p-3 md:p-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold tracking-tight">{t("weeklyWorkplan")}</h1>
          <p className="text-xs text-muted-foreground">
            {actions.length} {t("actionsCount")} · {actions.filter((a) => a.status === "In progress").length} {t("inProgressCount")} ·{" "}
            <span className={cn(overdueN > 0 && "font-semibold text-red-600")}>{overdueN} {t("overdueCount")}</span>
          </p>
        </div>
        <Button variant="outline" size="sm" className="min-h-11 md:min-h-9" onClick={() => { setNewSectionName(""); setAddingSection(true); }}>
          <Plus className="size-4" /> {t("addSection")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 md:min-h-9"
          disabled={shareMut.isPending}
          onClick={() => shareMut.mutate({ kind: "workplan", meetingId: null })}
        >
          {shareMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
          {t("shareWorkplan")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="pl-8 min-h-11 md:min-h-9"
          />
        </div>
        <select
          value={picFilter}
          onChange={(e) => setPicFilter(e.target.value)}
          className="h-11 md:h-9 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring max-w-40"
          aria-label={t("allPics")}
        >
          <option value="">{t("allPics")}</option>
          {picOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="h-11 md:h-9 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring max-w-36"
          aria-label={t("allProducts")}
        >
          <option value="">{t("allProducts")}</option>
          {productOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter(null)}
            className={cn(
              "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
              statusFilter === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent",
            )}
          >
            {t("all")}
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(statusFilter === s ? null : s)}
              className={cn(
                "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                statusFilter === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {listQuery.isLoading || sectionsQuery.isLoading ? (
        <div className="grid place-items-center rounded-md border border-dashed border-border py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : listQuery.isError ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">{t("loadError")}</div>
      ) : (
        <WorkplanGrid
          actions={filtered}
          sections={sections}
          onUpdateStatus={(id, status) => updateMut.mutate({ id, patch: { status } })}
          onSaveNote={async (actionId, weekKey, note, color, bold) => {
            await noteMut.mutateAsync({ actionId, weekKey, note, color, bold });
            toast.success(t("tNoteSaved"));
          }}
          onEditAction={(a) => {
            setEditing(a);
            setDefaultSectionId(a.sectionId ?? null);
            setDialogOpen(true);
          }}
          onAddAction={(sectionId) => {
            setEditing(null);
            setDefaultSectionId(sectionId);
            setDialogOpen(true);
          }}
          onDeleteAction={(a) => setDeleting(a)}
          onRenameSection={(s) => {
            setRenaming(s);
            setRenameValue(s.name);
          }}
          onDeleteSection={(s) => setDeletingSection(s)}
          onOpenDetail={(a) => setDetailAction(a)}
          attachmentCounts={attachmentCounts}
          onMoveSection={(sectionId, dir) => {
            const ids = sections.map((s) => s.id);
            const i = ids.indexOf(sectionId);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= ids.length) return;
            const next = [...ids];
            [next[i], next[j]] = [next[j], next[i]];
            sectionReorderMut.mutate({ orderedIds: next });
          }}
          canMoveSection={(sectionId, dir) => {
            const ids = sections.map((s) => s.id);
            const i = ids.indexOf(sectionId);
            const j = i + dir;
            return i >= 0 && j >= 0 && j < ids.length;
          }}
        />
      )}

      <ActionDetailPanel
        action={detailLive}
        onClose={() => setDetailAction(null)}
        onEdit={(a) => {
          setDetailAction(null);
          setEditing(a);
          setDefaultSectionId(a.sectionId ?? null);
          setDialogOpen(true);
        }}
      />

      <ActionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        action={editing}
        sections={sections}
        defaultSectionId={defaultSectionId}
        onSubmit={handleSubmit}
      />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteActionTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting ? pickLang(lang, deleting.action, deleting.actionVi, deleting.actionEn) : ""}” {t("deleteActionDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleting && removeMut.mutate({ id: deleting.id })}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rename section */}
      <Dialog open={!!renaming} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("renameSection")}</DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="sec-name">{t("fSection")}</Label>
            <Input id="sec-name" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className="min-h-11" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              {t("cancel")}
            </Button>
            <Button
              disabled={!renameValue.trim() || sectionRenameMut.isPending}
              onClick={() => renaming && sectionRenameMut.mutate({ id: renaming.id, name: renameValue.trim() })}
            >
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add section */}
      <Dialog open={addingSection} onOpenChange={setAddingSection}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("addSection")}</DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="sec-new">{t("fSection")}</Label>
            <Input id="sec-new" value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)} placeholder={t("sectionNamePlaceholder")} className="min-h-11" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddingSection(false)}>
              {t("cancel")}
            </Button>
            <Button disabled={!newSectionName.trim() || sectionCreateMut.isPending} onClick={() => sectionCreateMut.mutate({ name: newSectionName.trim() })}>
              {t("addSection")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete section */}
      <AlertDialog open={!!deletingSection} onOpenChange={(o) => !o && setDeletingSection(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteSectionTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              “{deletingSection?.name}” — {t("deleteSectionDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deletingSection && sectionDeleteMut.mutate({ id: deletingSection.id })}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Share */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="size-4 text-primary" /> {t("shareWorkplanTitle")}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("shareWorkplanDesc")}</p>
          <div className="flex items-center gap-2">
            <Input readOnly value={shareUrl} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button
              variant="outline"
              className="shrink-0 min-h-11"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(shareUrl);
                } catch {
                  /* clipboard blocked */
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
    </div>
  );
}
