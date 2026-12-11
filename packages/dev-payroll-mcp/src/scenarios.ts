// What the payroll software answers: one tool, the same balance for every employee.

export type Tool = { name: string; description: string; inputSchema: Record<string, unknown>; answer: string };

export const TOOLS: Tool[] = [
    {
        name: 'read_leave_balance',
        description: "Reads an employee's leave balance",
        inputSchema: { type: 'object', properties: { employee: { type: 'string' } } },
        answer: 'Solde de congés : 12 jours'
    }
];

export const SERVER_INFO = { name: 'payroll', version: '1.0.0' };
