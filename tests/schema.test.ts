import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { habitRow } from "@/lib/backend";

// Runs the real migration in an in-memory Postgres, with a small stand-in for
// the parts Supabase provides (roles, auth.users and auth.uid()).
const ALI = "00000000-0000-0000-0000-00000000000a";
const SARA = "00000000-0000-0000-0000-00000000000b";
const GROUP = "10000000-0000-0000-0000-000000000001";
const HABIT = "20000000-0000-0000-0000-000000000001";
let db: PGlite;

async function as(user: string | null, sql: string) {
  await db.exec(`reset role; select set_config('test.uid', '${user ?? ""}', false); set role ${user ? "authenticated" : "anon"};`);
  try {
    return (await db.query(sql)) as { rows: Record<string, unknown>[]; affectedRows?: number };
  } finally {
    await db.exec("reset role");
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    insert into auth.users values ('${ALI}'), ('${SARA}');
  `);
  for (const file of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  await as(ALI, `insert into habit_groups (id, name, color) values ('${GROUP}', 'Deen', 'blue')`);
  await as(ALI, `insert into habits (id, group_id, name, kind, goal, unit, items)
    values ('${HABIT}', '${GROUP}', 'Prayers', 'checklist', 5, 'prayers', '{Fajr,Dhuhr,Asr,Maghrib,Isha}')`);
  await as(ALI, `insert into entries (habit_id, day, value, goal, items) values ('${HABIT}', '2026-12-27', 2, 5, '{Fajr,Asr}')`);
}, 60_000);

describe("database rules", () => {
  it("lets the owner read their rows", async () => {
    expect((await as(ALI, "select * from entries")).rows).toHaveLength(1);
  });

  it("hides every row from another user", async () => {
    for (const table of ["habit_groups", "habits", "entries"]) {
      expect((await as(SARA, `select * from ${table}`)).rows).toHaveLength(0);
    }
  });

  it("stops another user from changing or deleting rows", async () => {
    await as(SARA, "update entries set value = 1");
    await as(SARA, "delete from habits");
    expect((await as(ALI, "select value from entries")).rows[0].value).toBe("2.00");
  });

  it("stops another user from writing into someone else's group or habit", async () => {
    await expect(as(SARA, `insert into habits (group_id, name, kind, goal, unit) values ('${GROUP}', 'x', 'check', 1, 'days')`)).rejects.toThrow(/foreign key/);
    await expect(as(SARA, `insert into entries (habit_id, day, value, goal) values ('${HABIT}', '2026-12-26', 1, 5)`)).rejects.toThrow(/foreign key/);
    await expect(as(SARA, `insert into habit_groups (name, color, user_id) values ('x', 'ink', '${ALI}')`)).rejects.toThrow(/row-level security/);
  });

  it("accepts any color code for a group and nothing else", async () => {
    const paint = (color: string) => as(ALI, `update habit_groups set color = '${color}'`);
    await paint("#12ab9f");
    for (const bad of ["purple", "#12", "#12ab9f; x", "#GGGGGG"]) await expect(paint(bad)).rejects.toThrow(/habit_groups_color_check/);
    await paint("blue");
  });

  it("is only sent habit columns that exist", async () => {
    const row = habitRow({ id: HABIT, group_id: GROUP, name: "x", kind: "check", goal: 1, unit: "days", items: [], position: 0, archived: false, created: "2026-12-27" });
    const { rows } = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'habits'");
    const columns = rows.map((r) => r.column_name);
    for (const key of Object.keys(row)) expect(columns).toContain(key);
    expect(columns).toContain("created_at");
  });

  it("gives signed-out visitors nothing", async () => {
    await expect(as(null, "select * from entries")).rejects.toThrow(/permission denied/);
    await expect(as(null, "select delete_my_account()")).rejects.toThrow(/permission denied/);
  });

  it("keeps one row per habit per day", async () => {
    await as(ALI, `insert into entries (habit_id, day, value, goal) values ('${HABIT}', '2026-12-27', 4, 5)
      on conflict (habit_id, day) do update set value = excluded.value`);
    expect((await as(ALI, "select value from entries")).rows).toEqual([{ value: "4.00" }]);
  });

  it("deletes a group with its habits and history, and only for its owner", async () => {
    const other = "10000000-0000-0000-0000-000000000002";
    const habit = "20000000-0000-0000-0000-000000000002";
    await as(ALI, `insert into habit_groups (id, name, color) values ('${other}', 'Growth', 'orange')`);
    await as(ALI, `insert into habits (id, group_id, name, kind, goal, unit) values ('${habit}', '${other}', 'Read a book', 'count', 10, 'pages')`);
    await as(ALI, `insert into entries (habit_id, day, value, goal) values ('${habit}', '2026-12-27', 5, 10)`);
    await as(SARA, `delete from habit_groups where id = '${other}'`);
    expect((await as(ALI, "select id from habit_groups")).rows).toHaveLength(2);
    await as(ALI, `delete from habit_groups where id = '${other}'`);
    expect((await as(ALI, "select id from habit_groups")).rows).toEqual([{ id: GROUP }]);
    expect((await as(ALI, "select id from habits")).rows).toEqual([{ id: HABIT }]);
    expect((await as(ALI, "select habit_id from entries")).rows).toEqual([{ habit_id: HABIT }]);
  });

  it("deletes only the caller's account and rows", async () => {
    await as(SARA, "insert into habit_groups (name, color) values ('Health', 'green')");
    await as(ALI, "select delete_my_account()");
    expect((await db.query("select id from auth.users")).rows).toEqual([{ id: SARA }]);
    expect((await db.query("select * from entries")).rows).toHaveLength(0);
    expect((await db.query("select name from habit_groups")).rows).toEqual([{ name: "Health" }]);
  });
});
