import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';
import { initReactI18next } from 'react-i18next';
import { readLanguages } from '../api/locales.ts';

/** The texts are files served beside the app, not part of its bundle: a language is added without a new build. */
export async function startI18n(): Promise<void> {
    const languages = await readLanguages();
    i18n.on('languageChanged', () => {
        document.documentElement.lang = i18n.resolvedLanguage ?? languages.fallback;
        document.title = i18n.t('appTitle');
    });
    await i18n
        .use(HttpBackend)
        .use(LanguageDetector)
        .use(initReactI18next)
        .init({
            supportedLngs: languages.supported,
            fallbackLng: languages.fallback,
            // fr-FR and fr-BE share one file.
            load: 'languageOnly',
            // The company's texts, mounted by the deployment, come first: they name its own links to other apps and
            // may replace any text of the factory.
            ns: ['company', 'factory'],
            defaultNS: 'company',
            fallbackNS: 'factory',
            backend: { loadPath: ([language]: string[], [ns]: string[]) => (ns === 'company' ? companyTextsPath(language) : '/locales/{{lng}}/{{ns}}.json') },
            // ?lng=de tries a language whatever the browser says; nothing is remembered between visits.
            detection: { order: ['querystring', 'navigator'], caches: [] },
            // React already escapes what it renders.
            interpolation: { escapeValue: false }
        });
}

// Only in the person's language: the company's texts in the fallback language would otherwise hide the factory's own
// in theirs. Without a path, nothing is read.
function companyTextsPath(language: string | undefined): string {
    const personLanguage = i18n.services.languageUtils.getLanguagePartFromCode(i18n.language);
    return language === personLanguage ? '/company-locales/{{lng}}.json' : '';
}
