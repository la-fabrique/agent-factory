/** "Congés RH" becomes "conges-rh": lowercase ASCII words joined by dashes, at most maxLength characters. */
export const slugOf = (text: string, maxLength: number): string =>
    text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, maxLength)
        .replace(/^-+|-+$/g, '');

// Such a name ends up in a folder name, a registry entry or a vault path: no path or special character may get through.
const SLUG_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

export const SLUG_NAME_MAX_LENGTH = 63;

export const isSlugName = (name: string): boolean => SLUG_NAME.test(name);

export const SLUG_NAME_RULE = 'minuscules, chiffres et tirets, 63 caractères au plus, sans tiret au début';
