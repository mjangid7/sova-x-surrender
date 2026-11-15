import type { Sql, TransactionSql } from "postgres";

export type { Sql, TransactionSql };

/**
 * Runs `fn` in a transaction acting for one member, so row-level security applies
 * exactly as it does to the app. The connection itself logs in as a service role
 * (coach_service or mediator_service), never as a superuser.
 */
export async function asMember<T>(
  sql: Sql,
  memberId: string,
  fn: (tx: TransactionSql) => Promise<T>,
): Promise<T> {
  return (await sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: memberId, role: "authenticated" })}, true)`;
    return fn(tx);
  })) as T;
}
