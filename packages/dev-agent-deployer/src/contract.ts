// The contract file itself judges what the factory sends and what this mock answers: the mock cannot drift from it.
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { parse } from 'yaml';

const CONTRACT_ID = 'agent-deployer';

type Node = { [key: string]: unknown };

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null;

// A field the contract does not know would be ignored by a deployer: a renamed field must fail here instead.
function refuseUnknownFields(schema: unknown): void {
    if (!isNode(schema)) return;
    if (isNode(schema.properties) && schema.additionalProperties === undefined) schema.additionalProperties = false;
    for (const child of Object.values(schema)) refuseUnknownFields(child);
}

export class Contract {
    private readonly ajv = new Ajv2020({ strict: false, validateFormats: false, allErrors: true });

    constructor(path: string) {
        const document = parse(readFileSync(path, 'utf8')) as { components: { schemas: Node } };
        refuseUnknownFields(document.components.schemas);
        this.ajv.addSchema(document, CONTRACT_ID);
    }

    /** What breaks the contract in the value, undefined when it follows the schema. */
    breachOf(schema: 'Name' | 'AgentDeployment' | 'AgentStatus', value: unknown): string | undefined {
        const validate = this.ajv.getSchema(`${CONTRACT_ID}#/components/schemas/${schema}`);
        if (validate === undefined) throw new Error(`the contract has no schema ${schema}`);
        return validate(value) ? undefined : this.ajv.errorsText(validate.errors, { dataVar: schema });
    }
}
