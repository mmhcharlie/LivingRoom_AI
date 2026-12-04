import type { TableName, Tables } from "./rows";

/**
 * A deliberately tiny table API. Two implementations:
 *  - SupabaseStore (production): Postgres + Row Level Security
 *  - LocalStore   (no Supabase configured): a JSON file, single local user
 * All domain logic (lib/database/repo) is written once against this interface.
 */

export type Filter<T> =
  | { col: keyof T & string; op: "eq"; value: unknown }
  | { col: keyof T & string; op: "in"; value: unknown[] }
  | { col: keyof T & string; op: "gte" | "lte"; value: string | number };

export interface Query<T> {
  where?: Filter<T>[];
  order?: { col: keyof T & string; asc?: boolean }[];
  limit?: number;
}

/** Fields the store fills in when omitted. */
type AutoFields = "id" | "created_at" | "updated_at";
export type Insert<T> = Omit<T, Extract<keyof T, AutoFields>> & Partial<Pick<T, Extract<keyof T, AutoFields>>>;

export interface TableStore {
  readonly kind: "local" | "supabase";
  select<K extends TableName>(table: K, q?: Query<Tables[K]>): Promise<Tables[K][]>;
  insert<K extends TableName>(table: K, rows: Insert<Tables[K]>[]): Promise<Tables[K][]>;
  update<K extends TableName>(table: K, where: Filter<Tables[K]>[], patch: Partial<Tables[K]>): Promise<Tables[K][]>;
  remove<K extends TableName>(table: K, where: Filter<Tables[K]>[]): Promise<void>;
}

/* Small helpers so call sites read nicely */
export const eq = <T>(col: keyof T & string, value: unknown): Filter<T> => ({ col, op: "eq", value });
export const inList = <T>(col: keyof T & string, value: unknown[]): Filter<T> => ({ col, op: "in", value });

export async function selectOne<K extends TableName>(
  store: TableStore,
  table: K,
  where: Filter<Tables[K]>[],
): Promise<Tables[K] | undefined> {
  const rows = await store.select(table, { where, limit: 1 });
  return rows[0];
}

/** Shared filter evaluation (used by the local store and by tests). */
export function matches<T>(row: T, where: Filter<T>[] = []): boolean {
  return where.every((f) => {
    const v = (row as Record<string, unknown>)[f.col];
    switch (f.op) {
      case "eq":
        return v === f.value;
      case "in":
        return f.value.includes(v);
      case "gte":
        return (v as string | number) >= f.value;
      case "lte":
        return (v as string | number) <= f.value;
    }
  });
}
