// Deletes everything one user has stored. `base44` must be that user's own client, so access
// rules apply on top of the explicit owner filter.

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

// Settings first, so nothing is prepared or sent while the rest is being removed.
const OWNED = [
  "AutoApplySettings",
  "ApplicationDraft",
  "GmailConnection",
  "EmailMessage",
  "ChecklistItem",
  "Reminder",
  "Notification",
  "ApplicationActivity",
  "ApplicationDocument",
  "Application",
  "CoverLetter",
  "AIAnalysis",
  "AIFeedback",
  "SavedJob",
  "CompanyFollow",
  "Job",
  "Resume",
  "CareerPreferences",
  "UserProfile",
];
const MAX_PASSES = 20;

// Large sets may take several calls. Returns whether nothing is left.
async function removeAll(entity, owner) {
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    await entity.deleteMany(owner);
    if (!asList(await entity.filter(owner, { limit: 1 })).length) return true;
  }
  return false;
}

export async function deleteUserData(base44, user) {
  const owner = { created_by_id: user.id };
  const { entities } = base44;

  // The request is saved before anything goes, with the files an administrator must remove:
  // once the records are gone, nothing else links those files to this person.
  const [resumes, documents, requests] = await Promise.all([
    entities.Resume.filter(owner, { limit: 500 }),
    entities.ApplicationDocument.filter(owner, { limit: 500 }),
    entities.DeletionRequest.filter({ ...owner, status: "open" }, { limit: 1 }),
  ]);
  const files = [...asList(resumes), ...asList(documents)].map((item) => item.file_uri).filter(Boolean);
  const request = asList(requests)[0];
  if (request) {
    const file_uris = [...new Set([...(request.file_uris || []), ...files])];
    await base44.asServiceRole.entities.DeletionRequest.update(request.id, { file_uris });
  } else {
    await entities.DeletionRequest.create({ email: user.email, status: "open", file_uris: [...new Set(files)] });
  }

  let complete = true;
  for (const name of OWNED) {
    const removed = await removeAll(entities[name], owner).catch(() => false);
    complete = complete && removed;
  }
  return { complete };
}
