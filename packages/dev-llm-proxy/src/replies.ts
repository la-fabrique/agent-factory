// A scenario maps each of Paul's messages (0 for the first) to the LLM replies of that turn: one reply per request,
// the next one once the result of the called tool comes back.

export type StreamedReply = { text: string } | { tool: string; input: Record<string, string | string[] | LoadedFile[]> };
export type LoadedFile = { path: string; content: string };
// A conclusion quotes the result of the tool just called after its text, as an LLM relays the factory's verdict to Paul:
// the factory's reasons then reach Paul's reply.
// An offer names each tool the factory just listed by its title and what it does, never its toolset, then asks: the
// tools offered are those the factory gives the creator, not tools the scenario chose.
// An amendment writes again the skill change_agent just gave, with one more step, as an LLM keeps what it read: a skill
// the factory did not give whole cannot come out whole.
export type SkillAmendment = { amendedSkill: string; agent: string; addedStep: string };
// A loading hands the factory every file the tool just read in Paul's repository, as it gave them, or relays why it read
// none. Its report quotes the factory's verdict, then names the files the reading left out.
export type Loading = { loading: true } | { loadingReport: string };
export type Reply = StreamedReply | { conclusion: string } | { offer: string } | SkillAmendment | Loading;

export type Scenario = { turns: Partial<Record<number, Reply[]>> };
