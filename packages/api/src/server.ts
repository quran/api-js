import type { ServerClientConfig } from "@/types";
import { Language } from "@/types";

import { createRuntimeClient } from "./runtime/create-client";

export { createAppStateReconciler } from "./runtime/app-state-reconciler";
export {
  AppStateProtocolError,
  createAppStateMemoryStore,
} from "./runtime/app-state-state";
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

/**
 * Create a server-side Quran Foundation API client.
 *
 * Pass `contentScopeMode: "granular"` for newly created apps whose credentials were issued with
 * granular Content scopes (`content.quran.read`, `content.audio.read`, etc.); `"legacy"` remains
 * the default for backwards compatibility with older credentials granted the `content` umbrella.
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
