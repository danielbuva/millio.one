"use client";

import type { FunctionReturnType } from "convex/server";
import {
  type ComponentType,
  createContext,
  type ReactNode,
  useContext,
} from "react";
import type { api } from "@/convex/_generated/api";

export type Profile = NonNullable<FunctionReturnType<typeof api.users.me>>;

// Only the private layout supplies controls that depend on a Convex session.
export const ProfileContext = createContext<{
  owner: Profile;
  mute: ReactNode;
  Logout: ComponentType<{ onHome: () => void }>;
} | null>(null);

export function useOwnerProfile() {
  return useContext(ProfileContext)?.owner ?? null;
}
