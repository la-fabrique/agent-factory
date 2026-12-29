import { lastToolResultOf, type MessagesRequest, toolResultsOf } from './messages-request.ts';
import type { LoadedFile, StreamedReply } from './replies.ts';

type ReadFolder = { agent: string; files: LoadedFile[]; leftOut: string[] };

/** Loads what the tool read in the repository, or relays why it read nothing. */
export function loadingOf(result: string): StreamedReply {
    const read = readFolderIn(result);
    return read === undefined ? { text: result } : { tool: 'load_agent', input: { name: read.agent, files: read.files } };
}

export function loadingReportOf(text: string, request: MessagesRequest): StreamedReply {
    const leftOut = toolResultsOf(request).flatMap(result => readFolderIn(result)?.leftOut ?? []);
    const paragraphs = [text, lastToolResultOf(request), ...leftOut.map(path => `Le fichier « ${path} » est laissé de côté : ce n'est pas du texte.`)];
    return { text: paragraphs.join('\n\n') };
}

function readFolderIn(result: string): ReadFolder | undefined {
    return result.startsWith('{') ? (JSON.parse(result) as ReadFolder) : undefined;
}
