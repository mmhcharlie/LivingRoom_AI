import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { TableName, Tables } from "@/lib/database/rows";
import type { Filter, Insert, Query, TableStore } from "@/lib/database/store";

/**
 * Test-only TableStore backed by PGlite (real Postgres compiled to WASM).
 * Runs the actual Supabase migration, so the repo layer is exercised against
 * the same constraints, array/jsonb types and defaults as production.
 */
export async function createPgliteStore(): Promise<{ store: TableStore; db: PGlite }> {
  const db = new PGlite();
  // Minimal stand-ins for Supabase's auth schema.
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);
  await db.exec(readFileSync(path.join(__dirname, "../../supabase/migrations/0001_initial_schema.sql"), "utf8"));

  const JSON_COLS = new Set(["settings", "avatar_preset", "deltas"]);
  const val = (col: string, v: unknown) => (JSON_COLS.has(col) && v !== null && v !== undefined ? JSON.stringify(v) : v);

  const where = (w: Filter<unknown>[] = [], params: unknown[]) =>
    w.length
      ? " where " +
        w
          .map((f) => {
            if (f.op === "eq") {
              if (f.value === null) return `"${f.col}" is null`;
              params.push(f.value);
              return `"${f.col}" = $${params.length}`;
            }
            if (f.op === "in") {
              params.push(f.value);
              return `"${f.col}" = any($${params.length})`;
            }
            params.push(f.value);
            return `"${f.col}" ${f.op === "gte" ? ">=" : "<="} $${params.length}`;
          })
          .join(" and ")
      : "";

  const norm = (rows: Record<string, unknown>[]) =>
    rows.map((r) => {
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) o[k] = v instanceof Date ? v.toISOString() : v;
      return o;
    });

  const store: TableStore = {
    kind: "supabase",
    async select<K extends TableName>(table: K, q: Query<Tables[K]> = {}) {
      const params: unknown[] = [];
      let sql = `select * from public.${table}` + where(q.where as Filter<unknown>[], params);
      if (q.order?.length) sql += " order by " + q.order.map((o) => `"${o.col}" ${o.asc === false ? "desc" : "asc"} nulls last`).join(", ");
      if (q.limit !== undefined) sql += ` limit ${q.limit}`;
      return norm((await db.query(sql, params)).rows as Record<string, unknown>[]) as unknown as Tables[K][];
    },
    async insert<K extends TableName>(table: K, rows: Insert<Tables[K]>[]) {
      const out: Tables[K][] = [];
      for (const r of rows) {
        const cols = Object.keys(r as object);
        const params = cols.map((c) => val(c, (r as Record<string, unknown>)[c]));
        const sql = `insert into public.${table} (${cols.map((c) => `"${c}"`).join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")}) returning *`;
        out.push(...(norm((await db.query(sql, params)).rows as Record<string, unknown>[]) as unknown as Tables[K][]));
      }
      return out;
    },
    async update<K extends TableName>(table: K, w: Filter<Tables[K]>[], patch: Partial<Tables[K]>) {
      const entries = Object.entries(patch).filter(([k]) => !["id", "created_at", "updated_at"].includes(k));
      if (!entries.length) return [];
      const params: unknown[] = entries.map(([k, v]) => val(k, v));
      const sets = entries.map(([k], i) => `"${k}" = $${i + 1}`).join(", ");
      const sql = `update public.${table} set ${sets}` + where(w as Filter<unknown>[], params) + " returning *";
      return norm((await db.query(sql, params)).rows as Record<string, unknown>[]) as unknown as Tables[K][];
    },
    async remove<K extends TableName>(table: K, w: Filter<Tables[K]>[]) {
      const params: unknown[] = [];
      await db.query(`delete from public.${table}` + where(w as Filter<unknown>[], params), params);
    },
  };
  return { store, db };
}
