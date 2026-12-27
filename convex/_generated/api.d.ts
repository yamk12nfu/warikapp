/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai_claude from "../ai/claude.js";
import type * as ai_config from "../ai/config.js";
import type * as ai_gemini from "../ai/gemini.js";
import type * as ai_index from "../ai/index.js";
import type * as ai_types from "../ai/types.js";
import type * as budgets from "../budgets.js";
import type * as couples from "../couples.js";
import type * as crons from "../crons.js";
import type * as expenses from "../expenses.js";
import type * as export_ from "../export.js";
import type * as fixedCosts from "../fixedCosts.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_leave from "../lib/leave.js";
import type * as lib_members from "../lib/members.js";
import type * as lib_settlementScope from "../lib/settlementScope.js";
import type * as mcp from "../mcp.js";
import type * as monthBook from "../monthBook.js";
import type * as notices from "../notices.js";
import type * as push from "../push.js";
import type * as pushSend from "../pushSend.js";
import type * as rateLimits from "../rateLimits.js";
import type * as receipts from "../receipts.js";
import type * as settlementReminders from "../settlementReminders.js";
import type * as settlements from "../settlements.js";
import type * as uploads from "../uploads.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "ai/claude": typeof ai_claude;
  "ai/config": typeof ai_config;
  "ai/gemini": typeof ai_gemini;
  "ai/index": typeof ai_index;
  "ai/types": typeof ai_types;
  budgets: typeof budgets;
  couples: typeof couples;
  crons: typeof crons;
  expenses: typeof expenses;
  export: typeof export_;
  fixedCosts: typeof fixedCosts;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/leave": typeof lib_leave;
  "lib/members": typeof lib_members;
  "lib/settlementScope": typeof lib_settlementScope;
  mcp: typeof mcp;
  monthBook: typeof monthBook;
  notices: typeof notices;
  push: typeof push;
  pushSend: typeof pushSend;
  rateLimits: typeof rateLimits;
  receipts: typeof receipts;
  settlementReminders: typeof settlementReminders;
  settlements: typeof settlements;
  uploads: typeof uploads;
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
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
