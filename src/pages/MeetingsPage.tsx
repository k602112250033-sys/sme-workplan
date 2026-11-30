import { useState } from "react";
import { Link } from "react-router";
import { CalendarDays, ChevronRight, FileText, Loader2, Mic, Plus } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import type { Meeting } from "@/components/types";
import { fmtVi } from "@/lib/weeks";
import { useLang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function MeetingsPage() {
  const utils = trpc.useUtils();
  const { t } = useLang();
  const listQuery = trpc.meeting.list.useQuery();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [language, setLanguage] = useState<"vi-VN" | "en-US">("vi-VN");

  const createMut = trpc.meeting.create.useMutation({
    onSuccess: () => {
      utils.meeting.list.invalidate();
      setOpen(false);
      setTitle("");
      toast.success(t("tMeetingCreated"));
    },
  });

  const meetings = (listQuery.data ?? []) as Meeting[];

  return (
    <div className="p-3 md:p-5 space-y-4 max-w-3xl">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight">{t("meetingsTitle")}</h1>
          <p className="text-xs text-muted-foreground">{t("meetingsSubtitle")}</p>
        </div>
        <Button className="min-h-11 md:min-h-9" size="sm" onClick={() => setOpen(true)}>
          <Plus className="size-4" /> {t("newMeeting")}
        </Button>
      </div>

      {listQuery.isLoading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : meetings.length === 0 ? (
        <div className="grid place-items-center rounded-md border border-dashed border-border py-16 text-center">
          <div>
            <Mic className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 font-medium">{t("noMeetings")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("noMeetingsHint")}</p>
            <Button className="mt-4" onClick={() => setOpen(true)}>
              <Plus className="size-4" /> {t("createMeeting")}
            </Button>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {[...meetings].reverse().map((m) => (
            <li key={m.id}>
              <Link
                to={`/meetings/${m.id}`}
                className="flex items-center gap-3 px-4 py-3 min-h-14 hover:bg-accent/50 transition-colors"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary">
                  <CalendarDays className="size-4 text-muted-foreground" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{m.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="font-mono">{fmtVi(m.meetingDate)}</span>
                    <span className="font-mono">{m.language === "vi-VN" ? "VI" : "EN"}</span>
                    {m.momVi || m.momEn ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <FileText className="size-3" /> {t("hasMom")}
                      </span>
                    ) : m.transcript ? (
                      <span className="text-amber-700">{t("hasTranscript")}</span>
                    ) : (
                      <span>{t("notRecorded")}</span>
                    )}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("newMeeting")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="m-title">{t("meetingName")}</Label>
              <Input id="m-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="PS SME_27 Nov" className="min-h-11" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="m-date">{t("meetingDate")}</Label>
                <Input id="m-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 font-mono" />
              </div>
              <div>
                <Label htmlFor="m-lang">{t("recLang")}</Label>
                <select
                  id="m-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "vi-VN" | "en-US")}
                  className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="vi-VN">Tiếng Việt</option>
                  <option value="en-US">English</option>
                </select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              disabled={!title.trim() || createMut.isPending}
              onClick={() => createMut.mutate({ title: title.trim(), meetingDate: date, language })}
            >
              {createMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("createMeeting")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
