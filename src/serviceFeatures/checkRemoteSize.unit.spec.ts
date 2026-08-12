import { describe, it, expect, beforeAll, vi } from "vitest";

import { onNotifyRemoteSizeExceedFactory, scanAllStat, useCheckRemoteSize } from "./checkRemoteSize";
import { type LogFunction, createInstanceLogFunction } from "@lib/services/lib/logUtils";
import { LOG_LEVEL_NOTICE } from "@lib/common/types";
import { englishMessageTranslator as $msg } from "@lib/services/base/MessageTranslator";
import { createServiceContext } from "@lib/services/base/ServiceBase";

const APIServiceMock = {
    addLog(message: string, level?: any) {
        console.log(`${message}`);
    },
};

function createLogger(name: string): LogFunction {
    return createInstanceLogFunction(name, APIServiceMock as any);
}

interface HostOptions {
    threshold: number;
    estimatedSize?: number | null;
    isOnline?: boolean;
    remoteStatus?: unknown;
}

function createHost({ threshold, estimatedSize, isOnline = true, remoteStatus }: HostOptions) {
    const askSelectStringDialogue = vi.fn();
    const askInPopup = vi.fn();
    const applyPartial = vi.fn();
    const getRemoteStatus = vi.fn().mockResolvedValue(
        remoteStatus !== undefined ? remoteStatus : estimatedSize === undefined ? {} : { estimatedSize }
    );
    const host = {
        services: {
            context: createServiceContext({ translate: $msg }),
            API: { isOnline, addLog: vi.fn(), confirm: { askSelectStringDialogue, askInPopup } },
            replicator: { getActiveReplicator: () => ({ getRemoteStatus }) },
            setting: {
                currentSettings: () => ({ notifyThresholdOfRemoteStorageSize: threshold }),
                applyPartial,
            },
        },
        serviceModules: {},
    } as any;
    return { host, askSelectStringDialogue, askInPopup, applyPartial, getRemoteStatus };
}

describe("the remote storage size check", () => {
    let logger: LogFunction;

    beforeAll(() => {
        logger = createLogger("TestLogger");
    });

    // The whole of the interaction that used to live here is gone: a start-up
    // toast asking whether to warn at all, a dialogue offering 800 MB / 2 GB /
    // never / ask later, a second dialogue offering to raise the limit by
    // 100 MB or rebuild the entire database, and a command whose job was to
    // set the threshold back to "undecided" so the questions would return.
    it("never asks anything", async () => {
        for (const threshold of [-1, 0, 800]) {
            const { host, askSelectStringDialogue, askInPopup, applyPartial } = createHost({
                threshold,
                estimatedSize: 900 * 1024 * 1024,
            });

            await expect(onNotifyRemoteSizeExceedFactory(host, logger)()).resolves.toBe(true);

            expect(askSelectStringDialogue, `threshold ${threshold}`).not.toHaveBeenCalled();
            expect(askInPopup, `threshold ${threshold}`).not.toHaveBeenCalled();
            expect(applyPartial, `threshold ${threshold}`).not.toHaveBeenCalled();
        }
    });

    it("says nothing at all when the threshold is zero or below", async () => {
        for (const threshold of [0, -1]) {
            const { host, getRemoteStatus } = createHost({ threshold, estimatedSize: 900 * 1024 * 1024 });

            await expect(onNotifyRemoteSizeExceedFactory(host, logger)()).resolves.toBe(true);

            // Not even measured: asking the server how big it is costs a
            // request, and the answer has no reader.
            expect(getRemoteStatus, `threshold ${threshold}`).not.toHaveBeenCalled();
        }
    });

    it("states the size once, without a question attached, when the threshold is passed", async () => {
        const { host } = createHost({ threshold: 800, estimatedSize: 900 * 1024 * 1024 });
        const log = vi.fn();

        await expect(onNotifyRemoteSizeExceedFactory(host, log)()).resolves.toBe(true);

        const notices = log.mock.calls.filter(([, level]) => level === LOG_LEVEL_NOTICE);
        expect(notices).toHaveLength(1);
        expect(notices[0][0]).toContain("past the");
    });

    it("stays quiet while the database is under the threshold", async () => {
        const { host } = createHost({ threshold: 800, estimatedSize: 500 * 1024 * 1024 });
        const log = vi.fn();

        await expect(onNotifyRemoteSizeExceedFactory(host, log)()).resolves.toBe(true);

        expect(log.mock.calls.filter(([, level]) => level === LOG_LEVEL_NOTICE)).toHaveLength(0);
    });

    it("never blocks synchronisation over a measurement it could not take", async () => {
        const offline = createHost({ threshold: 800, estimatedSize: 900 * 1024 * 1024, isOnline: false });
        await expect(onNotifyRemoteSizeExceedFactory(offline.host, logger)()).resolves.toBe(true);

        const unreadable = createHost({ threshold: 800, remoteStatus: null });
        await expect(onNotifyRemoteSizeExceedFactory(unreadable.host, logger)()).resolves.toBe(true);

        const sizeless = createHost({ threshold: 800, remoteStatus: {} });
        await expect(onNotifyRemoteSizeExceedFactory(sizeless.host, logger)()).resolves.toBe(true);
    });

    it("checks on start-up and registers nothing else", async () => {
        const onScanningStartupIssues = { addHandler: vi.fn() };
        const onInitialise = { addHandler: vi.fn() };
        const addCommand = vi.fn();
        const { host } = createHost({ threshold: 0 });
        host.services.appLifecycle = { onScanningStartupIssues, onInitialise };
        host.services.API.addCommand = addCommand;

        useCheckRemoteSize(host);

        expect(onScanningStartupIssues.addHandler).toHaveBeenCalledTimes(1);
        // No "Reset notification threshold and check the remote database
        // usage": there is no threshold state left to reset.
        expect(onInitialise.addHandler).not.toHaveBeenCalled();
        expect(addCommand).not.toHaveBeenCalled();

        await expect(scanAllStat(host, logger)).resolves.toBe(true);
    });
});
