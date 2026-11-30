import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

// useMicLevel — mở mic với autoGainControl/noiseSuppression/echoCancellation và
// đo mức âm thanh realtime (RMS → 0..1) để người dùng THẤY mic có thu được tiếng
// không. SpeechRecognition tự thu âm riêng nên stream này chỉ để hiển thị mức
// tín hiệu + cảnh báo khi tiếng quá nhỏ (nguyên nhân chính làm mất nội dung).

export interface MicLevel {
  active: boolean;
  /** Mức tín hiệu 0..1 (đã khuếch đại để dễ nhìn). */
  level: number;
  /** true khi tín hiệu yếu liên tục trong lúc đang bật — nghĩa là STT sẽ bỏ sót. */
  lowSignal: boolean;
  error: "mic-denied" | null;
  /** Timestamp lần cuối phát hiện có tiếng nói — dùng cho watchdog khởi động lại STT. */
  lastLoudAt: RefObject<number>;
  start: () => Promise<void>;
  stop: () => void;
}

const LOW_THRESHOLD = 0.06;
const LOW_GRACE_MS = 4000; // im lặng quá 4s mới cảnh báo

export function useMicLevel(): MicLevel {
  const [active, setActive] = useState(false);
  const [level, setLevel] = useState(0);
  const [lowSignal, setLowSignal] = useState(false);
  const [error, setError] = useState<"mic-denied" | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const lastLoudRef = useRef<number>(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setActive(false);
    setLevel(0);
    setLowSignal(false);
  }, []);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true, // tăng độ nhạy với tiếng nói nhỏ
        },
      });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      lastLoudRef.current = Date.now();

      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        // RMS lời nói bình thường ~0.02–0.2; nhân hệ số cho thanh level dễ đọc
        const v = Math.min(1, rms * 6);
        setLevel(v);
        const now = Date.now();
        if (v >= LOW_THRESHOLD) lastLoudRef.current = now;
        setLowSignal(now - lastLoudRef.current > LOW_GRACE_MS);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
      setError(null);
      setActive(true);
    } catch {
      setError("mic-denied");
      setActive(false);
    }
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void ctxRef.current?.close().catch(() => {});
    },
    [],
  );

  return { active, level, lowSignal, error, lastLoudAt: lastLoudRef, start, stop };
}
