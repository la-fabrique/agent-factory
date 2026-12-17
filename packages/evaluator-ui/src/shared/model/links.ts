// Every screen is its own address, so that Paul can share it.
const segment = encodeURIComponent;

export const agentLinkOf = (agent: string) => `/agents/${segment(agent)}`;
export const evaluationLinkOf = (agent: string, id: string) => `${agentLinkOf(agent)}/evaluations/${segment(id)}`;
export const exampleLinkOf = (agent: string, question: string) => `${agentLinkOf(agent)}/examples/${segment(question)}`;
