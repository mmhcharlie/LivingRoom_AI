import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { TableName, Tables } from "./rows";
import { matches, type Filter, type Insert, type Query, type TableStore } from "./store";

/**
 * Local JSON-file store used when Supabase isn't configured.
 * Single process, single local user — ideal for development and demos.
 * Data lives in .data/livingroom.json (git-ignored). Delete the file to reset.
 */

type Data = { [K in TableName]: Tables[K][] };

const FILE = process.env.LIVINGROOM_DATA_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "livingroom.json");

const EMPTY = (): Data => ({
  profiles: [],
  worlds: [],
  characters: [],
  world_members: [],
  messages: [],
  memories: [],
  relationships: [],
  relationship_changes: [],
  knowledge: [],
  knowledge_access: [],
  events: [],
  ai_usage: [],
});

// Survive dev hot-reloads.
const g = globalThis as unknown as { __lrData?: Promise<Data>; __lrWrite?: Promise<void> };

async function load(): Promise<Data> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ FILE, "utf8");
    return { ...EMPTY(), ...(JSON.parse(raw) as Partial<Data>) };
  } catch {
    return EMPTY();
  }
}

function data(): Promise<Data> {
  g.__lrData ??= load();
  return g.__lrData;
}

/** Serialised, atomic write (tmp file + rename). */
function persist(d: Data): Promise<void> {
  const prev = g.__lrWrite ?? Promise.resolve();
  g.__lrWrite = prev.then(async () => {
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(FILE), { recursive: true });
    const tmp = FILE + ".tmp";
    await fs.writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(d));
    await fs.rename(/*turbopackIgnore: true*/ tmp, FILE);
  });
  return g.__lrWrite;
}

const HAS_UPDATED_AT = new Set<TableName>(["profiles", "worlds", "characters", "relationships"]);

const clone = <T>(v: T): T => structuredClone(v);

function sortRows<T>(rows: T[], order: Query<T>["order"]) {
  if (!order?.length) return rows;
  return [...rows].sort((a, b) => {
    for (const o of order) {
      const av = (a as Record<string, unknown>)[o.col] as string | number | null;
      const bv = (b as Record<string, unknown>)[o.col] as string | number | null;
      if (av === bv) continue;
      if (av === null || av === undefined) return 1; // nulls last
      if (bv === null || bv === undefined) return -1;
      const cmp = av < bv ? -1 : 1;
      return o.asc === false ? -cmp : cmp;
    }
    return 0;
  });
}

export const localStore: TableStore = {
  kind: "local",

  async select<K extends TableName>(table: K, q: Query<Tables[K]> = {}) {
    const d = await data();
    let rows = (d[table] as Tables[K][]).filter((r) => matches(r, q.where));
    rows = sortRows(rows, q.order);
    if (q.limit !== undefined) rows = rows.slice(0, q.limit);
    return clone(rows);
  },

  async insert<K extends TableName>(table: K, rows: Insert<Tables[K]>[]) {
    const d = await data();
    const now = new Date().toISOString();
    const created = rows.map((r) => {
      const row = { id: randomUUID(), created_at: now, ...r } as Record<string, unknown>;
      if (HAS_UPDATED_AT.has(table)) row.updated_at ??= now;
      return row as unknown as Tables[K];
    });
    (d[table] as Tables[K][]).push(...created);
    await persist(d);
    return clone(created);
  },

  async update<K extends TableName>(table: K, where: Filter<Tables[K]>[], patch: Partial<Tables[K]>) {
    const d = await data();
    const now = new Date().toISOString();
    const updated: Tables[K][] = [];
    for (const row of d[table] as Tables[K][]) {
      if (!matches(row, where)) continue;
      Object.assign(row as object, patch);
      if ("updated_at" in (row as object)) (row as unknown as Record<string, unknown>).updated_at = now;
      updated.push(row);
    }
    await persist(d);
    return clone(updated);
  },

  async remove<K extends TableName>(table: K, where: Filter<Tables[K]>[]) {
    const d = await data();
    (d[table] as Tables[K][]) = (d[table] as Tables[K][]).filter((r) => !matches(r, where));
    await persist(d);
  },
};
