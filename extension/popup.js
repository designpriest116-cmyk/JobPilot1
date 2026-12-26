import { isExpired, siteStatus } from "./rules.js";

const main = document.getElementById("main");
const APP_ORIGIN = new URL(chrome.runtime.getManifest().content_scripts[0].matches[0].replace(/\*$/, "")).origin;

// Page and job text is untrusted, so it only ever goes in as text.
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const list = (items) => {
  const ul = document.createElement("ul");
  ul.append(...items.map((item) => el("li", item)));
  return ul;
};
const button = (text, onclick, primary) => el("button", text, { type: "button", onclick, className: primary ? "main" : "" });

async function forget() {
  await chrome.storage.session.remove("pack");
  await chrome.action.setBadgeText({ text: "" });
}

function showEmpty() {
  main.replaceChildren(
    el("h1", "No application ready"),
    el("p", "In JobPilot, open an application and choose “Fill the employer's form”."),
    button("Open JobPilot", () => openJobPilot("/apply"), true),
  );
}

async function openJobPilot(path, origin = APP_ORIGIN) {
  await chrome.tabs.create({ url: `${origin}${path}` });
  window.close();
}

// Runs inside the page.
const runFill = (pack) => globalThis.JobPilotFill.fill(pack);

async function fillPage(tab, pack) {
  const target = { tabId: tab.id, allFrames: true };
  await chrome.scripting.executeScript({ target, files: ["fill.js"] });
  const frames = await chrome.scripting.executeScript({ target, func: runFill, args: [pack] });
  const results = frames.map((frame) => frame.result).filter(Boolean);
  return {
    filled: [...new Set(results.flatMap((result) => result.filled))],
    left: [...new Set(results.flatMap((result) => result.left))],
  };
}

function showResult(pack, tab, { filled, left }) {
  const parts = [];
  if (filled.length) {
    parts.push(el("h1", "Check everything, then submit it yourself"), el("h2", "Filled in"), el("p", filled.join(", ")));
    if (left.length) parts.push(el("h2", "Left for you"), list(left));
    else parts.push(el("p", "No other required fields were found, but look over the whole form.", { className: "muted" }));
  } else {
    parts.push(
      el("h1", "Nothing was filled in"),
      el("p", "Open the page that shows the application form and try again. Some sites do not allow this, and boxes you have already filled are never changed."),
    );
  }
  if (filled.length) {
    parts.push(
      button("I submitted it: record it in JobPilot", async () => {
        await forget();
        await openJobPilot(`/apply?draft=${encodeURIComponent(pack.draftId)}`, pack.app);
      }, true),
    );
  }
  parts.push(button("Fill this page again", () => run(pack, tab)));
  main.replaceChildren(...parts);
}

async function run(pack, tab) {
  main.querySelectorAll("button").forEach((item) => { item.disabled = true; });
  try {
    showResult(pack, tab, await fillPage(tab, pack));
  } catch {
    main.replaceChildren(el("h1", "This page cannot be filled"), el("p", "Your browser does not allow extensions here. Copy the details from JobPilot instead."));
  }
}

async function start() {
  const { pack } = await chrome.storage.session.get("pack");
  if (isExpired(pack)) {
    await forget();
    showEmpty();
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const site = siteStatus(tab?.url, pack.url);
  const parts = [el("h1", pack.title), el("p", pack.company, { className: "muted" })];

  if (site.status === "forbidden") {
    parts.push(el("p", `${site.host} does not allow tools like this and could restrict your account. Apply there by hand.`, { className: "warning" }));
  } else if (site.status === "unsupported") {
    parts.push(el("p", "Open the employer's application form, then click this icon again."));
  } else {
    if (site.status === "check") {
      parts.push(
        el("p", `You are on ${site.host}, which is not the address in the job posting. Continue only if this is ${pack.company}'s own form.`, { className: "warning" }),
      );
    }
    parts.push(
      el("p", "Fills in your contact details and attaches your CV and letter. It does not submit anything."),
      button(`Fill the form on ${site.host}`, () => run(pack, tab), true),
    );
  }
  parts.push(button("Forget this application", async () => { await forget(); showEmpty(); }));
  main.replaceChildren(...parts);
}

start();
