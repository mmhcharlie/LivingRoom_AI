import { describe, expect, it } from "vitest";
import { createPgliteStore } from "./support/pglite-store";
import { seedSampleWorld } from "@/lib/database/seed";

const OWNER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "22222222-2222-4222-8222-222222222222";

describe("row level security", () => {
  it("users only ever see their own worlds and everything inside them", async () => {
    const { store, db } = await createPgliteStore();
    await db.query("insert into auth.users (id, email) values ($1, 'a@x.com'), ($2, 'b@x.com')", [OWNER, STRANGER]);
    await seedSampleWorld(store, OWNER);

    await db.exec(`
      create role app_user nologin;
      grant usage on schema public, auth to app_user;
      grant all on all tables in schema public to app_user;
      grant execute on all functions in schema auth to app_user;
    `);
    const as = async (uid: string, sql: string) => {
      await db.exec(`set role app_user; select set_config('request.jwt.claim.sub', '${uid}', false);`);
      const r = await db.query<{ n: number }>(sql);
      await db.exec("reset role;");
      return Number(r.rows[0].n);
    };

    for (const table of ["worlds", "characters", "memories", "knowledge", "knowledge_access", "relationships", "events", "messages"]) {
      expect(await as(OWNER, `select count(*)::int as n from public.${table}`), `${table} owner`).toBeGreaterThan(0);
      expect(await as(STRANGER, `select count(*)::int as n from public.${table}`), `${table} stranger`).toBe(0);
    }

    // A stranger can't write into someone else's world either.
    await db.exec(`set role app_user; select set_config('request.jwt.claim.sub', '${STRANGER}', false);`);
    const worldId = (await db.query<{ id: string }>("select id from public.worlds limit 1")).rows[0]?.id;
    expect(worldId).toBeUndefined();
    await db.exec("reset role;");
    const realWorld = (await db.query<{ id: string }>("select id from public.worlds limit 1")).rows[0].id;
    await db.exec(`set role app_user; select set_config('request.jwt.claim.sub', '${STRANGER}', false);`);
    await expect(db.query("insert into public.characters (world_id, name) values ($1, 'Intruder')", [realWorld])).rejects.toThrow(/row-level security/);
    await db.exec("reset role;");
  });
});
