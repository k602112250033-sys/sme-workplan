// OneDrive sync qua Microsoft Graph — OAuth 2.0 Authorization Code + PKCE (public client, không cần secret).
// An toàn cho SPA: token lưu localStorage của trình duyệt, refresh tự động, app KHÔNG bao giờ giữ mật khẩu.
// User tự đăng ký Azure app (xem huong-dan-onedrive.md) và dán Client ID vào dialog OneDrive trong app.

const LS_CLIENT_ID = "swm-od-clientid";
const LS_TOKENS = "swm-od-tokens";
const LS_VERIFIER = "swm-od-verifier";
const LS_AUTOSYNC = "swm-od-autosync";

export const ONEDRIVE_FOLDER = "SME Workplan";

interface Tokens {
  access_token: string;
  refresh_token?: string;
  expires_at: number; // epoch ms
}

// ---- config ----
export function getClientId(): string {
  return localStorage.getItem(LS_CLIENT_ID) ?? "";
}
export function setClientId(id: string) {
  localStorage.setItem(LS_CLIENT_ID, id.trim());
}
export function getAutoSync(): boolean {
  return localStorage.getItem(LS_AUTOSYNC) === "1";
}
export function setAutoSync(on: boolean) {
  localStorage.setItem(LS_AUTOSYNC, on ? "1" : "0");
}

// ---- token store ----
function loadTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(LS_TOKENS);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}
function saveTokens(t: Tokens) {
  localStorage.setItem(LS_TOKENS, JSON.stringify(t));
}
export function isConnected(): boolean {
  return loadTokens() !== null;
}
export function disconnectOneDrive() {
  localStorage.removeItem(LS_TOKENS);
}

// ---- PKCE ----
function base64url(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function startOneDriveLogin(): Promise<void> {
  const clientId = getClientId();
  if (!clientId) throw new Error("Chưa nhập Client ID");
  const verifierBytes = new Uint8Array(64);
  crypto.getRandomValues(verifierBytes);
  const verifier = base64url(verifierBytes.buffer);
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(LS_VERIFIER, verifier);
  const redirectUri = window.location.origin + "/onedrive-callback";
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "Files.ReadWrite offline_access",
    response_mode: "query",
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  // "common" hỗ trợ cả tài khoản cá nhân (OneDrive) lẫn công ty (OneDrive for Business)
  window.location.href = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params}`;
}

export async function finishOneDriveLogin(code: string): Promise<void> {
  const clientId = getClientId();
  const verifier = sessionStorage.getItem(LS_VERIFIER);
  if (!clientId || !verifier) throw new Error("Thiếu Client ID hoặc phiên đăng nhập đã hết hạn");
  const redirectUri = window.location.origin + "/onedrive-callback";
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
    scope: "Files.ReadWrite offline_access",
  });
  const res = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Đăng nhập thất bại (${res.status})`);
  const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number };
  saveTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000 - 60000,
  });
  sessionStorage.removeItem(LS_VERIFIER);
  await ensureFolder();
}

async function refreshTokens(): Promise<Tokens> {
  const tokens = loadTokens();
  if (!tokens?.refresh_token) throw new Error("Chưa kết nối OneDrive");
  const body = new URLSearchParams({
    client_id: getClientId(),
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
    scope: "Files.ReadWrite offline_access",
  });
  const res = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    disconnectOneDrive();
    throw new Error("Phiên OneDrive hết hạn — kết nối lại");
  }
  const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number };
  const next: Tokens = {
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? tokens.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000 - 60000,
  };
  saveTokens(next);
  return next;
}

async function accessToken(): Promise<string> {
  const tokens = loadTokens();
  if (!tokens) throw new Error("Chưa kết nối OneDrive");
  if (Date.now() < tokens.expires_at) return tokens.access_token;
  return (await refreshTokens()).access_token;
}

// ---- Graph API ----
async function graph(path: string, init?: RequestInit): Promise<Response> {
  const token = await accessToken();
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`OneDrive lỗi ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

async function ensureFolder(): Promise<void> {
  await graph("/me/drive/root/children", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: ONEDRIVE_FOLDER,
      folder: {},
      "@microsoft.graph.conflictBehavior": "fail",
    }),
  }).catch(() => {
    /* folder đã tồn tại — bỏ qua */
  });
}

function sanitize(name: string): string {
  return name.replace(/[\\/:*?"<>|#%]+/g, "-").slice(0, 120).trim() || "untitled";
}

// Upload (hoặc ghi đè) 1 file text vào thư mục "SME Workplan".
export async function uploadToOneDrive(filename: string, content: string): Promise<void> {
  const path = `/me/drive/root:/${encodeURIComponent(ONEDRIVE_FOLDER)}/${encodeURIComponent(sanitize(filename))}:/content`;
  await graph(path, {
    method: "PUT",
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
    body: content,
  });
}

// ---- auto-sync hooks (no-op khi chưa kết nối hoặc tắt auto-sync) ----
export function syncSurveyToOneDrive(s: {
  customerName: string; mst: string; industry: string; persona: string; objective: string;
  surveyDate: string; notes: string | null; transcript: string | null; summary: string | null;
}): void {
  if (!isConnected() || !getAutoSync()) return;
  const md = [
    `# Khảo sát KH — ${s.customerName || "(chưa tên)"}`,
    "",
    `- **MST:** ${s.mst || "—"}`,
    `- **Ngành nghề:** ${s.industry || "—"}`,
    `- **Chân dung KH:** ${s.persona || "—"}`,
    `- **Mục tiêu:** ${s.objective || "—"}`,
    `- **Ngày:** ${s.surveyDate}`,
    "",
    "## Bản tóm tắt (AI)",
    s.summary || "_(chưa có)_",
    "",
    "## Ghi chú tay",
    s.notes || "_(chưa có)_",
    "",
    "## Transcript",
    s.transcript || "_(chưa có)_",
    "",
  ].join("\n");
  void uploadToOneDrive(`KS_${s.customerName || "KH"}_${s.surveyDate}.md`, md).catch(() => {});
}

export function syncMeetingToOneDrive(m: {
  title: string; meetingDate: string; notes: string | null; transcript: string | null; momVi: string | null;
}): void {
  if (!isConnected() || !getAutoSync()) return;
  const md = [
    `# Biên bản họp — ${m.title}`,
    "",
    `- **Ngày:** ${m.meetingDate}`,
    "",
    "## Biên bản (MoM)",
    m.momVi || "_(chưa có)_",
    "",
    "## Ghi chú tay",
    m.notes || "_(chưa có)_",
    "",
    "## Transcript",
    m.transcript || "_(chưa có)_",
    "",
  ].join("\n");
  void uploadToOneDrive(`MoM_${sanitize(m.title)}_${m.meetingDate}.md`, md).catch(() => {});
}
