import { useState } from "react";
import { useParams } from "react-router";
import { CalendarRange, Loader2 } from "lucide-react";
import { trpc } from "@/providers/trpc";
import type { ActionWithNotes, Meeting, Section } from "@/components/types";
import WorkplanGrid from "@/components/WorkplanGrid";
import ActionDetailPanel from "@/components/ActionDetailPanel";
import WeeklyBrief from "@/components/WeeklyBrief";
import Markdown from "@/components/Markdown";
import { fmtVi } from "@/lib/weeks";
import { useLang } from "@/lib/i18n";

// Trang public chỉ-xem, không cần đăng nhập
export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  const { t } = useLang();
  const q = trpc.share.resolve.useQuery({ token: token ?? "" }, { enabled: !!token, retry: false });
  const [detailAction, setDetailAction] = useState<ActionWithNotes | null>(null);
  const attCountsQuery = trpc.attachment.counts.useQuery();
  const attachmentCounts = (attCountsQuery.data ?? {}) as Record<number, number>;

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex items-center gap-2.5 h-14 px-4 border-b border-border bg-card">
        <span className="grid place-items-center size-7 rounded-sm bg-primary text-primary-foreground">
          <CalendarRange className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold leading-tight">{t("appName")}</p>
          <p className="text-[11px] text-muted-foreground leading-tight">{t("sharedView")}</p>
        </div>
      </header>

      <main className="p-3 md:p-5">
        {q.isLoading ? (
          <div className="grid place-items-center py-24">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : q.data == null ? (
          <div className="grid place-items-center py-24 text-center">
            <div>
              <p className="font-semibold">{t("linkInvalid")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("linkInvalidHint")}</p>
            </div>
          </div>
        ) : q.data.type === "workplan" ? (
          <div className="space-y-3">
            <h1 className="text-lg font-bold tracking-tight">{t("weeklyWorkplan")}</h1>
            <WorkplanGrid
              actions={q.data.actions as ActionWithNotes[]}
              sections={q.data.sections as Section[]}
              readOnly
              onOpenDetail={(a) => setDetailAction(a)}
              attachmentCounts={attachmentCounts}
            />
            <ActionDetailPanel action={detailAction} readOnly onClose={() => setDetailAction(null)} />
          </div>
        ) : q.data.type === "brief" ? (
          <div className="mx-auto max-w-5xl space-y-3">
            <h1 className="text-lg font-bold tracking-tight">{t("briefTitle")}</h1>
            <WeeklyBrief actions={q.data.actions as ActionWithNotes[]} sections={q.data.sections as Section[]} />
          </div>
        ) : (
          <SharedMeeting meeting={q.data.meeting as Meeting} />
        )}
      </main>
    </div>
  );
}

function SharedMeeting({ meeting }: { meeting: Meeting }) {
  const { t } = useLang();
  const mom = meeting.momVi || meeting.momEn || "";
  const hasSecondVersion = !!(meeting.momVi && meeting.momEn && meeting.momVi !== meeting.momEn);
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div>
        <h1 className="text-lg font-bold tracking-tight">{meeting.title}</h1>
        <p className="text-xs text-muted-foreground font-mono">{fmtVi(meeting.meetingDate)}</p>
      </div>
      <div className="rounded-md border border-border bg-card p-4">
        {mom ? <Markdown>{mom}</Markdown> : <p className="text-sm text-muted-foreground">{t("noMom")}</p>}
      </div>
      {hasSecondVersion && (
        <details className="rounded-md border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium">English version</summary>
          <div className="mt-3">
            <Markdown>{meeting.momEn!}</Markdown>
          </div>
        </details>
      )}
    </div>
  );
}
