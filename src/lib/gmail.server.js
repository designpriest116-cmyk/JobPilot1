// Gmail access: reads career mail for the communication centre, and sends an application
// the user has approved or allowed by their automatic sending limits. Nothing else is written, changed or deleted.
// Runs only on the server: the OAuth token never reaches the browser.

const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

// Kept deliberately narrow: JobPilot only looks for messages about applications,
// interviews, assessments and recruiter contact. The query is shown in the UI.
export const CAREER_QUERY =
  'newer_than:60d (application OR interview OR recruiter OR assessment OR offer OR "your application" OR hiring OR "next steps")';

const MAX_BODY = 12000;

export async function gmailFetch(accessToken, path) {
  const response = await fetch(`${GMAIL_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (response.status === 401 || response.status === 403) {
    throw Object.assign(new Error("Gmail access expired. Reconnect your account."), { status: 401 });
  }
  if (!response.ok) throw new Error(`Gmail ${response.status}`);
  return response.json();
}

export async function listMessageIds(accessToken, { maxResults = 25 } = {}) {
  const params = new URLSearchParams({
    q: CAREER_QUERY,
    maxResults: String(Math.min(Math.max(maxResults, 1), 50)),
  });
  const data = await gmailFetch(accessToken, `/messages?${params.toString()}`);
  return (data.messages || []).map((message) => message.id);
}

export async function getMessage(accessToken, id) {
  const params = new URLSearchParams({
    format: "full",
    metadataHeaders: "",
  });
  return gmailFetch(accessToken, `/messages/${encodeURIComponent(id)}?format=full&${params.toString()}`);
}

export async function getProfile(accessToken) {
  return gmailFetch(accessToken, "/profile");
}

const decodeBase64Url = (value) => {
  if (!value) return "";
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder("utf-8").decode(bytes);
};

const headerValue = (headers, name) => {
  const match = (headers || []).find((header) => String(header.name).toLowerCase() === name.toLowerCase());
  return match ? String(match.value || "") : "";
};

const stripHtml = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const findBody = (payload) => {
  if (!payload) return { plain: "", html: "" };
  const collect = (part, acc) => {
    if (!part) return acc;
    const mime = String(part.mimeType || "");
    const data = part.body?.data;
    if (data && mime === "text/plain") acc.plain += decodeBase64Url(data);
    if (data && mime === "text/html") acc.html += decodeBase64Url(data);
    (part.parts || []).forEach((child) => collect(child, acc));
    return acc;
  };
  return collect(payload, { plain: "", html: "" });
};

export function normalizeMessage(message) {
  const headers = message.payload?.headers || [];
  const body = findBody(message.payload);
  const text = (body.plain || stripHtml(body.html) || decodeBase64Url(message.payload?.body?.data || ""))
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, MAX_BODY);

  const internal = Number(message.internalDate);
  const received = Number.isFinite(internal) && internal > 0 ? new Date(internal).toISOString() : new Date().toISOString();

  return {
    gmail_message_id: message.id,
    gmail_thread_id: message.threadId || "",
    subject: headerValue(headers, "Subject") || "(no subject)",
    from_address: headerValue(headers, "From"),
    received_date: received,
    snippet: String(message.snippet || text.slice(0, 180)).slice(0, 300),
    body: text,
  };
}

// ---------------------------------------------------------------------------
// SENDING
// ---------------------------------------------------------------------------

const toBase64 = (text) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const wrap = (base64) => base64.replace(/.{76}/g, "$&\r\n");

// A header may never contain a line break: that is how extra recipients get injected.
const headerText = (value) => String(value || "").replace(/[\r\n\t]+/g, " ").trim();

const encodedHeader = (value) => {
  const text = headerText(value);
  if (/^[\x20-\x7e]*$/.test(text)) return text;
  // RFC 2047 words hold at most 75 characters, so split by code point into short chunks.
  const chunks = [];
  let chunk = "";
  for (const char of text) {
    if (new TextEncoder().encode(chunk + char).length > 42) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += char;
  }
  if (chunk) chunks.push(chunk);
  return chunks.map((part) => `=?UTF-8?B?${toBase64(part)}?=`).join("\r\n ");
};

const fileName = (value) =>
  headerText(value)
    .normalize("NFKD")
    .replace(/[^\w. -]+/g, "")
    .trim() || "document.pdf";

export function buildMessage({ to, subject, text, attachments = [] }) {
  const boundary = `jobpilot_${crypto.randomUUID().replace(/-/g, "")}`;
  const parts = [
    `To: ${headerText(to)}`,
    `Subject: ${encodedHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap(toBase64(String(text || "").replace(/\r?\n/g, "\r\n"))),
  ];
  for (const attachment of attachments) {
    const name = fileName(attachment.filename);
    parts.push(
      `--${boundary}`,
      `Content-Type: application/pdf; name="${name}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${name}"`,
      "",
      wrap(attachment.base64),
    );
  }
  parts.push(`--${boundary}--`, "");
  return parts.join("\r\n");
}

// Resolves to an outcome instead of throwing, because the caller has to tell "not sent"
// from "maybe sent": retrying the second could email an employer twice.
//   sent | reconnect | no_permission | rejected | unknown
export async function sendMessage(accessToken, message) {
  let response;
  try {
    response = await fetch("https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "message/rfc822" },
      body: buildMessage(message),
    });
  } catch {
    return { outcome: "unknown" };
  }
  if (response.ok) {
    const sent = await response.json().catch(() => ({}));
    return { outcome: "sent", id: sent.id || "", threadId: sent.threadId || "" };
  }
  if (response.status >= 500) return { outcome: "unknown" };
  if (response.status === 401) return { outcome: "reconnect" };
  const detail = await response.text().catch(() => "");
  if (response.status === 403 && /insufficient|scope/i.test(detail)) return { outcome: "no_permission" };
  return { outcome: "rejected", status: response.status };
}
