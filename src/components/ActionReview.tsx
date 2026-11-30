import { CheckCheck, Loader2, Plus } from "lucide-react";
import type { ProposedAction } from "./types";
import { fmtVi } from "@/lib/weeks";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  items: ProposedAction[];
  onChange: (items: ProposedAction[]) => void;
  onConfirm: (items: ProposedAction[]) => Promise<void> | void;
  confirming?: boolean;
}

// Danh sách action AI trích xuất → user tick chọn / sửa → confirm mới add vào workplan
export default function ActionReview({ items, onChange, onConfirm, confirming }: Props) {
  const { t, lang } = useLang();

  const toggle = (i: number) => {
    const next = items.slice();
    next[i] = { ...next[i], selected: !next[i].selected };
    onChange(next);
  };
  const patch = (i: number, k: keyof ProposedAction, val: string) => {
    const next = items.slice();
    next[i] = { ...next[i], [k]: val || null } as ProposedAction;
    onChange(next);
  };

  const selectedCount = items.filter((x) => x.selected).length;

  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm font-medium">
          <span className="font-mono font-semibold text-primary">{items.length}</span> {t("reviewTitle")}
        </p>
        <Button size="sm" variant="outline" onClick={() => onChange(items.map((x) => ({ ...x, selected: true })))}>
          <CheckCheck className="size-4" /> {t("selectAll")}
        </Button>
      </div>

      <ul className="space-y-2">
        {items.map((it, i) => {
          const primary = lang === "vi" ? it.actionVi : it.actionEn;
          const secondary = lang === "vi" ? it.actionEn : it.actionVi;
          const detail = lang === "vi" ? it.detailVi : it.detailEn;
          return (
            <li
              key={i}
              className={cn(
                "rounded-md border bg-card p-3 transition-colors",
                it.selected ? "border-primary/50" : "border-border opacity-70",
              )}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={it.selected}
                  onChange={() => toggle(i)}
                  className="mt-1 size-5 shrink-0 accent-[#c00000] cursor-pointer"
                  aria-label={`Select action ${i + 1}`}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <Input
                      value={primary}
                      onChange={(e) => patch(i, lang === "vi" ? "actionVi" : "actionEn", e.target.value)}
                      className="h-9 text-sm font-medium"
                    />
                    {secondary ? <p className="mt-1 text-[11px] text-muted-foreground">{secondary}</p> : null}
                  </div>
                  {detail ? <p className="text-xs text-muted-foreground whitespace-pre-wrap">{detail}</p> : null}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="block">
                      <span className="micro-label">{t("thPic")}</span>
                      <Input value={it.pic ?? ""} onChange={(e) => patch(i, "pic", e.target.value)} className="mt-0.5 h-8 text-xs" />
                    </label>
                    <label className="block">
                      <span className="micro-label">{t("fStart")}</span>
                      <Input
                        type="date"
                        value={it.startDate ?? ""}
                        onChange={(e) => patch(i, "startDate", e.target.value)}
                        className="mt-0.5 h-8 font-mono text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="micro-label">{t("deadline")}</span>
                      <Input
                        type="date"
                        value={it.endDate ?? ""}
                        onChange={(e) => patch(i, "endDate", e.target.value)}
                        className="mt-0.5 h-8 font-mono text-xs"
                      />
                    </label>
                    <div className="flex items-end pb-1 text-[11px] text-muted-foreground font-mono">
                      {it.endDate ? `→ ${fmtVi(it.endDate)}` : t("noDeadline")}
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-20 md:bottom-2 flex justify-end">
        <Button disabled={selectedCount === 0 || !!confirming} onClick={() => onConfirm(items.filter((x) => x.selected))}>
          {confirming ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {t("confirmAdd")} {selectedCount} {t("confirmAddSuffix")}
        </Button>
      </div>
    </div>
  );
}
