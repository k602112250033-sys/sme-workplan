import { useEffect, useRef, useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { useLang } from "@/lib/i18n";
import Markdown from "@/components/Markdown";

// Markdown tự dịch: nếu UI đang ở ngôn ngữ khác với ngôn ngữ nội dung gốc,
// tự gọi API dịch (backend cache kết quả vào DB nên chỉ dịch 1 lần).
export default function TranslatedMarkdown({
  text,
  sourceLang,
  translate,
  className = "",
}: {
  text: string;
  sourceLang: "vi" | "en";
  translate: (target: "vi" | "en") => Promise<string>;
  className?: string;
}) {
  const { lang, t } = useLang();
  const [translated, setTranslated] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);

  const needsTranslation = !!text.trim() && lang !== sourceLang;

  useEffect(() => {
    if (!needsTranslation) {
      setTranslated(null);
      return;
    }
    const id = ++reqRef.current;
    setLoading(true);
    translate(lang)
      .then((result) => { if (reqRef.current === id) setTranslated(result); })
      .catch(() => { if (reqRef.current === id) setTranslated(null); })
      .finally(() => { if (reqRef.current === id) setLoading(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lang, sourceLang]);

  if (!needsTranslation) return <div className={className}><Markdown>{text}</Markdown></div>;

  return (
    <div className={className}>
      {loading && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> {t("translatingContent")}
        </p>
      )}
      {!loading && translated && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Languages className="size-3.5" /> {t("autoTranslated")}
        </p>
      )}
      <Markdown>{translated ?? text}</Markdown>
    </div>
  );
}
