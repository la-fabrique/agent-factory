import { useToast } from 'core-ui/Toaster';

/** Confirms an action out of the page flow, or says why the factory refused it (refusal: undefined once done). */
export function useReport() {
    const { toast } = useToast();
    return (refusal: string | undefined, texts: { done: string; refused: string }) =>
        toast(refusal === undefined ? { tone: 'success', title: texts.done } : { tone: 'error', title: texts.refused, description: refusal });
}
