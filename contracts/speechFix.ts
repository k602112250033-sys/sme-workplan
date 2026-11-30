// contracts/speechFix.ts — chuẩn hóa transcript speech-to-text.
// Web Speech API thường phiên âm từ viết tắt tiếng Anh theo cách đọc tiếng Việt
// (vd "en ti bi" thay vì "NTB", "ca sa" thay vì "CASA"). Module này ghép các âm
// đánh vần đó lại thành từ viết tắt gốc để transcript sạch trước khi tạo MoM.

/** Âm tiếng Việt thường dùng để đọc MỘT chữ cái tiếng Anh → chữ cái đó.
 *  Cố ý loại các âm quá dễ nhầm với từ tiếng Việt phổ biến: "đi"/"di" (D),
 *  "a" (R), "ô" (O) — các trường hợp này xử lý bằng cụm cố định bên dưới. */
const LETTER_SYLLABLES: Record<string, string> = {
  en: "N",
  ên: "N",
  em: "M",
  êm: "M",
  ép: "F",
  ep: "F",
  ét: "S",
  et: "S",
  gi: "G",
  pi: "P",
  ti: "T",
  xi: "C",
  xì: "X",
  ích: "X",
  ich: "X",
  vi: "V",
  bi: "B",
  ai: "I",
  i: "E",
  ây: "A",
  ay: "A",
  ê: "A",
  âu: "O",
  au: "O",
  eờ: "L",
  lờ: "L",
  hát: "H",
  ếch: "H",
  kiu: "Q",
  dét: "Z",
  det: "Z",
  gây: "J",
  giây: "J",
  diu: "U",
  oai: "Y",
};

/** Các từ viết tắt quen thuộc trong nghiệp vụ — dùng để (1) duyệt chuỗi 2 âm
 *  (chỉ ghép khi kết quả là từ viết tắt có thật) và (2) viết hoa dạng lowercase
 *  đứng một mình (vd "casa" → "CASA"). */
const KNOWN_ABBREVS: Record<string, string> = {
  ntb: "NTB",
  etb: "ETB",
  bbc: "BBC",
  tcb: "TCB",
  sme: "SME",
  kpi: "KPI",
  toi: "TOI",
  sla: "SLA",
  nim: "NIM",
  crm: "CRM",
  kyc: "KYC",
  npl: "NPL",
  casa: "CASA",
  cvp: "CVP",
  moa: "MOA",
  apac: "APAC",
  pns: "PNS",
  ccb: "CCB",
  fx: "FX",
  bo: "BO",
  rm: "RM",
  it: "IT",
  pnp: "PnP",
};

/** Không tự viết hoa khi đứng một mình vì trùng từ tiếng Anh thường ("it");
 *  vẫn được ghép khi xuất hiện trong chuỗi đánh vần ("ai ti" → IT). */
const SKIP_STANDALONE = new Set(["it"]);

/** Cụm cố định chứa âm bị loại khỏi bảng trên ("ô") hoặc cách đọc đặc biệt. */
const PHRASE_FIXES: Array<[RegExp, string]> = [
  [/(?<![\p{L}])(?:em|mờ)\s+[oô]\s+ây(?![\p{L}])/giu, "MOA"],
  [/(?<![\p{L}])ca\s+sa(?![\p{L}])/giu, "CASA"],
  [/(?<![\p{L}])s\s+và\s+p(?![\p{L}])/giu, "S&P"],
  [/(?<![\p{L}])ét\s+và\s+pi(?![\p{L}])/giu, "S&P"],
];

const TOKEN_RE = /[\p{L}]+|[^\p{L}]+/gu;
const WORD_RE = /^[\p{L}]+$/u;
/** Dấu phân tách hợp lệ giữa các âm đánh vần — chỉ khoảng trắng/gạch ngang
 *  (không gồm dấu chấm/phẩy để không nối qua ranh giới câu). */
const SEP_RE = /^[\s-]+$/;

