/** "Congés RH" becomes "conges-rh": lowercase ASCII words joined by dashes, at most maxLength characters. */
export const slugOf = (text: string, maxLength: number): string =>
    text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, maxLength)
        .replace(/^-+|-+$/g, '');
