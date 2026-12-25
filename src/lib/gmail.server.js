// Read-only Gmail access for the communication centre.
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