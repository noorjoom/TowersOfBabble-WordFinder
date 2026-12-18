import { test, expect, describe } from "vitest";
import { existsSync } from "node:fs";
import { load, search, supply } from "./engine.ts";
test("duplicates, wildcard and allowance", () => {
  expect(supply("ab", 0)("aba")).toBeUndefined();
  expect(supply("ab?", 1)("aabc")).toEqual({ wildcards: "a", missing: "c" });
});
test("missing files", () => expect(() => load("missing-directory")).toThrow());
const path =
  process.env.BABBLE_ASSETS ||
  "Towers of Babble/TowersOfBabble_Data/StreamingAssets";
describe.skipIf(!existsSync(path))("installed game", () => {
  if (!existsSync(path)) return;
  const db = load(path);
  test("units", () => {
    expect(db.index.get("axe")?.u.harvestResources).toContain("wood");
    expect(db.index.get("fort")?.numbers.armor).toBeGreaterThan(0);
    expect(search(db, { flag: "blacklisted" }).total).toBeGreaterThan(0);
  });
  test("board and filters", () => {
    expect(
      search(db, {
        rack: "ax?",
        kind: "HARVESTER",
        resource: "wood",
        required: "a",
        excluded: "b",
        prefix: "ax",
        minlength: "3",
      }).results.find((r) => r.word === "axe")?.wildcards,
    ).toBe("e");
    expect(
      search(db, { rack: "xe", pattern: "a.." }).results.map((x) => x.word),
    ).toContain("axe");
    expect(
      search(db, { rack: "xe", board: "a" }).results.map((x) => x.word),
    ).toContain("axe");
    expect(
      search(db, { pattern: ".ort", rack: "fort" }, true).buildings.f,
    ).toContainEqual(expect.objectContaining({ word: "fort" }));
  });
  test("reference and timing", () => {
    for (const rack of ["aex", "towers?", "babble"]) {
      const start = performance.now();
      const hits = search(db, { rack });
      console.log(rack, performance.now() - start, "ms");
      expect(hits.total).toBe(
        db.rows.filter(({ u }) => {
          let left = rack;
          for (const x of u.word) {
            const tile = left.includes(x) ? x : "?";
            if (!left.includes(tile)) return false;
            left = left.replace(tile, "");
          }
          return true;
        }).length,
      );
    }
  });
});
test.skipIf(!existsSync(path))("pagination and sorted ranges", () => {
  const db = load(path);
  const q = {
    sort: "damage",
    direction: "desc",
    mindamage: "1",
    kind: "TOWER",
  };
  const first = search(db, q),
    next = search(db, { ...q, page: "2" });
  expect(first.results).toHaveLength(50);
  expect(first.results[49].word).not.toEqual(next.results[0].word);
  expect(
    db.index.get(first.results[49].word)!.numbers.damage,
  ).toBeGreaterThanOrEqual(db.index.get(next.results[0].word)!.numbers.damage);
});