function tokenToLetter(tok: string): string | null {
  const t = tok.toLowerCase();
  // Ưu tiên bảng âm tiết trước: "i" là cách đọc phiên âm của chữ E,
  // không phải chữ I đứng một mình.
  if (LETTER_SYLLABLES[t]) return LETTER_SYLLABLES[t];
  if (/^[a-z]$/.test(t)) return t.toUpperCase();
  return null;
}

/**
 * Chuẩn hóa một đoạn transcript:
 * 1. Thay cụm cố định ("em ô ây" → MOA, "ca sa" → CASA, "s và p" → S&P).
 * 2. Ghép chuỗi đánh vần 2–5 âm liền nhau thành từ viết tắt ("en ti bi" → NTB,
 *    "i ti bi" → ETB, "ép ích" → FX, "bi bi xi" → BBC, "N T B" → NTB).
 *    Tiếng Việt tách âm tiết bằng khoảng trắng nên phải quét theo cụm token,
 *    không dùng regex một cụm được.
 * 3. Viết hoa các từ viết tắt quen thuộc đang ở dạng lowercase ("kpi" → KPI).
 * Không đụng vào phần còn lại của câu.
 */
export function normalizeTranscript(text: string): string {
  let out = text;
  for (const [re, rep] of PHRASE_FIXES) out = out.replace(re, rep);

  const tokens = out.match(TOKEN_RE) ?? [];
  const result: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    // Tìm một "run": tối đa 5 token từ, mỗi token đều là một âm đọc chữ cái,
    // nối nhau chỉ bằng khoảng trắng hoặc gạch ngang.
    if (WORD_RE.test(tokens[i]) && tokenToLetter(tokens[i]) !== null) {
      const wordIdx: number[] = [i];
      let j = i;
      while (
        wordIdx.length < 8 &&
        j + 2 < tokens.length &&
        SEP_RE.test(tokens[j + 1]) &&
        WORD_RE.test(tokens[j + 2]) &&
        tokenToLetter(tokens[j + 2]) !== null
      ) {
        wordIdx.push(j + 2);
        j += 2;
      }
      if (wordIdx.length >= 2) {
        // Tham lam: thử cụm dài trước; cụm 2 âm chỉ ghép khi là từ viết tắt đã biết.
        let k = 0;
        const words = wordIdx.map((idx) => tokens[idx]);
        while (k < words.length) {
          let chosen: { text: string; len: number } | null = null;
          for (let len = Math.min(5, words.length - k); len >= 2; len--) {
            const joined = words
              .slice(k, k + len)
              .map((w) => tokenToLetter(w)!)
              .join("");
            const canon = KNOWN_ABBREVS[joined.toLowerCase()];
            if (canon) {
              chosen = { text: canon, len };
              break;
            }
            if (len === 3) {
              // 3 âm liền nhau gần như chắc chắn là đánh vần — ghép cả khi chưa biết.
              chosen = { text: canon ?? joined, len };
              break;
            }
          }
          if (chosen) {
            result.push(chosen.text);
            k += chosen.len;
            // Còn âm tiếp sau trong run: thêm khoảng trắng ngăn hai từ viết tắt dính nhau.
            if (k < words.length) result.push(" ");
          } else {
            // Không ghép được: giữ nguyên token gốc và dấu phân tách sau nó.
            result.push(tokens[wordIdx[k]]);
            if (k + 1 < words.length) result.push(tokens[wordIdx[k] + 1]);
            k += 1;
          }
        }
        i = wordIdx[k - 1] + 1;
        continue;
      }
    }
    result.push(tokens[i]);
    i += 1;
  }
  out = result.join("");

  for (const [key, canon] of Object.entries(KNOWN_ABBREVS)) {
    if (SKIP_STANDALONE.has(key)) continue;
    out = out.replace(new RegExp(`(?<![\\p{L}])${key}(?![\\p{L}])`, "giu"), canon);
  }
  return out;
}
