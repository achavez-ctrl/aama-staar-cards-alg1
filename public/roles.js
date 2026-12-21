// Approver access is ready to bind to Microsoft Entra ID.
// When SSO is enabled, pass the signed-in user's email and group names into
// isApprover() and stop using the Role Preview switcher.
// Until then, the library header switcher chooses Teacher or Approver for testing.

export const APPROVER_EMAILS = [
  // "approver@school.org",
];

export const APPROVER_GROUPS = [
  // "STAAR Card Approvers",
];

export const ROLE_PREVIEW_KEY = "staar-card-role-preview-v1";

export function isApprover({ email = "", groups = [], previewRole = "teacher" } = {}) {
  // The preview switcher is the active check until Entra ID sign-in is connected.
  if (previewRole === "approver") return true;
  if (previewRole === "teacher") return false;
  const normalized = String(email).trim().toLowerCase();
  if (normalized && APPROVER_EMAILS.map((item) => item.toLowerCase()).includes(normalized)) return true;
  return groups.some((group) => APPROVER_GROUPS.includes(group));
}

export function loadPreviewRole(storage) {
  try {
    const value = storage.getItem(ROLE_PREVIEW_KEY);
    return value === "approver" ? "approver" : "teacher";
  } catch {
    return "teacher";
  }
}

export function savePreviewRole(role, storage) {
  storage.setItem(ROLE_PREVIEW_KEY, role === "approver" ? "approver" : "teacher");
}
