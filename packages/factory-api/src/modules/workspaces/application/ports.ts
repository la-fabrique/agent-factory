// The storage knows folders and files only; every rule on names and paths is checked before it is called.
export interface WorkspaceStorage {
    /** Names of the existing workspaces. */
    names(): Promise<string[]>;
    /** Creates the workspace with a new uid; false when it already exists, so two starts never share one. A deleted name is free again. */
    create(name: string): Promise<boolean>;
    /** The agent's uid, given once when missing; undefined without a workspace. Never given again, even to a new agent of the same name. */
    uidOf(name: string): Promise<string | undefined>;
    /** Every file of the workspace, by path relative to it; undefined when the workspace does not exist. */
    files(name: string): Promise<string[] | undefined>;
    read(name: string, path: string): Promise<string | undefined>;
    /** Creates the workspace and the file's folders when missing; replaces the file. */
    write(name: string, path: string, content: string): Promise<void>;
    /** Fingerprint of the definition declared ready, kept outside the workspace the published agent mounts. */
    readyDigestOf(name: string): Promise<string | undefined>;
    markReady(name: string, digest: string): Promise<void>;
    /** Nothing to do when the agent was not ready. */
    eraseReady(name: string): Promise<void>;
    /** Removes the workspace, its uid and its ready mark, and remembers that the agent was deleted; nothing to do without one. */
    delete(name: string): Promise<void>;
    /** Whether the agent was deleted since its name was last given. */
    isDeleted(name: string): Promise<boolean>;
    /** The agent's examples, by id; empty without any. Deleting the agent deletes them. */
    examples(name: string): Promise<Map<string, string>>;
    /** Replaces the example of that id. */
    writeExample(name: string, id: string, content: string): Promise<void>;
    /** The summary of the agent's last evaluation, undefined without one. */
    lastEvaluation(name: string): Promise<string | undefined>;
    /** Keeps Docker Agent's report of the run and replaces the summary of the last evaluation. */
    writeEvaluation(name: string, summary: string, report: string): Promise<void>;
}
