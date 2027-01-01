import { database } from "./song-db";

export async function balance(org: string) {
  const [row] =
    await database()`SELECT coalesce(sum(delta),0)::int as credits FROM credit_ledger WHERE org_id=${org}`;
  return Number(row.credits);
}

export async function credit(org: string, event: string, amount: number) {
  await database()`INSERT INTO credit_ledger(org_id,event,delta) VALUES(${org},${event},${amount}) ON CONFLICT DO NOTHING`;
}

export async function debit(org: string, run: string, amount: number) {
  return database().begin(async (sql) => {
    // Serialize concurrent workers spending the same team's balance.
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${org},0))`;
    const rows = await sql`INSERT INTO credit_ledger(org_id,event,delta)
 SELECT ${org},${"run:" + run},${-amount}
 WHERE (SELECT coalesce(sum(delta),0) FROM credit_ledger WHERE org_id=${org}) >= ${amount}
 ON CONFLICT DO NOTHING RETURNING event`;
    return rows.length === 1;
  });
}
