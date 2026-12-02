/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as erasureOps from "../erasureOps.js";
import type * as journal from "../journal.js";
import type * as journalRules from "../journalRules.js";
import type * as legacy from "../legacy.js";
import type * as localMail from "../localMail.js";
import type * as mailConfig from "../mailConfig.js";
import type * as model from "../model.js";
import type * as moodStats from "../moodStats.js";
import type * as ownership from "../ownership.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  auth: typeof auth;
  crons: typeof crons;
  erasureOps: typeof erasureOps;
  journal: typeof journal;
  journalRules: typeof journalRules;
  legacy: typeof legacy;
  localMail: typeof localMail;
  mailConfig: typeof mailConfig;
  model: typeof model;
  moodStats: typeof moodStats;
  ownership: typeof ownership;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
