// The French file is the reference: a key missing from it, or misspelled in the code, fails the type check.
// Typed against the factory's texts only: the company's, looked up first at run time, are not known when building.
import type factory from '../../../public/locales/fr/factory.json';

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'factory';
        resources: { factory: typeof factory };
    }
}
