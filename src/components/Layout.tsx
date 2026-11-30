import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { CalendarRange, ClipboardList, Cloud, FileUp, Mic, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLang, type DictKey } from "@/lib/i18n";
import { isConnected } from "@/lib/onedrive";
import OneDriveSync from "@/components/OneDriveSync";

const NAV: { to: string; key: DictKey; icon: LucideIcon; end?: boolean }[] = [
  { to: "/", key: "navWorkplan", icon: CalendarRange, end: true },
  { to: "/meetings", key: "navMeetings", icon: Mic },
  { to: "/surveys", key: "navSurveys", icon: ClipboardList },
  { to: "/import", key: "navImport", icon: FileUp },
];

function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={cn("flex items-center rounded-md border border-border bg-background p-0.5", className)}>
      {(["en", "vi"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          className={cn(
            "min-h-8 min-w-10 rounded px-2 text-xs font-semibold uppercase transition-colors",
            lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export default function Layout() {
  const { t } = useLang();
  const [odOpen, setOdOpen] = useState(false);
  const odConnected = isConnected();
  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar-background sticky top-0 h-dvh">
        <Link to="/" className="flex items-center gap-2.5 px-5 h-14 border-b border-sidebar-border">
          <span className="grid place-items-center size-7 rounded-sm bg-primary text-primary-foreground">
            <CalendarRange className="size-4" />
          </span>
          <span className="font-semibold text-sm tracking-tight">{t("appName")}</span>
        </Link>
        <nav className="flex-1 p-3 space-y-0.5">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-md px-3 min-h-11 text-sm font-medium transition-colors duration-150",
                  isActive
                    ? "bg-sidebar-accent text-primary"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/60",
                )
              }
            >
              <n.icon className="size-4" />
              {t(n.key)}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-sidebar-border space-y-3">
          <button
            type="button"
            onClick={() => setOdOpen(true)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-3 min-h-11 text-sm font-medium transition-colors",
              odConnected ? "text-emerald-700 hover:bg-sidebar-accent/60" : "text-sidebar-foreground hover:bg-sidebar-accent/60",
            )}
          >
            <Cloud className="size-4" />
            {odConnected ? t("odConnectedShort") : t("odConnectShort")}
          </button>
          <LangToggle />
          <p className="micro-label">{t("tagline")}</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-20 flex items-center gap-2 h-14 px-4 border-b border-sidebar-border bg-sidebar-background/95 backdrop-blur">
        <span className="grid place-items-center size-7 rounded-sm bg-primary text-primary-foreground">
          <CalendarRange className="size-4" />
        </span>
        <span className="font-semibold text-sm flex-1">{t("appName")}</span>
        <button
          type="button"
          onClick={() => setOdOpen(true)}
          className={cn("grid size-9 place-items-center rounded-md", odConnected ? "text-emerald-700" : "text-muted-foreground")}
          aria-label="OneDrive"
        >
          <Cloud className="size-4" />
        </button>
        <LangToggle />
      </header>

      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <Outlet />
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 grid grid-cols-4 border-t border-sidebar-border bg-sidebar-background pb-[env(safe-area-inset-bottom)]">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-1 min-h-14 text-[10px] font-medium",
                isActive ? "text-primary" : "text-muted-foreground",
              )
            }
          >
            <n.icon className="size-5" />
            {t(n.key)}
          </NavLink>
        ))}
      </nav>
      <OneDriveSync open={odOpen} onOpenChange={setOdOpen} />
    </div>
  );
}
