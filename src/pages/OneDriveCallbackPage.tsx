import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Cloud, Loader2 } from "lucide-react";
import { finishOneDriveLogin } from "@/lib/onedrive";
import { useLang } from "@/lib/i18n";

// Trang nhận OAuth callback từ Microsoft sau khi user đồng ý quyền OneDrive.
export default function OneDriveCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useLang();
  const [error, setError] = useState("");

  useEffect(() => {
    const code = params.get("code");
    if (!code) {
      setError(params.get("error_description") || "Missing code");
      return;
    }
    finishOneDriveLogin(code)
      .then(() => navigate("/", { replace: true }))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="text-center">
        {error ? (
          <>
            <Cloud className="mx-auto size-8 text-destructive" />
            <p className="mt-2 text-sm font-medium">{t("odFail")}</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">{error}</p>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">{t("odConnecting")}</p>
          </>
        )}
      </div>
    </div>
  );
}
