import { useEffect, useState } from "react";
import type { ActionWithNotes, Section } from "./types";
import { STATUSES } from "@/lib/status";
import { useLang } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export interface ActionFormValues {
  sectionId: number | null;
  source: string;
  code: string;
  action: string;
  actionVi: string;
  detail: string;
  detailVi: string;
  link: string;
  startDate: string;
  endDate: string;
  pic: string;
  product: string;
  goal: string;
  persona: string;
  status: string;
}

const EMPTY: ActionFormValues = {
  sectionId: null,
  source: "",
  code: "",
  action: "",
  actionVi: "",
  detail: "",
  detailVi: "",
  link: "",
  startDate: "",
  endDate: "",
  pic: "",
  product: "",
  goal: "",
  persona: "",
  status: "Not started",
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: ActionWithNotes | null; // null → tạo mới
  sections: Section[];
  defaultSectionId?: number | null;
  onSubmit: (values: ActionFormValues, id: number | null) => Promise<void> | void;
}

export default function ActionDialog({ open, onOpenChange, action, sections, defaultSectionId, onSubmit }: Props) {
  const { t } = useLang();
  const [v, setV] = useState<ActionFormValues>(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (action && action.id) {
      setV({
        sectionId: action.sectionId ?? null,
        source: action.source ?? "",
        code: action.code ?? "",
        action: action.action ?? "",
        actionVi: action.actionVi ?? "",
        detail: action.detail ?? "",
        detailVi: action.detailVi ?? "",
        link: action.link ?? "",
        startDate: action.startDate ?? "",
        endDate: action.endDate ?? "",
        pic: action.pic ?? "",
        product: action.product ?? "",
        goal: action.goal ?? "",
        persona: action.persona ?? "",
        status: action.status ?? "Not started",
      });
    } else {
      setV({ ...EMPTY, sectionId: defaultSectionId ?? sections[0]?.id ?? null });
    }
  }, [open, action, defaultSectionId, sections]);

  const set = (k: keyof ActionFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  const valid = v.action.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{action?.id ? `${t("editAction")} ${action.code}` : t("newAction")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Label htmlFor="f-action">{t("fAction")}</Label>
            <Textarea id="f-action" rows={2} value={v.action} onChange={set("action")} placeholder="[Lending] Review site-visit policy…" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="f-action-vi">{t("fActionVi")}</Label>
            <Textarea id="f-action-vi" rows={2} value={v.actionVi} onChange={set("actionVi")} placeholder="Bản tiếng Việt (tuỳ chọn)" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="f-detail">{t("fDetail")}</Label>
            <Textarea id="f-detail" rows={3} value={v.detail} onChange={set("detail")} placeholder="• Ý 1&#10;• Ý 2" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="f-detail-vi">{t("fDetailVi")}</Label>
            <Textarea id="f-detail-vi" rows={2} value={v.detailVi} onChange={set("detailVi")} />
          </div>
          <div>
            <Label htmlFor="f-section">{t("fSection")}</Label>
            <select
              id="f-section"
              value={v.sectionId ?? ""}
              onChange={(e) => setV((p) => ({ ...p, sectionId: e.target.value ? Number(e.target.value) : null }))}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="f-source">{t("fSource")}</Label>
            <Input id="f-source" value={v.source} onChange={set("source")} placeholder="PS SME_27 Nov" />
          </div>
          <div>
            <Label htmlFor="f-code">{t("fCode")}</Label>
            <Input id="f-code" value={v.code} onChange={set("code")} placeholder="A1" className="font-mono" />
          </div>
          <div>
            <Label htmlFor="f-pic">{t("fPic")}</Label>
            <Input id="f-pic" value={v.pic} onChange={set("pic")} placeholder="MOA (C Vân Anh)" />
          </div>
          <div>
            <Label htmlFor="f-start">{t("fStart")}</Label>
            <Input id="f-start" type="date" value={v.startDate} onChange={set("startDate")} className="font-mono" />
          </div>
          <div>
            <Label htmlFor="f-end">{t("fEnd")}</Label>
            <Input id="f-end" type="date" value={v.endDate} onChange={set("endDate")} className="font-mono" />
          </div>
          <div>
            <Label htmlFor="f-status">{t("fStatus")}</Label>
            <select
              id="f-status"
              value={v.status}
              onChange={set("status")}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="f-product">{t("fProduct")}</Label>
            <Input id="f-product" value={v.product} onChange={set("product")} />
          </div>
          <div>
            <Label htmlFor="f-goal">{t("fGoal")}</Label>
            <Input id="f-goal" value={v.goal} onChange={set("goal")} />
          </div>
          <div>
            <Label htmlFor="f-persona">{t("fPersona")}</Label>
            <Input id="f-persona" value={v.persona} onChange={set("persona")} />
          </div>
          <div>
            <Label htmlFor="f-link">{t("fLink")}</Label>
            <Input id="f-link" value={v.link} onChange={set("link")} placeholder="https://…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button
            disabled={!valid || saving}
            onClick={async () => {
              setSaving(true);
              await onSubmit(v, action?.id ?? null);
              setSaving(false);
              onOpenChange(false);
            }}
          >
            {action?.id ? t("saveChanges") : t("addToWorkplan")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
