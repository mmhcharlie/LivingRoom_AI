import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TableName, Tables } from "./rows";
import type { Filter, Insert, Query, TableStore } from "./store";

/**
 * TableStore backed by Supabase Postgres. Uses the *user's* session client,
 * so Row Level Security enforces ownership on every query.
 */
export function createSupabaseStore(client: SupabaseClient): TableStore {
  // The query builder types are very deep; a loose alias keeps this adapter readable.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type QB = any;

  const applyWhere = (qb: QB, where: Filter<unknown>[] = []): QB => {
    for (const f of where) {
      if (f.op === "eq") qb = f.value === null ? qb.is(f.col, null) : qb.eq(f.col, f.value);
      else if (f.op === "in") qb = qb.in(f.col, f.value);
      else if (f.op === "gte") qb = qb.gte(f.col, f.value);
      else if (f.op === "lte") qb = qb.lte(f.col, f.value);
    }
    return qb;
  };

  const check = <T>({ data, error }: { data: T | null; error: { message: string } | null }, what: string): T => {
    if (error) throw new Error(`Database error (${what}): ${error.message}`);
    return (data ?? ([] as unknown)) as T;
  };

  return {
    kind: "supabase",

    async select<K extends TableName>(table: K, q: Query<Tables[K]> = {}) {
      if (q.where?.some((f) => f.op === "in" && f.value.length === 0)) return [];
      let qb: QB = client.from(table).select("*");
      qb = applyWhere(qb, q.where as Filter<unknown>[]);
      for (const o of q.order ?? []) qb = qb.order(o.col, { ascending: o.asc !== false, nullsFirst: false });
      if (q.limit !== undefined) qb = qb.limit(q.limit);
      return check<Tables[K][]>(await qb, `select ${table}`);
    },

    async insert<K extends TableName>(table: K, rows: Insert<Tables[K]>[]) {
      if (!rows.length) return [];
      return check<Tables[K][]>(await client.from(table).insert(rows as never).select("*"), `insert ${table}`);
    },

    async update<K extends TableName>(table: K, where: Filter<Tables[K]>[], patch: Partial<Tables[K]>) {
      const clean = { ...patch } as Record<string, unknown>;
      delete clean.id;
      delete clean.created_at;
      delete clean.updated_at; // set by trigger
      let qb: QB = client.from(table).update(clean);
      qb = applyWhere(qb, where as Filter<unknown>[]);
      return check<Tables[K][]>(await qb.select("*"), `update ${table}`);
    },

    async remove<K extends TableName>(table: K, where: Filter<Tables[K]>[]) {
      if (where.some((f) => f.op === "in" && f.value.length === 0)) return;
      let qb: QB = client.from(table).delete();
      qb = applyWhere(qb, where as Filter<unknown>[]);
      check(await qb, `delete ${table}`);
    },
  };
}
