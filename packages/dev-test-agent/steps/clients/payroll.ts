// The company's payroll software, which the company tools "Leave balances" and "Payroll data" reach: it tells which
// key each call carried.
const payrollUrl = process.env.PAYROLL_URL ?? 'http://payroll.dev.internal';

export type PayrollCall = { tool: string; authorization: string | null };

async function payroll(method: string): Promise<PayrollCall[]> {
    const response = await fetch(new URL('/calls', payrollUrl), { method });
    if (!response.ok) throw new Error(`payroll software: HTTP ${response.status} at ${method} /calls`);
    return ((await response.json()) as { calls: PayrollCall[] }).calls;
}

export const forgetPayrollCalls = (): Promise<PayrollCall[]> => payroll('DELETE');

export const payrollCalls = (): Promise<PayrollCall[]> => payroll('GET');
