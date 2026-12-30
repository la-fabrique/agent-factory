import { staysInside } from './backup-folder.ts';

// What git refuses in the name of a branch (git check-ref-format).
const REFUSED_BY_GIT = /[ ~^:?*[]|\.\.|@\{|\/\.|\.lock(\/|$)|\.$|^@$/;
const MAX_BRANCH_BYTES = 255;

/** True for a name git gives a branch. Any other one, sent to the git host, could name something else than a branch of
 * the repository: "../../other" leaves it. */
export const isBranchName = (name: string): boolean =>
    staysInside(name) && !name.startsWith('.') && !REFUSED_BY_GIT.test(name) && Buffer.byteLength(name) <= MAX_BRANCH_BYTES;
