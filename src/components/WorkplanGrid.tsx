import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ExternalLink, Maximize2, Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import type { ActionWithNotes, NoteValue, Section } from "./types";
import {
  barClass,
  buildWeeks,
  currentWeekKey,
  fmtShort,
  isOverdue,
  isValidDateStr,
  isWeekInRange,
  type WeekCol,
} from "@/lib/weeks";
import { STATUSES, statusStyle } from "@/lib/status";
import { useLang, pickLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Chỉ ghim 2 cột đầu (Code + Action); PIC/Start/End/Status cuộn ngang cùng các tuần
const COL_W = { code: 46, action: 250, pic: 112, start: 68, end: 68, status: 118 };
const LEFT = {
  code: 0,
  action: COL_W.code,
  pic: 0,
  start: 0,
  end: 0,
  status: 0,
};
const FROZEN_W = COL_W.code + COL_W.action; // phần ghim cố định bên trái
const SCROLL_W = COL_W.pic + COL_W.start + COL_W.end + COL_W.status; // phần thông tin cuộn được
const INFO_W = FROZEN_W + SCROLL_W;
// Compact (mobile): chỉ ghim Code + Action, các trường còn lại xem trong dialog
const C_COL_W = { code: 34, action: 168 };
const C_LEFT = { code: 0, action: C_COL_W.code };
const C_INFO_W = C_COL_W.code + C_COL_W.action;
const WEEK_W = 124;
const C_WEEK_W = 100;

function useCompact(): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const fn = () => setCompact(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return compact;
}

export function computeWeeks(actions: ActionWithNotes[]): WeekCol[] {
  const dates: string[] = [];
  for (const a of actions) {
    if (isValidDateStr(a.startDate)) dates.push(a.startDate);
    if (isValidDateStr(a.endDate)) dates.push(a.endDate);
    for (const wk of Object.keys(a.weeklyNotes)) if (isValidDateStr(wk)) dates.push(wk);
  }
  const today = currentWeekKey();
  dates.push(today);
  const min = dates.reduce((a, b) => (a < b ? a : b));
  let max = dates.reduce((a, b) => (a > b ? a : b));
  const minD = new Date(min);
  minD.setDate(minD.getDate() + 7 * 11);
  const minEnd = `${minD.getFullYear()}-${String(minD.getMonth() + 1).padStart(2, "0")}-${String(minD.getDate()).padStart(2, "0")}`;
  if (max < minEnd) max = minEnd;
  return buildWeeks(min, max);
}

// ---------- inline week-note editor ----------
function NoteCell({
  note,
  barCls,
  readOnly,
  onSave,
}: {
  note: NoteValue | undefined;
  barCls: string;
  readOnly: boolean;
  onSave?: (note: string, color: "black" | "red", bold: boolean) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [color, setColor] = useState<"black" | "red">("black");
  const [bold, setBold] = useState(false);
  const [saving, setSaving] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing && taRef.current) {
      const ta = taRef.current;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.style.height = "auto";
      ta.style.height = Math.max(56, ta.scrollHeight) + "px";
    }
  }, [editing]);

  if (editing && !readOnly && onSave) {
    const commit = async () => {
      setSaving(true);
      await onSave(draft, color, bold);
      setSaving(false);
      setEditing(false);
    };
    return (
      <div className="relative z-30 h-full w-full bg-card p-1" data-no-drag>
        {/* mini toolbar */}
        <div className="absolute -top-8 left-0 z-40 flex items-center gap-1 rounded-md border border-border bg-card px-1 py-0.5 shadow-md">
          <button
            type="button"
            title="Bold"
            onMouseDown={(e) => {
              e.preventDefault();
              setBold((b) => !b);
            }}
            className={cn(
              "grid size-6 place-items-center rounded text-xs font-bold",
              bold ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
            )}
          >
            B
          </button>
          <button
            type="button"
            title={color === "red" ? "Red" : "Black"}
            onMouseDown={(e) => {
              e.preventDefault();
              setColor((c) => (c === "red" ? "black" : "red"));
            }}
            className={cn(
              "grid size-6 place-items-center rounded text-xs font-semibold",
              color === "red" ? "text-red-600 bg-red-50" : "text-foreground hover:bg-accent",
            )}
          >
            A
          </button>
        </div>
        <textarea
          ref={taRef}
          value={draft}
          disabled={saving}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = Math.max(56, e.target.scrollHeight) + "px";
          }}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void commit();
          }}
          className={cn(
            "w-full resize-none rounded-sm border border-primary/50 bg-background px-1.5 py-1 text-[11px] leading-snug outline-none focus-visible:ring-1 focus-visible:ring-ring",
            color === "red" && "text-red-600",
            bold && "font-semibold",
          )}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={readOnly || !onSave}
      onClick={() => {
        setDraft(note?.text ?? "");
        setColor(note?.color ?? "black");
        setBold(note?.bold ?? false);
        setEditing(true);
      }}
      className={cn(
        "block h-full w-full min-h-11 px-1.5 py-1 text-left align-top text-[11px] leading-snug",
        barCls,
        !readOnly && onSave && "cursor-text hover:bg-accent/60",
      )}
    >
      {note?.text ? (
        <span className={cn("whitespace-pre-wrap break-words line-clamp-4", note.color === "red" && "text-red-600", note.bold && "font-semibold")}>
          {note.text}
        </span>
      ) : null}
    </button>
  );
}

