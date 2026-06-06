// Returns a friendly first name from a stored full name.
// Handles ALL-CAPS storage and multi-word first names.
export function firstName(fullName?: string | null): string {
  if (!fullName) return "";
  const raw = fullName.trim().split(/\s+/)[0] ?? "";
  if (!raw) return "";
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}
