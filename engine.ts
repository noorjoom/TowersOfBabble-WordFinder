import { counts, supply } from "./supply.ts";
export { supply };
import { stats } from "./stats.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
type Unit = {
  scrabble: number;
  budget: number;
  word: string;
  kind: string;
  specials?: { name: string; value: number }[];
  deltas?: { stat: string; op: string; value: number }[];
  harvestResources?: string[];
};
export type Query = Record<string, string>;
const lists = {
  blacklisted: "blacklist",
  cursed: "cursed_words",
  quest: "definition_quest_words",
  nounMod: "noun_mods",
  suggestion: "suggest_exclude",
};
export function load(dir: string) {
  const read = (name: string) => readFileSync(join(dir, name), "utf8");
  const sets = Object.entries(lists).map(([flag, file]) => ({
    flag,
    set: new Set(
      read(file + ".txt")
        .toLowerCase()
        .split(/\r?\n/)
        .map((x) => x.trim()),
    ),
  }));
  const defs = new Map<string, unknown>();
  for (const d of JSON.parse(read("definitions.json")).defs) defs.set(d.w, d);
  const units: Unit[] = JSON.parse(read("units.json")).units;
  if (!units.length) throw Error("Empty units.json");
  const options: Record<string, Set<string>> = {
    kind: new Set(),
    resource: new Set(),
    ability: new Set(),
    effect: new Set(),
    flag: new Set([
      ...Object.keys(lists),
      "queryOnly",
      "database",
      "uncertain",
    ]),
  };
  const rows = units.map((u) => {
    const w = u.word;
    if (!/^[a-z]+$/.test(w) || !u.kind) throw Error("Unexpected unit " + w);
    const flags = sets.filter((x) => x.set.has(w)).map((x) => x.flag);
    if (sets.at(-1)!.set.has("q:" + w)) flags.push("queryOnly");
    if (!flags.includes("blacklisted")) flags.push("database");
    if (w.length < 3) flags.push("uncertain");
    const tags = {
      kind: [u.kind],
      resource: u.harvestResources ?? [],
      ability: u.specials?.map((x) => x.name) ?? [],
      effect: u.deltas?.map((x) => x.stat + " " + x.op) ?? [],
      flag: flags,
    };
    for (const [k, v] of Object.entries(tags))
      for (const value of v) options[k].add(value);
    return {
      u,
      tags,
      counts: counts(w),
      numbers: { ...u, length: w.length } as unknown as Record<string, number>,
    };
  });
  return {
    rows,
    defs,
    index: new Map(rows.map((r) => [r.u.word, r])),
    options: Object.fromEntries(
      Object.entries(options).map(([k, v]) => [k, [...v].sort()]),
    ),
  };
}
type DB = ReturnType<typeof load>;
function number(s: string | undefined, fallback: number) {
  if (!s) return fallback;
  if (!Number.isFinite(+s)) throw Error("Invalid number");
  return +s;
}
export function search(db: DB, q: Query, meta = false) {
  const field = (k: string, re = /^[a-z]*$/) => {
    const s = (q[k] || "").trim().toLowerCase();
    if (!re.test(s)) throw Error("Invalid " + k);
    return s;
  };
  const rack = field("rack", /^[a-z?]*$/),
    board = field("board"),
    pattern = field("pattern", /^[a-z.]*$/);
  if (meta && !pattern) throw Error("Enter a building pattern");
  if (pattern && board) throw Error("Choose one board mode");
  const extra = number(q.extra, 0),
    page = number(q.page, 1);
  if (
    !Number.isInteger(extra) ||
    extra < 0 ||
    !Number.isSafeInteger(page) ||
    page < 1
  )
    throw Error("Invalid allowance or page");
  const match = supply(rack + board, extra);
  const mask = new RegExp("^" + pattern + "$");
  const required = counts(field("required")),
    excluded = field("excluded"),
    prefix = field("prefix"),
    suffix = field("suffix"),
    contains = field("contains");
  const bounds = stats
    .filter((k) => q["min" + k] || q["max" + k])
    .map((k) => ({
      k,
      min: number(q["min" + k], -Infinity),
      max: number(q["max" + k], Infinity),
    }));
  const filters = Object.keys(db.options).filter(
    (k) => q[k],
  ) as (keyof DB["rows"][number]["tags"])[];
  const vowel = (x: string) => ("aeiou".includes(x) ? "vowel" : "consonant");
  const hits = [];
  for (const r of db.rows) {
    const w = r.u.word;
    if (meta && (w.length < 3 || r.tags.flag.includes("blacklisted"))) continue;
    if (
      (pattern && !mask.test(w)) ||
      !w.startsWith(prefix) ||
      !w.endsWith(suffix) ||
      !w.includes(contains)
    )
      continue;
    if (
      (q.start && vowel(w[0]) !== q.start) ||
      (q.end && vowel(w.at(-1)!) !== q.end)
    )
      continue;
    if (q.repeat && new Set(w).size < w.length !== (q.repeat === "yes"))
      continue;
    if (
      (q.required && required.some((n, i) => n > r.counts[i])) ||
      (excluded && [...excluded].some((x) => w.includes(x)))
    )
      continue;
    if (filters.some((k) => !r.tags[k].includes(q[k]))) continue;
    if (
      bounds.some(
        ({ k, min, max }) => !(r.numbers[k] >= min && r.numbers[k] <= max),
      )
    )
      continue;
    const need = pattern
      ? [...w].filter((_, i) => pattern[i] === ".").join("")
      : w;
    const result = meta
      ? { missing: need, wildcards: "" }
      : rack || board || extra || pattern
        ? match(need)
        : { missing: "", wildcards: "" };
    if (result) hits.push({ r, ...result });
  }
  const sort = q.sort || "word",
    dir = q.direction === "desc" ? -1 : 1;
  hits.sort((a, b) => {
    const tie = a.r.u.word.localeCompare(b.r.u.word);
    if (sort === "word") return dir * tie;
    if (sort === "missing")
      return dir * (a.missing.length - b.missing.length) || tie;
    const x = a.r.numbers[sort],
      y = b.r.numbers[sort];
    if (x == null || y == null)
      return Number(x == null) - Number(y == null) || tie;
    return dir * (x - y) || tie;
  });
  const results = hits
    .slice((page - 1) * 50, page * 50)
    .map(({ r, ...rest }) => ({ ...r.u, flags: r.tags.flag, ...rest }));
  const buildings: Record<
    string,
    { word: string; kind: string; missing: string; wildcards: string }[]
  > = {};
  if (meta) {
    for (const h of results) for (const x of h.missing) buildings[x] ??= [];
    const build = supply(rack, extra);
    for (const { u, tags } of db.rows) {
      const group = buildings[u.word[0]];
      if (
        !group ||
        !["TOWER", "HARVESTER"].includes(u.kind) ||
        tags.flag.includes("blacklisted") ||
        u.word.length < 3
      )
        continue;
      const cost = build(u.word);
      if (cost) group.push({ word: u.word, kind: u.kind, ...cost });
    }
  }
  return { total: hits.length, results, buildings };
}
