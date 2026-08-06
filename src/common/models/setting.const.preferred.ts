import { E2EEAlgorithms } from "./setting.const";
import type { ObsidianLiveSyncSettings } from "./setting.type";

export const PREFERRED_BASE: Partial<ObsidianLiveSyncSettings> = {
    // 0 means no limit. A size cap silently skips files, which is the worst
    // way to exclude something: the user is never told. Exclusions belong in
    // the ignore rules, where they are visible and deliberate.
    syncMaxSizeInMB: 0,
    // Continuous replication. Anything else asks the user to choose how stale
    // their other devices may be, which is not a question with a good answer.
    liveSync: true,
    // Conflicts are never a question. Text that can be merged is merged; text
    // that cannot is kept as a second file beside the original. Neither path
    // interrupts the user, so none of the knobs below are asked about.
    disableMarkdownAutoMerge: false,
    resolveConflictsByNewerFile: false,
    checkConflictOnlyOnOpen: true,
    showMergeDialogOnlyOnActive: true,
    chunkSplitterVersion: "v3-rabin-karp",
    usePluginSyncV2: true,
    handleFilenameCaseSensitive: false,
    E2EEAlgorithm: E2EEAlgorithms.V2,
};

export const PREFERRED_SETTING_CLOUDANT: Partial<ObsidianLiveSyncSettings> = {
    ...PREFERRED_BASE,
    customChunkSize: 0,
    sendChunksBulkMaxSize: 1,
    concurrencyOfReadChunksOnline: 100,
    minimumIntervalOfReadChunksOnline: 333,
};
export const PREFERRED_SETTING_SELF_HOSTED: Partial<ObsidianLiveSyncSettings> = {
    ...PREFERRED_BASE,
    customChunkSize: 60,
    sendChunksBulkMaxSize: 1,
    concurrencyOfReadChunksOnline: 30,
    minimumIntervalOfReadChunksOnline: 25,
};
export const PREFERRED_JOURNAL_SYNC: Partial<ObsidianLiveSyncSettings> = {
    ...PREFERRED_BASE,
    customChunkSize: 10,
    concurrencyOfReadChunksOnline: 30,
    minimumIntervalOfReadChunksOnline: 25,
};
