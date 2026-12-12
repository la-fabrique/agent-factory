import type { RequestedTool } from '../domain/requested-tool.ts';

// Errors carry a reason in French, given back as is.
export interface ToolRegistry {
    /** Every tool requested and not validated yet. */
    listRequested(): Promise<RequestedTool[]>;
    /** The tool under that name, a validated one included; undefined when the company has none and none is requested. */
    find(name: string): Promise<RequestedTool | undefined>;
    /** Writes a tool not validated yet, replacing what the registry kept under its name. */
    save(tool: RequestedTool): Promise<void>;
}

// Only a human declares an agent ready: a tool it now waits for takes that declaration back.
export interface ReadyMarks {
    erase(agent: string): Promise<void>;
}

// A validated tool is the IT's: the factory only asks whether it was prepared for one of these teams.
export interface PreparedTools {
    isPreparedFor(name: string, teams: string[]): Promise<boolean>;
}
