/** The definition an agent was declared ready with: where the workspace keeps it and its fingerprint. */
export type DeclaredDefinition = { path: string; digest: string };

// The storage knows folders and files only; every rule on names and paths is checked before it is called.
export interface WorkspaceStorage {
    /** Names of the existing workspaces. */
    names(): Promise<string[]>;
    /** Creates the workspace with a new uid; false when it already exists, so two starts never share one. A deleted name is free again. */
    create(name: string): Promise<boolean>;
    /** The agent's uid, given once when missing; undefined without a workspace. Never given again, even to a new agent of the same name.
     * Rejects when the storage cannot tell: undefined would pass for a deleted agent. */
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
    /** Copies the workspace, without the paths left out, as a version named after the digest of all the files of the
     * copy, and gives that digest. Undefined, and nothing kept, when the copy does not hold the declared definition. */
    freezeVersion(name: string, declared: DeclaredDefinition, leftOut: string[]): Promise<string | undefined>;
    /** Removes the workspace, its versions, its uid and its ready mark, and remembers that the agent was deleted; nothing to do without one. */
    delete(name: string): Promise<void>;
    /** Whether the agent was deleted since its name was last given. */
    isDeleted(name: string): Promise<boolean>;
    /** The last result an evaluator gave for the agent, undefined without one. Deleting the agent deletes it. */
    lastEvaluation(name: string): Promise<string | undefined>;
    /** Replaces the last result. */
    writeEvaluation(name: string, result: string): Promise<void>;
}

/** A company tool a published agent uses, by name and by the title Paul knows it by. */
export type PublishedTool = { name: string; title: string };

// Kept beside the workspaces: the registry tells which agents run, not with which company tools.
export interface PublicationRecordStorage {
    /** Replaces what was kept of the agent, a deactivation included. The digest is unknown for an agent tracked after
     * its publication. */
    recordPublished(name: string, tools: PublishedTool[], digest?: string): Promise<void>;
    /** The digest of the definition the agent was published with, undefined when unknown. */
    publishedDigestOf(name: string): Promise<string | undefined>;
    /** Every agent recorded as published, with the company tools it was published with. */
    published(): Promise<Map<string, PublishedTool[]>>;
    /** The company tools the agent was published with, undefined when it is not recorded as published. */
    toolsOf(name: string): Promise<PublishedTool[] | undefined>;
    /** Replaces the agent's company tools with why the factory withdrew it. */
    recordDeactivated(name: string, reason: string): Promise<void>;
    /** Why the factory withdrew the agent, undefined when it did not. */
    deactivationOf(name: string): Promise<string | undefined>;
    /** Whether anything is kept of the agent, its company tools or a deactivation. */
    isKept(name: string): Promise<boolean>;
    forget(name: string): Promise<void>;
}
