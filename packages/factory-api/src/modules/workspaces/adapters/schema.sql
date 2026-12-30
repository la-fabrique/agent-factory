-- Applied at every start, on an empty database or on one already prepared.
CREATE SCHEMA IF NOT EXISTS factory;

CREATE TABLE IF NOT EXISTS factory.agents (
    name         text PRIMARY KEY,
    -- Never given again: what other systems keep under it must not pass to a new agent of the same name.
    uid          uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    ready_digest text,
    evaluation   text
);

CREATE TABLE IF NOT EXISTS factory.deleted_agents (
    name text PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS factory.draft_files (
    agent   text  NOT NULL REFERENCES factory.agents ON DELETE CASCADE,
    path    text  NOT NULL,
    content bytea NOT NULL,
    PRIMARY KEY (agent, path)
);

CREATE TABLE IF NOT EXISTS factory.published_version_files (
    agent   text  NOT NULL REFERENCES factory.agents ON DELETE CASCADE,
    digest  text  NOT NULL,
    path    text  NOT NULL,
    content bytea NOT NULL,
    PRIMARY KEY (agent, digest, path)
);

CREATE TABLE IF NOT EXISTS factory.publications (
    agent        text PRIMARY KEY REFERENCES factory.agents ON DELETE CASCADE,
    tools        jsonb,
    digest       text,
    deactivation text,
    CHECK ((tools IS NULL) <> (deactivation IS NULL))
);

-- Where agents are backed up. The access to each is in the vault, at its name.
CREATE TABLE IF NOT EXISTS factory.backup_repositories (
    name    text PRIMARY KEY,
    host    text NOT NULL,
    address text NOT NULL
);

-- What the agent deployer and the evaluator read: a contract with their repositories. A change they would not support
-- goes to a new schema, served beside this one until both have moved.
CREATE SCHEMA IF NOT EXISTS agent_files_v1;

-- executable: the content starts with "#!". A mode is not kept, so that the digest of a version covers it.
CREATE OR REPLACE VIEW agent_files_v1.published_version_files AS
    SELECT agent, digest, path, content, substring(content FROM 1 FOR 2) = '\x2321'::bytea AS executable
    FROM factory.published_version_files;

CREATE OR REPLACE VIEW agent_files_v1.draft_files AS
    SELECT agent, path, content, substring(content FROM 1 FOR 2) = '\x2321'::bytea AS executable FROM factory.draft_files;
