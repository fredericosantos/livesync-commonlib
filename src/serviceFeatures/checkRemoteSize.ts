import { sizeToHumanReadable } from "octagonal-wheels/number";
import { LOG_LEVEL_INFO, LOG_LEVEL_NOTICE, LOG_LEVEL_VERBOSE } from "@lib/common/types";
import { createInstanceLogFunction, type LogFunction } from "@lib/services/lib/logUtils";

import type { NecessaryServices } from "@lib/interfaces/ServiceModule";

/**
 * Watches how much room the database is taking on the server.
 *
 * This used to be a conversation. On start-up it found the threshold unset —
 * which is what "undecided" meant, and it was the shipped default — and put up
 * a toast, which opened a dialogue asking whether to warn at 800 MB, 2 GB,
 * never, or to be asked again next time. Having answered, you could later be
 * shown a second dialogue offering to raise the limit by 100 MB, rebuild the
 * entire database, or dismiss; choosing "rebuild" set the threshold back to
 * undecided, so the first question would return. There was also a command whose
 * purpose was to reset the threshold and ask again.
 *
 * None of that is a decision anybody wants to make while opening their notes.
 * The threshold is a number on the settings page — "Warn when the database
 * passes", zero meaning never — and this is the one line that reads it.
 */
export function onNotifyRemoteSizeExceedFactory(
    host: NecessaryServices<"API" | "setting" | "replicator", never>,
    log: ReturnType<typeof createInstanceLogFunction>
) {
    return async () => {
        const translate = host.services.context.translate;
        log(translate("moduleCheckRemoteSize.logCheckingStorageSizes"), LOG_LEVEL_VERBOSE);
        const settings = host.services.setting.currentSettings();
        if (settings.notifyThresholdOfRemoteStorageSize <= 0) {
            return true;
        }
        if (host.services.API.isOnline === false) {
            log("Network is offline, skipping remote size exceed check.", LOG_LEVEL_INFO);
            return true;
        }
        const replicator = host.services.replicator.getActiveReplicator();
        const remoteStat = await replicator?.getRemoteStatus(settings);
        if (!remoteStat) {
            // Never block synchronisation over a measurement we could not take.
            log("Failed to get remote status, skipping remote size exceed check.", LOG_LEVEL_INFO);
            return true;
        }
        const estimatedSize = remoteStat.estimatedSize;
        if (!estimatedSize) return true;

        const maxSize = settings.notifyThresholdOfRemoteStorageSize * 1024 * 1024;
        if (estimatedSize <= maxSize) {
            log(
                translate("moduleCheckRemoteSize.logCurrentStorageSize", {
                    measuredSize: sizeToHumanReadable(estimatedSize),
                }),
                LOG_LEVEL_INFO
            );
            return true;
        }
        // The reader asked to be told, so they are told: once, as a statement,
        // with no question attached. Raising the limit and rebuilding are both
        // things they can do afterwards, from where those things live.
        log(
            `The database on the server is ${sizeToHumanReadable(estimatedSize)}, past the ${sizeToHumanReadable(maxSize)} you asked to be warned at.`,
            LOG_LEVEL_NOTICE
        );
        return true;
    };
}

/**
 * Check the remote storage size against the threshold, if one is set.
 */
export async function scanAllStat(
    host: NecessaryServices<"API" | "setting" | "replicator" | "appLifecycle", never>,
    log: LogFunction
) {
    return await onNotifyRemoteSizeExceedFactory(host, log)();
}

/**
 * Associate the remote storage size check feature with the app lifecycle events.
 */
export function useCheckRemoteSize(host: NecessaryServices<"API" | "setting" | "replicator" | "appLifecycle", never>) {
    const log = createInstanceLogFunction("SFCheckRemoteSize", host.services.API);
    host.services.appLifecycle.onScanningStartupIssues.addHandler(() => scanAllStat(host, log));
}
