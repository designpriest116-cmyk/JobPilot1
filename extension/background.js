// Keeps the one application being filled in. Session storage lives in memory: it is cleared
// when the browser closes and web pages cannot read it.
const APP = new URL(chrome.runtime.getManifest().content_scripts[0].matches[0].replace(/\*$/, ""));

// Compared without the port, which match patterns (and so the manifest) cannot hold.
const isApp = (origin) => {
  try {
    const url = new URL(origin);
    return url.protocol === APP.protocol && url.hostname === APP.hostname;
  } catch {
    return false;
  }
};

const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");
const pdf = (value) => (typeof value === "string" && value.length < 4_000_000 && /^JVBERi[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : "");
const webUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

function clean(pack) {
  const person = pack?.person || {};
  return {
    draftId: text(pack?.draftId, 120),
    title: text(pack?.title, 300),
    company: text(pack?.company, 300),
    url: webUrl(pack?.url),
    person: Object.fromEntries(
      ["name", "email", "phone", "city", "country", "linkedin", "github", "website"].map((key) => [key, text(person[key], 300)]),
    ),
    letter: text(pack?.letter, 12000),
    cvPdf: pdf(pack?.cvPdf),
    letterPdf: pdf(pack?.letterPdf),
    savedAt: Date.now(),
  };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "fill" || sender.id !== chrome.runtime.id || !isApp(sender.origin)) return;
  const pack = { ...clean(message.pack), app: sender.origin };
  if (!pack.draftId || !pack.url || !pack.cvPdf) {
    respond({ ok: false });
    return;
  }
  (async () => {
    await chrome.storage.session.set({ pack });
    await chrome.action.setBadgeText({ text: "1" });
    await chrome.tabs.create({ url: pack.url });
    respond({ ok: true });
  })().catch(() => respond({ ok: false }));
  return true; // the answer comes later
});