// ---------- main grid ----------
interface Props {
  actions: ActionWithNotes[];
  sections: Section[];
  readOnly?: boolean;
  onUpdateStatus?: (id: number, status: string) => void;
  onSaveNote?: (actionId: number, weekKey: string, note: string, color: "black" | "red", bold: boolean) => Promise<void> | void;
  onEditAction?: (action: ActionWithNotes) => void;
  onDeleteAction?: (action: ActionWithNotes) => void;
  onAddAction?: (sectionId: number) => void;
  onRenameSection?: (section: Section) => void;
  onDeleteSection?: (section: Section) => void;
  onOpenDetail?: (action: ActionWithNotes) => void;
  attachmentCounts?: Record<number, number>;
  onMoveSection?: (sectionId: number, dir: -1 | 1) => void;
  canMoveSection?: (sectionId: number, dir: -1 | 1) => boolean;
}

export default function WorkplanGrid({
  actions,
  sections,
  readOnly,
  onUpdateStatus,
  onSaveNote,
  onEditAction,
  onDeleteAction,
  onAddAction,
  onRenameSection,
  onDeleteSection,
  onOpenDetail,
  attachmentCounts,
  onMoveSection,
  canMoveSection,
}: Props) {
  const { t, lang } = useLang();
  const compact = useCompact();
  const weeksAll = useMemo(() => computeWeeks(actions), [actions]);
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(new Set());
  const todayWk = currentWeekKey();

  const weeks = useMemo(() => weeksAll.filter((w) => !collapsedMonths.has(w.monthKey)), [weeksAll, collapsedMonths]);
  const monthSpans = useMemo(() => {
    const spans: { key: string; label: string; span: number; collapsed: boolean }[] = [];
    for (const w of weeksAll) {
      const lbl = `${w.monthLabel} '${w.weekKey.slice(2, 4)}`;
      const last = spans[spans.length - 1];
      if (last && last.key === w.monthKey) {
        if (!collapsedMonths.has(w.monthKey)) last.span += 1;
      } else {
        spans.push({ key: w.monthKey, label: lbl, span: collapsedMonths.has(w.monthKey) ? 0 : 1, collapsed: collapsedMonths.has(w.monthKey) });
      }
    }
    return spans;
  }, [weeksAll, collapsedMonths]);

  const toggleMonth = (key: string) =>
    setCollapsedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Nhóm theo section → sub-group theo source, sub-group xếp theo mốc thời gian sớm nhất
  const groups = useMemo(() => {
    const sortedSecs = [...sections].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return sortedSecs
      .map((sec) => {
        const items = actions.filter((a) => a.sectionId === sec.id || (a.sectionId == null && sec.name === "Ad-hoc"));
        const bySource = new Map<string, ActionWithNotes[]>();
        for (const a of items) {
          const key = a.source || t("general");
          const arr = bySource.get(key) ?? [];
          arr.push(a);
          bySource.set(key, arr);
        }
        const subs = [...bySource.entries()]
          .map(([source, rows]) => {
            const anchor = rows
              .map((r) => r.startDate ?? r.endDate ?? "9999")
              .filter((d) => isValidDateStr(d))
              .sort()[0] ?? "9999";
            return { source, rows, anchor };
          })
          .sort((x, y) => (x.anchor < y.anchor ? -1 : x.anchor > y.anchor ? 1 : 0));
        return { sec, subs };
      })
      .filter((g) => g.subs.length > 0 || !readOnly);
  }, [actions, sections, readOnly, t]);

  // Kéo ngang để scroll (desktop)
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ x: number; left: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, select, input, textarea, [data-no-drag]")) return;
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragState.current = { x: e.clientX, left: el.scrollLeft };
    el.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const st = dragState.current;
    const el = scrollRef.current;
    if (!st || !el) return;
    el.scrollLeft = st.left - (e.clientX - st.x);
  };
  const onPointerUp = () => {
    dragState.current = null;
  };

  const infoW = compact ? C_INFO_W : INFO_W;
  const weekW = compact ? C_WEEK_W : WEEK_W;
  const totalW = infoW + weeks.length * weekW;

  if (actions.length === 0 && readOnly) {
    return (
      <div className="grid place-items-center rounded-md border border-dashed border-border py-16 text-center">
        <p className="text-sm text-muted-foreground">{t("noItems")}</p>
      </div>
    );
  }

  const stickyCol = (left: number, w: number, extra?: string) => ({
    className: cn("sticky z-20 bg-card border-border", extra),
    style: { left, width: w, minWidth: w },
  });
  // cột Action (cột ghim cuối) cần viền phải đậm ngăn vùng ghim với vùng cuộn
  const actionColCls = "group-hover:bg-accent/40 px-2 py-1.5 border-r border-r-border shadow-[2px_0_0_0_hsl(var(--border))]";

  return (
    <div
      ref={scrollRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="overflow-auto scrollbar-thin rounded-md border border-border bg-card max-h-[calc(100dvh-180px)] cursor-grab active:cursor-grabbing select-none md:select-auto"
    >
      <div style={{ minWidth: totalW }}>
        {/* Header 1: tháng (click để ẩn/hiện) */}
        <div className="flex sticky top-0 z-30">
          <div
            className="sticky left-0 z-40 flex items-end border-b border-border bg-secondary/95 px-2 py-1 backdrop-blur"
            style={{ width: infoW, minWidth: infoW }}
          >
            <span className="micro-label">{t("actionInfo")}</span>
          </div>
          {monthSpans.map((m) =>
            m.collapsed ? (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMonth(m.key)}
                title={m.label}
                className="grid w-7 shrink-0 place-items-center border-b border-l border-border bg-secondary/95 text-muted-foreground hover:bg-accent"
              >
                <ChevronRight className="size-3.5" />
              </button>
            ) : (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMonth(m.key)}
                className="flex shrink-0 items-center gap-1 border-b border-l border-border bg-secondary/95 px-2 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:bg-accent"
                style={{ width: m.span * weekW }}
              >
                <ChevronDown className="size-3 shrink-0" />
                {m.label}
              </button>
            ),
          )}
        </div>

        {/* Header 2: cột — 2 cột đầu ghim, phần còn lại cuộn ngang cùng các tuần */}
        <div className="flex sticky top-[27px] z-30">
          {(compact
            ? ([
                ["Code", C_COL_W.code, C_LEFT.code, "font-mono", true],
                ["Action", C_COL_W.action, C_LEFT.action, "", true],
              ] as const)
            : ([
                ["Code", COL_W.code, LEFT.code, "font-mono", true],
                ["Action", COL_W.action, LEFT.action, "", true],
                ["PIC", COL_W.pic, 0, "", false],
                ["Start", COL_W.start, 0, "font-mono", false],
                ["End", COL_W.end, 0, "font-mono", false],
                ["Status", COL_W.status, 0, "", false],
              ] as const)
          ).map(([label, w, left, cls, frozen]) => (
            <div
              key={label}
              className={cn(
                "border-b border-border bg-secondary/95 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur",
                cls,
                frozen ? "sticky z-40" : "shrink-0 z-10",
              )}
              style={frozen ? { left, width: w, minWidth: w, top: 27 } : { width: w, minWidth: w }}
            >
              {label}
            </div>
          ))}
          {weeks.map((w) => (
            <div
              key={w.weekKey}
              className={cn(
                "shrink-0 border-b border-l border-border px-1.5 py-1.5 text-center font-mono text-[10px] font-medium",
                w.weekKey === todayWk ? "bg-primary/10 text-primary" : "bg-secondary/95 text-muted-foreground",
              )}
              style={{ width: weekW }}
            >
              {w.label}
            </div>
          ))}
        </div>

        {/* Sections */}
        {groups.map(({ sec, subs }) => (
          <div key={sec.id}>
            {/* Section header lớn */}
            <div className="group/sec flex">
              <div
                className="sticky left-0 z-20 flex items-center gap-2 border-b border-border bg-[hsl(var(--secondary))] px-3 py-2"
                style={{ width: totalW, minWidth: totalW }}
              >
                <span className="inline-block h-4 w-1 rounded-full bg-primary" />
                <span className="text-sm font-bold tracking-tight">{sec.name}</span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {subs.reduce((n, s) => n + s.rows.length, 0)} {t("items")}
                </span>
                {!readOnly && (
                  <span className="ml-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover/sec:opacity-100 focus-within:opacity-100">
                    {onMoveSection && (
                      <>
                        <button
                          type="button"
                          aria-label="Move section up"
                          title={t("moveUp")}
                          disabled={!(canMoveSection?.(sec.id, -1) ?? true)}
                          className="grid size-11 md:size-7 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                          onClick={() => onMoveSection(sec.id, -1)}
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move section down"
                          title={t("moveDown")}
                          disabled={!(canMoveSection?.(sec.id, 1) ?? true)}
                          className="grid size-11 md:size-7 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                          onClick={() => onMoveSection(sec.id, 1)}
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label="Rename section"
                      className="grid size-11 md:size-7 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => onRenameSection?.(sec)}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete section"
                      className="grid size-11 md:size-7 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => onDeleteSection?.(sec)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </span>
                )}
              </div>
            </div>

            {/* Sub-group theo buổi họp / source */}
            {subs.map((sub) => (
              <div key={sub.source}>
                {subs.length > 1 || sub.source !== sec.name ? (
                  <div className="flex">
                    <div
                      className="sticky left-0 z-20 flex items-center gap-2 border-b border-border bg-secondary/60 px-3 py-1"
                      style={{ width: totalW, minWidth: totalW }}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{sub.source}</span>
                    </div>
                  </div>
                ) : null}

                {sub.rows.map((a) => {
                  const st = statusStyle(a.status);
                  const overdue = isOverdue(a.endDate, a.status);
                  const title = pickLang(lang, a.action, a.actionVi, a.actionEn);
                  const detail = pickLang(lang, a.detail, a.detailVi, a.detailEn);
                  return (
                    <div key={a.id} className="group flex border-b border-border hover:bg-accent/40">
                      <div {...stickyCol(compact ? C_LEFT.code : LEFT.code, compact ? C_COL_W.code : COL_W.code, "group-hover:bg-accent/40 px-1.5 py-1.5")}>
                        <span className="flex items-center gap-1">
                          <span className={cn("size-2 shrink-0 rounded-full", st.dot)} title={a.status} />
                          <span className="font-mono text-[11px] font-semibold text-primary">{a.code}</span>
                        </span>
                      </div>
                      <div {...stickyCol(compact ? C_LEFT.action : LEFT.action, compact ? C_COL_W.action : COL_W.action, compact ? "group-hover:bg-accent/40 px-2 py-1.5 border-r border-r-border" : actionColCls)}>
                        <div className="flex items-start gap-1">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium leading-snug line-clamp-3">{title}</p>
                            {detail ? (
                              <p className="mt-0.5 whitespace-pre-wrap text-[11px] leading-snug text-muted-foreground line-clamp-2">{detail}</p>
                            ) : null}
                            <span className="mt-0.5 flex items-center gap-2">
                              {overdue && (
                                <span className="rounded-full bg-red-50 px-1.5 py-px text-[10px] font-semibold text-red-700">{t("overdue")}</span>
                              )}
                              {a.link ? (
                                <a href={a.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline">
                                  <ExternalLink className="size-3" /> Link
                                </a>
                              ) : null}
                              {(attachmentCounts?.[a.id] ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                                  <Paperclip className="size-3" /> {attachmentCounts![a.id]}
                                </span>
                              )}
                            </span>
                          </div>
                          <span className={cn("flex shrink-0 flex-col gap-0.5 transition-opacity", readOnly ? "" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100")}>
                            <button
                              type="button"
                              aria-label="Open detail"
                              title={t("openDetail")}
                              className="grid size-11 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground md:size-6"
                              onClick={() => onOpenDetail?.(a)}
                            >
                              <Maximize2 className="size-3.5" />
                            </button>
                          </span>
                          {!readOnly && (
                            <span className="flex shrink-0 flex-col gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                              <button
                                type="button"
                                aria-label="Edit action"
                                className="grid size-11 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground md:size-6"
                                onClick={() => onEditAction?.(a)}
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete action"
                                className="grid size-11 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:size-6"
                                onClick={() => onDeleteAction?.(a)}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>
                      {!compact && (
                        <>
                          <div className="shrink-0 border-l border-border bg-card px-2 py-1.5 text-[11px] leading-snug group-hover:bg-accent/40" style={{ width: COL_W.pic, minWidth: COL_W.pic }}>{a.pic ?? "—"}</div>
                          <div className="shrink-0 border-l border-border bg-card px-2 py-1.5 font-mono text-[11px] group-hover:bg-accent/40" style={{ width: COL_W.start, minWidth: COL_W.start }}>{fmtShort(a.startDate)}</div>
                          <div className="shrink-0 border-l border-border bg-card px-2 py-1.5 font-mono text-[11px] group-hover:bg-accent/40" style={{ width: COL_W.end, minWidth: COL_W.end }}>{fmtShort(a.endDate)}</div>
                          <div className="shrink-0 border-l border-border bg-card px-1.5 py-1 group-hover:bg-accent/40" style={{ width: COL_W.status, minWidth: COL_W.status }}>
                            {readOnly ? (
                              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", st.bg, st.text)}>
                                <span className={cn("size-1.5 rounded-full", st.dot)} />
                                {a.status}
                              </span>
                            ) : (
                              <select
                                value={a.status}
                                onChange={(e) => onUpdateStatus?.(a.id, e.target.value)}
                                className={cn(
                                  "h-7 w-full cursor-pointer rounded-md border border-border px-1 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  st.bg,
                                  st.text,
                                )}
                                aria-label="Status"
                              >
                                {STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </>
                      )}
                      {weeks.map((w) => {
                        // Thiếu start date → bôi planned từ tuần tạo task (gần nhất là tuần hiện tại) tới end date
                        const effStart = isValidDateStr(a.startDate) ? a.startDate : isValidDateStr(a.endDate) ? (a.endDate < todayWk ? a.endDate : todayWk) : null;
                        const effEnd = isValidDateStr(a.endDate) ? a.endDate : effStart;
                        const inRange = isWeekInRange(w.weekKey, effStart, effEnd);
                        const bar = inRange ? barClass(a.status, w.weekKey) : "";
                        return (
                          <div
                            key={w.weekKey}
                            className={cn("shrink-0 border-l border-border", w.weekKey === todayWk && !inRange && "bg-primary/[0.04]")}
                            style={{ width: weekW }}
                          >
                            <NoteCell
                              note={a.weeklyNotes[w.weekKey]}
                              barCls={bar}
                              readOnly={!!readOnly}
                              onSave={onSaveNote ? (note, color, bold) => onSaveNote(a.id, w.weekKey, note, color, bold) : undefined}
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}

            {!readOnly && (
              <div className="flex border-b border-border">
                <button
                  type="button"
                  onClick={() => onAddAction?.(sec.id)}
                  className="sticky left-0 flex min-h-10 items-center gap-1.5 px-4 text-xs font-medium text-primary hover:bg-accent/60"
                  style={{ width: infoW }}
                >
                  <Plus className="size-3.5" /> {t("addAction")}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
