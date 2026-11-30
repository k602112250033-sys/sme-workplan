import { useCallback, useEffect, useRef, useState } from "react";

// Web Speech API (SpeechRecognition) — nhận diện giọng nói real-time trên trình duyệt.
// Hỗ trợ tốt nhất trên Chrome/Edge; chọn ngôn ngữ vi-VN hoặc en-US.
//
// Chrome đôi khi "chết lặng": vẫn ở trạng thái recording nhưng không bắn kết quả
// nữa (nghe ngắt quãng). Hook expose lastResultAt + kick() để trang meeting tự
// khởi động lại engine khi phát hiện: mic vẫn có tiếng nói nhưng lâu không có kết quả.

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: unknown) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** Cụm từ nghiệp vụ được boost để engine ưu tiên nhận diện (contextual biasing). */
const BIASED_PHRASES = [
  "NTB",
  "ETB",
  "CASA",
  "MOA",
  "FX",
  "BBC",
  "SME",
  "KPI",
  "TOI",
  "NIM",
  "KYC",
  "NPL",
  "CVP",
  "TCB",
  "RM",
  "APAC",
  "PnP",
  "lending",
  "New to Bank",
  "Existing to Bank",
];

export function useSpeechRecognition(lang: string) {
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const finalCbRef = useRef<(text: string) => void>(() => {});
  const wantRecordingRef = useRef(false);
  /** Timestamp của lần cuối engine trả kết quả (interim hoặc final). */
  const lastResultAtRef = useRef(0);

  const stop = useCallback(() => {
    wantRecordingRef.current = false;
    setRecording(false);
    setInterim("");
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      // Gỡ handler TRƯỚC khi abort để sự kiện kết thúc không bắn thêm chữ cũ
      // vào màn hình (nguyên nhân "chưa bấm đã thấy transcript").
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.abort();
      } catch {
        /* noop */
      }
    }
  }, []);

  const begin = useCallback(() => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setError("unsupported");
      return;
    }
    // Dọn engine cũ trước khi tạo engine mới — tránh hai instance chồng nhau,
    // và tránh engine cũ (sắp tắt) nuốt mất lệnh start của engine mới.
    const old = recRef.current;
    if (old) {
      old.onresult = null;
      old.onend = null;
      old.onerror = null;
      try {
        old.abort();
      } catch {
        /* noop */
      }
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    // Contextual biasing (Web Speech spec mới, Chrome 139+): nhét cụm từ nghiệp vụ
    // vào engine để nó ưu tiên nhận diện đúng ngay từ đầu — cùng cơ chế các công cụ
    // AI meeting notes dùng cho tên riêng/thuật ngữ.
    try {
      const phrases = (rec as unknown as { phrases?: { add?: (p: { phrase: string; boost: number }) => void } }).phrases;
      if (phrases && typeof phrases.add === "function") {
        for (const phrase of BIASED_PHRASES) phrases.add({ phrase, boost: 10.0 });
      }
    } catch {
      /* engine cũ không hỗ trợ — bỏ qua */
    }
    rec.onresult = (ev: unknown) => {
      const e = ev as { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
      let inter = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalCbRef.current(r[0].transcript);
        else inter += r[0].transcript;
      }
      lastResultAtRef.current = Date.now();
      setInterim(inter);
    };
    rec.onerror = (ev: unknown) => {
      const e = ev as { error?: string };
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError("mic-denied");
        wantRecordingRef.current = false;
        setRecording(false);
      } else if (e.error !== "aborted" && e.error !== "no-speech") {
        setError(e.error ?? "unknown");
      }
    };
    rec.onend = () => {
      // Chrome tự ngắt sau một khoảng im lặng — tự nối lại khi user vẫn muốn ghi.
      // Nhưng phải chờ engine thật sự kết thúc (onend) rồi mới được start lại,
      // start() ngay trên engine đang dở sẽ ném lỗi và nuốt mất lệnh.
      if (!wantRecordingRef.current) {
        setRecording(false);
        setInterim("");
        return;
      }
      if (recRef.current !== rec) return; // đã bị thay bằng engine mới
      try {
        rec.start();
      } catch {
        // Engine không restart được — dựng engine mới hẳn thay vì bỏ mặc im lặng.
        setTimeout(() => {
          if (wantRecordingRef.current && recRef.current === rec) begin();
        }, 150);
      }
    };
    recRef.current = rec;
    lastResultAtRef.current = Date.now();
    try {
      rec.start();
      setRecording(true);
    } catch {
      setError("unknown");
    }
  }, [lang]);

  const start = useCallback(
    (onFinal: (text: string) => void) => {
      if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
        setError("unsupported");
        return;
      }
      finalCbRef.current = onFinal;
      wantRecordingRef.current = true;
      setError(null);
      begin();
    },
    [begin],
  );

  /** Khởi động lại engine khi nó bị "chết lặng" (đang ghi nhưng không trả kết quả). */
  const kick = useCallback(() => {
    if (!wantRecordingRef.current) return;
    try {
      recRef.current?.abort();
    } catch {
      /* noop */
    }
    begin();
  }, [begin]);

  useEffect(
    () => () => {
      wantRecordingRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        /* noop */
      }
    },
    [],
  );

  return { recording, interim, error, start, stop, kick, lastResultAt: lastResultAtRef };
}
