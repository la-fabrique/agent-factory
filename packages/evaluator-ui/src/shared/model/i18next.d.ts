// The French file is the reference: a key missing from it, or misspelled in the code, fails the type check.
import type evaluator from '../../../public/locales/fr/evaluator.json';

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'evaluator';
        resources: { evaluator: typeof evaluator };
    }
}
