// The demo deployment has no authentication endpoint or private backend.
export const hasPrivateAccounts = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);
