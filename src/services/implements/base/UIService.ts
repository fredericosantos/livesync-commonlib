import type { Confirm } from "@lib/interfaces/Confirm";
import type { IAPIService, IDialogManager, IUIService } from "@lib/services/base/IService";

import { ServiceBase, type ServiceContext } from "@lib/services/base/ServiceBase";

export type UIServiceDependencies<T extends ServiceContext = ServiceContext> = {
    APIService: IAPIService;
};

export abstract class UIService<T extends ServiceContext = ServiceContext>
    extends ServiceBase<T>
    implements IUIService
{
    protected _APIService: IAPIService;
    constructor(context: T, dependents: UIServiceDependencies<T>) {
        super(context);
        this._APIService = dependents.APIService;
    }

    /**
     * Show `value` somewhere it can be copied from.
     *
     * Platform-specific, and now abstract. It used to be implemented here by
     * opening a *Svelte component* the platform supplied — which is why this
     * library, which does no rendering, depended on a UI framework and carried
     * a dialogue host, a mixin and a context key to mount one.
     */
    abstract promptCopyToClipboard(title: string, value: string): Promise<boolean>;

    /** Where this platform puts dialogues. See {@link IDialogManager}. */
    abstract get dialogManager(): IDialogManager;

    showMarkdownDialog<T extends string[]>(
        title: string,
        contentMD: string,
        buttons: T,
        defaultAction?: (typeof buttons)[number]
    ): Promise<(typeof buttons)[number] | false> {
        return this._APIService.confirm.askSelectStringDialogue(contentMD, buttons, {
            title,
            defaultAction: defaultAction ?? buttons[0],
            timeout: 0,
        });
    }
    get confirm(): Confirm {
        return this._APIService.confirm;
    }
}
