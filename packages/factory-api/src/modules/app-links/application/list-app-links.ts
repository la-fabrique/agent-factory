import { type AppLink, linksFor, type OfferedAppLink } from '../domain/app-link.ts';

export class ListAppLinks {
    private readonly links: OfferedAppLink[];

    constructor(links: OfferedAppLink[]) {
        this.links = links;
    }

    ofGroups(groups: string[]): AppLink[] {
        return linksFor(this.links, groups);
    }
}
