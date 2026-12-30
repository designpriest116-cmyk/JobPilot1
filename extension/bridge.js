// Runs only on JobPilot itself. Passes one application from the page to the extension when the
// user asks for it, and reports back whether it arrived. Nothing is read from the page.
document.documentElement.dataset.jobpilotExtension = chrome.runtime.getManifest().version;

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin || event.data?.type !== "jobpilot:fill") return;
  const { id, pack } = event.data;
  const reply = (ok) => window.postMessage({ type: "jobpilot:fill-result", id, ok }, location.origin);
  try {
    chrome.runtime.sendMessage({ type: "fill", pack }, (response) => reply(!chrome.runtime.lastError && Boolean(response?.ok)));
  } catch {
    reply(false); // the extension was updated or removed since this page loaded
  }
});
