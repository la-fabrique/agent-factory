import type { AgentFiles } from '../domain/loaded-agent-files.ts';

/** The definition an agent was declared ready with: where the workspace keeps it and its fingerprint. */
export type DeclaredDefinition = { path: string; digest: string };

/** clash: a file already kept at path would have to be a folder of the new one, or the other way round. */
export type FileSaving = { status: 'written' } | { status: 'deleted' } | { status: 'clash'; path: string };

// The storage knows folders and files only; every rule on names and paths is checked before it is called.
export interface WorkspaceStorage {
    /** Names of the existing workspaces. */
    names(): Promise<string[]>;
    /** Creates the workspace with a new uid and these files, all of it or nothing; false, and nothing changed, when it
     * already exists, so two starts never share one. A deleted name is free again. */
    create(name: string, files: AgentFiles): Promise<boolean>;
    /** The agent's uid; undefined without a workspace. Never given again, even to a new agent of the same name.
     * Rejects when the storage cannot tell: undefined would pass for a deleted agent. */
    uidOf(name: string): Promise<string | undefined>;
    /** Every file of the workspace, by path relative to it; undefined when the workspace does not exist. */
    files(name: string): Promise<string[] | undefined>;
    /** Every file with its content, as they are at one moment; undefined when the workspace does not exist. */
    contents(name: string): Promise<AgentFiles | undefined>;
    read(name: string, path: string): Promise<string | undefined>;
    /** Creates the workspace when missing, except that of a deleted agent; replaces the file. */
    write(name: string, path: string, content: string): Promise<FileSaving>;
    /** Fingerprint of the definition declared ready. */
    readyDigestOf(name: string): Promise<string | undefined>;
    markReady(name: string, digest: string): Promise<void>;
    /** Nothing to do when the agent was not ready. */
    eraseReady(name: string): Promise<void>;
    /** Copies the workspace, without the paths left out, as a version named after the digest of all the files of the
     * copy, and gives that digest. Undefined, and nothing kept, when the copy does not hold the declared definition. */
    freezeVersion(name: string, declared: DeclaredDefinition, leftOut: string[]): Promise<string | undefined>;
    /** Removes the workspace and all that is kept of the agent, its publication included, and remembers that it was
     * deleted: all of it, or nothing when it fails. */
    delete(name: string): Promise<void>;
    /** Whether the agent was deleted since its name was last given. */
    isDeleted(name: string): Promise<boolean>;
    /** The last result an evaluator gave for the agent, undefined without one. */
    lastEvaluation(name: string): Promise<string | undefined>;
    /** Replaces the last result. */
    writeEvaluation(name: string, result: string): Promise<void>;
}

/** A company tool a published agent uses, by name and by the title Paul knows it by. */
export type PublishedTool = { name: string; title: string };

// Kept with the workspaces, and deleted with them: the registry tells which agents run, not with which company tools.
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
    /** Replaces the agent's company tools with why the factory withdrew it, and makes it a draft again. */
    recordDeactivated(name: string, reason: string): Promise<void>;
    /** Why the factory withdrew the agent, undefined when it did not. */
    deactivationOf(name: string): Promise<string | undefined>;
    /** Whether anything is kept of the agent, its company tools or a deactivation. */
    isKept(name: string): Promise<boolean>;
}
