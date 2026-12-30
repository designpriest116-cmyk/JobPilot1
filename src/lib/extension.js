import { headerOf } from "@/lib/tailored-cv";

// Talks to the JobPilot browser extension, if it is installed. It only ever receives the one
// application the user chose, never their sign-in.
export const hasExtension = () => Boolean(document.documentElement.dataset.jobpilotExtension);

const link = (text, pattern) => {
  const found = String(text).match(pattern)?.[0] || "";
  return found && !/^https?:/i.test(found) ? `https://${found}` : found;
};

export function extensionPack({ draft, profile, cv, letter, cvPdf, letterPdf }) {
  const header = headerOf(cv);
  return {
    draftId: draft.id,
    title: draft.job_title,
    company: draft.company,
    url: draft.source_url,
    person: {
      name: profile?.full_name || header.split("\n")[0] || "",
      email: profile?.email || "",
      phone: profile?.phone || "",
      city: profile?.city || "",
      country: profile?.country || "",
      linkedin: link(header, /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w\-%]+/i),
      github: link(header, /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i),
      website: link(header, /(?:https?:\/\/)?(?:www\.)?(?:behance\.net|dribbble\.com)\/[\w-]+/i),
    },
    letter,
    cvPdf,
    letterPdf,
  };
}

// Resolves to true once the extension has the application and is opening the employer's page.
export function sendToExtension(pack) {
  const id = crypto.randomUUID();
  return new Promise((resolve) => {
    const finish = (ok) => {
      window.removeEventListener("message", listen);
      clearTimeout(timer);
      resolve(ok);
    };
    const listen = (event) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.type === "jobpilot:fill-result" && event.data.id === id) finish(Boolean(event.data.ok));
    };
    const timer = setTimeout(() => finish(false), 5000);
    window.addEventListener("message", listen);
    window.postMessage({ type: "jobpilot:fill", id, pack }, window.location.origin);
  });
}
