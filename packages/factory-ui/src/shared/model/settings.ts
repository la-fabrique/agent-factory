import { useEffect, useState } from 'react';
import { type FactorySettings, readSettings } from '../api/factory.ts';

/**
 * The factory's settings, empty until read or when they cannot be: no chat link is offered then. readable: false for
 * a person factory-api would refuse them to.
 */
export function useSettings(readable = true): FactorySettings {
    const [settings, setSettings] = useState<FactorySettings>({});
    useEffect(() => {
        if (!readable) return;
        let cancelled = false;
        void readSettings().then(
            read => !cancelled && setSettings(read),
            () => undefined
        );
        return () => {
            cancelled = true;
        };
    }, [readable]);
    return settings;
}

/** The assistant's name in the agent registry: the chat opens a new conversation with the agent its link names. */
const ASSISTANT = 'factory-builder-agent';

export function assistantLinkOf(chatUrl: string): string {
    const link = new URL(chatUrl);
    link.searchParams.set('agent', ASSISTANT);
    return link.href;
}
