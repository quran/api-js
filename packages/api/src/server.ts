import type { ServerClientConfig } from "@/types";
import { Language } from "@/types";

import { createRuntimeClient } from "./runtime/create-client";

export type {
  QuranReflectReactionCount,
  QuranReflectReactionResult,
  QuranReflectReactionType,
} from "@/types";
export { createAppStateReconciler } from "./runtime/app-state-reconciler";
export {
  AppStateProtocolError,
  createAppStateMemoryStore,
} from "./runtime/app-state-state";
export { parseAuthorizationResponse } from "./lib/oauth2";
export { QuranHttpError } from "./sdk/http-error";
export {
  getQuranReflectPostLines,
  renderQuranReflectPostHtml,
} from "./utils/quran-reflect-post-rendering";
export {
  getAppStateErrorCode,
  isAppStateHttpError,
} from "./sdk/app-state-errors";
export type {
  AppStateErrorCode,
  AppStateErrorPayload,
  AppStateHttpError,
} from "./sdk/app-state-errors";
export {
  isUserSyncOutOfSyncError,
  UserSyncPullRestartLimitError,
} from "./sdk/user-sync-errors";
export type {
  UserSyncOutOfSyncError,
  UserSyncOutOfSyncErrorPayload,
} from "./sdk/user-sync-errors";
export type {
  AppStateAccountState,
  AppStateBootstrapPage,
  AppStateChange,
  AppStateChangesOptions,
  AppStateChangesPage,
  AppStateCollection,
  AppStateConfiguration,
  AppStateDocument,
  AppStateDocumentWithEtag,
  AppStateJsonValue,
  AppStateLimits,
  AppStateMutationOptions,
  AppStateMutationResult,
  AppStatePage,
  AppStatePageOptions,
  AppStatePendingDelete,
  AppStatePendingMutation,
  AppStatePendingMutationBase,
  AppStatePendingPut,
  AppStatePutBody,
  AppStateReconciler,
  AppStateReconcilerOptions,
  AppStateResponse,
  AppStateStateView,
  AppStateStore,
  AppStateStoredDocument,
  AppStateStoreReducer,
  AppStateSuccess,
  AppStateTransport,
  AppStateVisibleDocument,
} from "@/types";
export type {
  UserSyncGetMutationsOptions,
  UserSyncMutation,
  UserSyncMutationData,
  UserSyncMutationInput,
  UserSyncMutationsPage,
  UserSyncMutationType,
  UserSyncPullAllMutationsOptions,
  UserSyncPullAllMutationsResult,
  UserSyncPushMutationsOptions,
  UserSyncPushMutationsResult,
  UserSyncResource,
  UserSyncResponse,
  UserSyncSuccess,
  UserSyncFacade,
} from "@/types";
export type {
  AuthorizationResponse,
  AuthorizationResponseInput,
  AuthorizationResponseParams,
  AuthorizationResponseQuery,
  AuthorizeUrlQuery,
} from "@/types";

/**
 * Create a server-side Quran Foundation API client.
 *
 * When `contentScopeMode` is omitted, tries `"legacy"` (`content`) first and automatically
 * narrows once to `"granular"` if the token endpoint rejects with `invalid_scope`, sticking to
 * `"granular"` for the lifetime of this client instance. Pass `contentScopeMode: "granular"`
 * explicitly for newly created apps to skip the initial `"legacy"` check, or pass `"legacy"`
 * explicitly to disallow auto-narrowing. Neither explicit mode retries on `invalid_scope`.
 *
 * Typed convenience helpers (`chapters`, `verses`, `search`, `resources`, etc.) default `language`
 * to `Language.ARABIC` (`"ar"`); override via `defaults: { language: Language.ENGLISH }` or per-call
 * options. Raw catalog operations (`client.content.v4.raw.*`) do not apply `defaults`, so the
 * Content API defaults to `"en"` when `language` is omitted.
 */
export const createServerClient = (config: ServerClientConfig) => {
  return createRuntimeClient("server", {
    ...config,
    defaults: {
      language: Language.ARABIC,
      ...config.defaults,
    },
  });
};

export type ServerClient = ReturnType<typeof createServerClient>;
