export function authMessage(issue: { error: string; retryAfterMs?: number }) {
  switch (issue.error) {
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "RATE_LIMITED":
      return issue.retryAfterMs
        ? `Please try again in ${Math.max(1, Math.ceil(issue.retryAfterMs / 1000))} seconds.`
        : "Too many attempts. Wait a little and try again.";
    case "MISSING_SECRET":
      return "Open the email in the browser where you requested the link, or request a fresh link here.";
    case "INCORRECT_CODE":
    case "INVALID_CHALLENGE":
      return "This link has expired or has already been used. Request a new link to continue.";
    default:
      return "We couldn’t finish that request. Check your connection and try again.";
  }
}
