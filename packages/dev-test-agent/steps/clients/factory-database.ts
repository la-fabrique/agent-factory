import { Client } from 'pg';

/** Runs the queries on a connection of their own: one left open would keep the run from ending. */
async function queryAll<Row extends object>(variable: string, text: string, values: string[] = []): Promise<Row[]> {
    const connectionString = process.env[variable];
    if (connectionString === undefined) throw new Error(`${variable} missing: the scenarios read and empty the factory's database`);
    const client = new Client({ connectionString });
    await client.connect();
    try {
        return (await client.query<Row>(text, values)).rows;
    } finally {
        await client.end();
    }
}

/** Forgets every agent, draft, ready or deleted, the published versions and the repositories of the backups. */
export async function emptyFactory(): Promise<void> {
    await queryAll('FACTORY_DATABASE_URL', 'TRUNCATE factory.agents, factory.deleted_agents, factory.backup_repositories CASCADE');
}

/** The YAML of every definition the factory keeps, draft or published. */
export async function readDefinitions(): Promise<string[]> {
    const rows = await queryAll<{ yaml: string }>(
        'FACTORY_DATABASE_URL',
        `SELECT convert_from(content, 'UTF8') AS yaml FROM factory.draft_files WHERE path LIKE '%.yaml'
         UNION ALL SELECT convert_from(content, 'UTF8') FROM factory.published_version_files WHERE path LIKE '%.yaml'`
    );
    return rows.map(row => row.yaml);
}

/** Everything the factory keeps, whatever it holds: files, versions, ready marks, evaluations, publications. */
export async function readAllTheFactoryKeeps(): Promise<string[]> {
    const rows = await queryAll<{ kept: string }>(
        'FACTORY_DATABASE_URL',
        `SELECT convert_from(content, 'UTF8') AS kept FROM factory.draft_files
         UNION ALL SELECT convert_from(content, 'UTF8') FROM factory.published_version_files
         UNION ALL SELECT to_jsonb(agents)::text FROM factory.agents
         UNION ALL SELECT to_jsonb(publications)::text FROM factory.publications`
    );
    return rows.map(row => row.kept);
}

/** A file of a published version, read as a deployer reads it: with its own role, from the reference and the
 * digest it is given. */
export async function readVersion(version: { reference: string; digest: string }, path: string): Promise<string> {
    const [file] = await queryAll<{ content: Buffer }>(
        'DEPLOYER_DATABASE_URL',
        'SELECT content FROM agent_files_v1.published_version_files WHERE agent = $1 AND digest = $2 AND path = $3',
        [version.reference, version.digest.replace('sha256:', ''), path]
    );
    if (file === undefined) throw new Error(`the factory keeps no ${path} in version ${version.digest} of ${version.reference}`);
    return file.content.toString('utf8');
}
