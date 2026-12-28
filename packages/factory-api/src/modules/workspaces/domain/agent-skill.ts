// Docker Agent loads the skills of an agent from this folder: any other path would leave the skill unused.
const SKILL_FILE = /^\.agents\/skills\/([^/]+)\/SKILL\.md$/;

/** "maternity-leave" for ".agents/skills/maternity-leave/SKILL.md"; undefined for any other file. */
export const skillNameOf = (path: string): string | undefined => SKILL_FILE.exec(path)?.[1];
