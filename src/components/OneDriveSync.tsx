import { useState } from "react";
import { Cloud, CloudOff, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useLang } from "@/lib/i18n";
import {
  getClientId, setClientId, isConnected, disconnectOneDrive,
  startOneDriveLogin, getAutoSync, setAutoSync,
} from "@/lib/onedrive";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function OneDriveSync({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useLang();
  const [clientId, setClientIdState] = useState(getClientId());
  const [connected, setConnected] = useState(isConnected());
  const [autoSync, setAutoSyncState] = useState(getAutoSync());
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="size-4 text-primary" /> {t("odTitle")}
          </DialogTitle>
        </DialogHeader>

        <p className="text-xs text-muted-foreground">{t("odDesc")}</p>

        <div>
          <Label htmlFor="od-cid">{t("odClientId")}</Label>
          <Input
            id="od-cid"
            value={clientId}
            onChange={(e) => setClientIdState(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            className="mt-1 font-mono text-xs min-h-11"
            disabled={connected}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{t("odClientIdHint")}</p>
        </div>

        {connected ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              <Cloud className="size-4" /> {t("odConnected")}
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => {
                  setAutoSync(e.target.checked);
                  setAutoSyncState(e.target.checked);
                }}
                className="size-4 accent-primary"
              />
              {t("odAutoSync")}
            </label>
            <p className="text-[11px] text-muted-foreground">{t("odAutoSyncHint")}</p>
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => {
                disconnectOneDrive();
                setConnected(false);
                toast.success(t("odDisconnected"));
              }}
            >
              <CloudOff className="size-4" /> {t("odDisconnect")}
            </Button>
          </div>
        ) : (
          <Button
            className="min-h-11"
            disabled={!clientId.trim() || busy}
            onClick={async () => {
              setClientId(clientId);
              setBusy(true);
              try {
                await startOneDriveLogin();
              } catch (e) {
                setBusy(false);
                toast.error(e instanceof Error ? e.message : t("odFail"));
              }
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {t("odConnect")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
