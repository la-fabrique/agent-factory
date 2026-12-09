// The French file is the reference: a key missing from it, or misspelled in the code, fails the type check.
import type factory from '../../../public/locales/fr/factory.json';

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'factory';
        resources: { factory: typeof factory };
    }
}
