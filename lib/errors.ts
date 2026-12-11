/** Turn Supabase / network errors into a message suitable for users. */
export function friendlyError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const message =
    typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  if (!message) return fallback;
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return "Could not reach the server. Check your internet connection and try again.";
  }
  if (/jwt expired|invalid jwt|not authenticated|signed in/i.test(message)) {
    return "Your session has expired. Please sign in again.";
  }
  return message;
}
