export const MAX_UPLOAD_MB = 10;
export const RESUME_ACCEPT = ".pdf,.doc,.docx";
export const DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.png,.jpg,.jpeg";

// Why a file cannot be uploaded, or "" when it can. `accept` is a file input's accept list.
export function uploadProblem(file, accept) {
  const types = accept.split(",");
  if (!types.some((type) => file.name.toLowerCase().endsWith(type))) {
    return `Choose a ${types.map((type) => type.slice(1).toUpperCase()).join(", ").replace(/, (\w+)$/, " or $1")} file.`;
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `That file is larger than ${MAX_UPLOAD_MB} MB. Choose a smaller one.`;
  if (!file.size) return "That file is empty.";
  return "";
}
