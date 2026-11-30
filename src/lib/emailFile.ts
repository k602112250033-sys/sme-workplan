// Parser file email (.eml) và PDF phía client — không cần server.
// EML: tách header (Subject/From/Date, decode RFC 2047) + body (multipart, base64, quoted-printable).
// PDF: trích text bằng pdfjs-dist.

export interface ParsedEmail {
  subject: string;
  from: string;
  date: string;
  body: string;
}

// Bỏ tiền tố Re:/Fwd:/Fw: (lặp nhiều lần) để lấy topic gốc của thread.
export function baseTopic(subject: string): string {
  let s = subject.trim();
  for (;;) {
    const next = s.replace(/^(re|fwd?|fw|aw|tr)\s*:\s*/i, "").trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

// ---- RFC 2047 encoded-word decode: =?UTF-8?B?...?= / =?UTF-8?Q?...?= ----
function decodeEncodedWord(word: string): string {
  const m = /^=\?([^?]+)\?([bBqQ])\?([^?]*)\?=$/.exec(word);
  if (!m) return word;
  const [, charset, enc, payload] = m;
  try {
    let bytes: Uint8Array;
    if (enc.toUpperCase() === "B") {
      bytes = Uint8Array.from(atob(payload.replace(/\s/g, "")), (c) => c.charCodeAt(0));
    } else {
      const qp = payload.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_x, h) => String.fromCharCode(parseInt(h, 16)));
      bytes = Uint8Array.from(qp, (c) => c.charCodeAt(0));
    }
    return new TextDecoder(charset.toLowerCase() === "utf-8" ? "utf-8" : charset).decode(bytes);
  } catch {
    return word;
  }
}

function decodeHeader(raw: string): string {
  return raw.replace(/=\?[^?]+\?[bBqQ]\?[^?]*\?=/g, decodeEncodedWord);
}

// ---- quoted-printable / base64 body decode ----
function decodeBody(text: string, encoding: string, charset: string): string {
  try {
    if (/base64/i.test(encoding)) {
      const bytes = Uint8Array.from(atob(text.replace(/\s+/g, "")), (c) => c.charCodeAt(0));
      return new TextDecoder(charset || "utf-8").decode(bytes);
    }
    if (/quoted-printable/i.test(encoding)) {
      const qp = text
        .replace(/=\r?\n/g, "")
        .replace(/=([0-9A-Fa-f]{2})/g, (_x, h) => String.fromCharCode(parseInt(h, 16)));
      const bytes = Uint8Array.from(qp, (c) => c.charCodeAt(0));
      return new TextDecoder(charset || "utf-8").decode(bytes);
    }
  } catch {
    /* fall through: trả nguyên văn */
  }
  return text;
}

function charsetOf(contentType: string): string {
  const m = /charset="?([^";]+)"?/i.exec(contentType);
  return (m?.[1] ?? "utf-8").toLowerCase();
}

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

export function parseEml(raw: string): ParsedEmail {
  const normalized = raw.replace(/\r\n/g, "\n");
  const sep = normalized.indexOf("\n\n");
  const headerBlock = sep >= 0 ? normalized.slice(0, sep) : normalized;
  let rest = sep >= 0 ? normalized.slice(sep + 2) : "";

  // unfold headers (dòng tiếp nối bắt đầu bằng space/tab)
  const headers = new Map<string, string>();
  let lastKey = "";
  for (const line of headerBlock.split("\n")) {
    if (/^[ \t]/.test(line) && lastKey) {
      headers.set(lastKey, headers.get(lastKey) + " " + line.trim());
    } else {
      const idx = line.indexOf(":");
      if (idx > 0) {
        lastKey = line.slice(0, idx).trim().toLowerCase();
        headers.set(lastKey, line.slice(idx + 1).trim());
      }
    }
  }

  const subject = decodeHeader(headers.get("subject") ?? "");
  const from = decodeHeader(headers.get("from") ?? "");
  const date = headers.get("date") ?? "";
  const contentType = headers.get("content-type") ?? "text/plain";
  const encoding = headers.get("content-transfer-encoding") ?? "";

  let body = "";
  const boundaryMatch = /boundary="?([^";]+)"?/i.exec(contentType);
  if (/multipart\//i.test(contentType) && boundaryMatch) {
    const boundary = boundaryMatch[1];
    const parts = rest.split(`--${boundary}`);
    let plain = "";
    let html = "";
    for (const part of parts) {
      const pSep = part.indexOf("\n\n");
      if (pSep < 0) continue;
      const pHead = part.slice(0, pSep).toLowerCase();
      const pBody = part.slice(pSep + 2);
      const ct = /content-type:\s*([^\n;]+)/i.exec(pHead)?.[1] ?? "";
      const ce = /content-transfer-encoding:\s*([^\n]+)/i.exec(pHead)?.[1] ?? "";
      if (/text\/plain/i.test(ct) && !plain) plain = decodeBody(pBody, ce, charsetOf(pHead));
      else if (/text\/html/i.test(ct) && !html) html = decodeBody(pBody, ce, charsetOf(pHead));
    }
    body = plain || (html ? stripHtml(html) : "");
  } else if (/text\/html/i.test(contentType)) {
    body = stripHtml(decodeBody(rest, encoding, charsetOf(contentType)));
  } else {
    body = decodeBody(rest, encoding, charsetOf(contentType));
  }

  const headerLines = [
    subject && `Subject: ${subject}`,
    from && `From: ${from}`,
    date && `Date: ${date}`,
  ].filter(Boolean).join("\n");

  return { subject, from, date, body: `${headerLines}\n\n${body.trim()}`.trim() };
}

// ---- PDF: trích text bằng pdfjs-dist ----
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
    if (text.trim()) pages.push(text.trim());
  }
  return pages.join("\n\n");
}
