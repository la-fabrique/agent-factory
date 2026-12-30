// What a system reads to find the program that runs a file. The same rule is written in the views of the contract
// with the agent deployer and the evaluator.
const SHEBANG = '#!';

/** A file the agent may run where it is created: the mode it had elsewhere is not kept, only its content tells. */
export const isExecutableFile = (content: string): boolean => content.startsWith(SHEBANG);
