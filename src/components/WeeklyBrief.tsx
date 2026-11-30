import { AlertTriangle, CalendarClock, CheckCircle2 } from "lucide-react";
import type { ActionWithNotes, Section } from "./types";
import { fmtShort, isOverdue, isValidDateStr, todayStr } from "@/lib/weeks";
import { useLang, pickLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface Props {
  actions: ActionWithNotes[];
  sections: Section[];
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface BriefRowProps {
  a: ActionWithNotes;
  sections: Section[];
  accent: "emerald" | "red" | "sky";
}

function BriefRow({ a, sections, accent }: BriefRowProps) {
  const { lang } = useLang();
  const sec = sections.find((s) => s.id === a.sectionId);
  return (
    <li className="flex items-baseline gap-2 py-1.5 border-b border-border/60 last:border-0">
      <span
        className={cn(
          "mt-0.5 size-1.5 shrink-0 rounded-full self-center",
          accent === "emerald" && "bg-emerald-500",
          accent === "red" && "bg-red-500",
          accent === "sky" && "bg-sky-500",
        )}
      />
      <span className="font-mono text-[11px] text-muted-foreground shrink-0">{a.code}</span>
      <span className="min-w-0 flex-1 text-sm leading-snug">{pickLang(lang, a.action, a.actionVi, a.actionEn)}</span>
      <span className="shrink-0 text-[11px] text-muted-foreground font-mono">
        {a.pic ?? "—"} · {fmtShort(a.endDate)}
      </span>
      {sec && <span className="hidden md:inline shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">{sec.name}</span>}
    </li>
  );
}

// Báo cáo tuần cho giám đốc khối: đã xong / trễ hạn / đến hạn 7 ngày tới
export default function WeeklyBrief({ actions, sections }: Props) {
  const { t } = useLang();
  const today = todayStr();
  const next7 = addDays(today, 7);
  const prev14 = addDays(today, -14);

  const done = actions.filter(
    (a) => (a.status === "Done" || a.status === "Closed") && (!isValidDateStr(a.endDate) || a.endDate >= prev14),
  );
  const overdue = actions.filter((a) => isOverdue(a.endDate, a.status));
  const upcoming = actions.filter(
    (a) =>
      a.status !== "Done" &&
      a.status !== "Closed" &&
      isValidDateStr(a.endDate) &&
      a.endDate >= today &&
      a.endDate <= next7,
  );

  const groups: {
    key: "briefDone" | "briefOverdue" | "briefUpcoming";
    icon: typeof CheckCircle2;
    cls: string;
    accent: "emerald" | "red" | "sky";
    items: ActionWithNotes[];
  }[] = [
    { key: "briefDone", icon: CheckCircle2, cls: "text-emerald-600", accent: "emerald", items: done },
    { key: "briefOverdue", icon: AlertTriangle, cls: "text-red-600", accent: "red", items: overdue },
    { key: "briefUpcoming", icon: CalendarClock, cls: "text-sky-600", accent: "sky", items: upcoming },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {groups.map(({ key, icon: Icon, cls, accent, items }) => (
        <section key={key} className="rounded-md border border-border bg-card p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Icon className={cn("size-4", cls)} />
            {t(key)}
            <span className="ml-auto font-mono text-xs text-muted-foreground">{items.length}</span>
          </h3>
          {items.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">{t("noItems")}</p>
          ) : (
            <ul className="mt-2">
              {items.map((a) => (
                <BriefRow key={a.id} a={a} sections={sections} accent={accent} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
