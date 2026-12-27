import { expect, it } from "vitest";
import { createSaveQueue } from "@/lib/save-queue";

/** A fake screen and database where each save finishes only when told to. */
function setup() {
  const push = createSaveQueue<number>();
  const state = { screen: 0, database: 0, writes: [] as number[] };
  const waiting: { ok: () => void; fail: () => void }[] = [];
  const tap = (value: number) => {
    const before = state.screen;
    state.screen = value;
    return push("prayers today", {
      before,
      read: () => state.screen,
      write: (v) => new Promise((resolve, reject) => {
        state.writes.push(v);
        waiting.push({ ok: () => { state.database = v; resolve(); }, fail: () => reject(new Error("offline")) });
      }),
      onFail: (saved) => { state.screen = saved; },
    });
  };
  return { state, waiting, tap };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

it("saves the first and the newest value when tapped quickly", async () => {
  const { state, waiting, tap } = setup();
  const done = tap(1);
  void tap(2); void tap(3); void tap(4);
  waiting[0].ok();
  await settle();
  waiting[1].ok();
  await done;
  expect(state).toEqual({ screen: 4, database: 4, writes: [1, 4] });
});

it("goes back to the last saved value when the connection drops", async () => {
  const { state, waiting, tap } = setup();
  const done = tap(1);
  void tap(5);
  waiting[0].ok();
  await settle();
  waiting[1].fail();
  await done;
  expect(state.screen).toBe(1);
  expect(state.database).toBe(1);
});

it("can save again after a failure", async () => {
  const { state, waiting, tap } = setup();
  const failed = tap(3);
  waiting[0].fail();
  await failed;
  const retry = tap(3);
  waiting[1].ok();
  await retry;
  expect(state).toMatchObject({ screen: 3, database: 3 });
});
