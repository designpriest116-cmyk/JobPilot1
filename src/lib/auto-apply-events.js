// Lets the runner in the app shell and the open page tell each other that something changed.
const SETTINGS = "jobpilot:auto-apply-settings";
const DRAFTS = "jobpilot:drafts";

const on = (name) => (listener) => {
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener);
};
export const settingsChanged = () => window.dispatchEvent(new Event(SETTINGS));
export const draftsChanged = () => window.dispatchEvent(new Event(DRAFTS));
export const onSettingsChanged = on(SETTINGS);
export const onDraftsChanged = on(DRAFTS);
