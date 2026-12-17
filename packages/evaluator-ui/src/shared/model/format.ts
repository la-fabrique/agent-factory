/** When an evaluation ran, in the person's language and time zone. */
export const dateOf = (at: string, language: string): string =>
    new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at));
