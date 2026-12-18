import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-600.css";
import {
  Castle,
  Pickaxe,
  Zap,
  Diamond,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  X,
  ArrowUpDown,
  Layers,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { supply } from "./supply.ts";
import { stats } from "./stats.ts";
import type { search, Query } from "./engine.ts";
import "./style.css";
async function api(path: string, data?: Query) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const value = await res.json();
  if (value.error) throw Error(value.error);
  return value;
}
type Hits = ReturnType<typeof search>;
function Builds({ hits, query }: { hits: Hits; query: Query }) {
  const [target, setTarget] = useState("");
  const [choices, setChoices] = useState<Record<number, string>>({});
  const gaps = hits.results.find((x) => x.word === target)?.missing ?? "";
  const cost = supply(
    query.rack.trim().toLowerCase(),
    Number(query.extra),
  )(Object.values(choices).join(""));
  return (
    <section>
      <label>
        Check a shared rack
        <select
          value={target}
          onChange={(e) => {
            setTarget(e.target.value);
            setChoices({});
          }}
        >
          <option value="">Choose line</option>
          {hits.results.map((r) => (
            <option key={r.word}>{r.word}</option>
          ))}
        </select>
      </label>
      {[...gaps].map((x, i) => (
        <label key={i}>
          Gap {i + 1} · {x}
          <select
            value={choices[i] || ""}
            onChange={(e) => setChoices({ ...choices, [i]: e.target.value })}
          >
            <option value="">Choose building</option>
            {hits.buildings[x].map((b) => (
              <option key={b.word} value={b.word}>
                {b.word} · {b.kind}
              </option>
            ))}
          </select>
        </label>
      ))}
      {target && (
        <p>
          {!cost
            ? "Exceeds rack and allowance"
            : Object.values(choices).filter(Boolean).length !== gaps.length
              ? "Select remaining buildings"
              : cost.missing
                ? "Needs extra letters: " + cost.missing
                : "Fits rack" +
                  (cost.wildcards ? " using ? for " + cost.wildcards : "")}
        </p>
      )}
    </section>
  );
}
const types = {
  TOWER: ["Tower", Castle],
  HARVESTER: ["Harvester", Pickaxe],
  MODIFIER_ACTION: ["Action mod", Zap],
  MODIFIER_QUALITY: ["Quality mod", Diamond],
} as const;
function label(k: string) {
  return k
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (s) => s.toUpperCase());
}
function Badge({ kind }: { kind: string }) {
  const [name, Icon] = types[kind as keyof typeof types] ?? [kind, Layers];
  return (
    <span className={"badge " + kind}>
      <Icon size={16} />
      {name}
    </span>
  );
}
function display(v: unknown): string {
  if (Array.isArray(v)) return v.map(display).join(", ");
  if (v && typeof v === "object")
    return Object.values(v).map(display).join(" · ");
  return String(v);
}
type Detail = Hits["results"][number] & {
  definition?: { p: string; d: string };
};
function Info({ data, close }: { data: Detail; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <button className="right" onClick={close} aria-label="Close">
          <X />
        </button>
        <Badge kind={data.kind} />
        <h1>{data.word}</h1>
        {data.definition && (
          <p>
            <i>{data.definition.p}</i> · {data.definition.d}
          </p>
        )}
        <dl>
          {Object.entries(data)
            .filter(([k]) => !["word", "kind", "definition"].includes(k))
            .map(([k, v]) => (
              <div key={k}>
                <dt>{label(k)}</dt>
                <dd>{display(v)}</dd>
              </div>
            ))}
        </dl>
      </article>
    </dialog>
  );
}
function App() {
  const [options, setOptions] = useState<Record<string, string[]>>({}),
    [status, setStatus] = useState("Loading…"),
    [error, setError] = useState(""),
    [mode, setMode] = useState("rack");
  const [hits, setHits] = useState<Hits>(),
    [page, setPage] = useState(1),
    [details, setDetails] = useState<Detail>(),
    [submitted, setSubmitted] = useState<Query>({});
  const [filters, setFilters] = useState(false),
    [kind, setKind] = useState(""),
    [sort, setSort] = useState("word"),
    [direction, setDirection] = useState("asc"),
    [revision, refresh] = useState(0),
    [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  async function init(reload = false) {
    setStatus("Loading…");
    setError("");
    try {
      const data = await api(
        reload ? "reload" : "status",
        reload ? {} : undefined,
      );
      setOptions(await api("filters"));
      setStatus(data.count.toLocaleString("en-US") + " units");
    } catch (e) {
      setStatus("Check BABBLE_ASSETS");
      setError(String(e));
    }
  }
  useEffect(() => {
    void init();
  }, []);
  useEffect(() => {
    if (!options.kind || status === "Loading…" || status.startsWith("Check"))
      return;
    let active = true;
    const query = {
      ...Object.fromEntries(new FormData(form.current!)),
      kind,
      sort,
      direction,
      page: String(page),
    } as Query;
    setError("");
    if (mode === "meta" && !query.pattern) {
      setHits(undefined);
      setBusy(false);
      return;
    }
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const result = await api(
          mode === "meta" ? "meta-search" : "search",
          query,
        );
        if (active) {
          setHits(result);
          setSubmitted(query);
        }
      } catch (e) {
        if (active) {
          setHits(undefined);
          setError(String(e));
        }
      } finally {
        if (active) setBusy(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [options, status, revision, page, sort, direction, kind, mode]);
  function change() {
    setPage(1);
    refresh((n) => n + 1);
  }
  function input(k: string, num = false, title = label(k), placeholder = "") {
    return (
      <label key={k}>
        {title}
        <input
          type={num ? "number" : "text"}
          step="any"
          name={k}
          placeholder={placeholder}
        />
      </label>
    );
  }
  function select(k: string, values: string[]) {
    return (
      <label key={k}>
        {label(k)}
        <select name={k}>
          <option value="">Any</option>
          {values.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function order(k: string) {
    setDirection(sort === k && direction === "asc" ? "desc" : "asc");
    setSort(k);
    change();
  }
  function heading(k: string, name: string) {
    return (
      <th>
        <button onClick={() => order(k)}>
          {name}{" "}
          {sort === k ? (
            direction === "asc" ? (
              "↑"
            ) : (
              "↓"
            )
          ) : (
            <ArrowUpDown size={13} />
          )}
        </button>
      </th>
    );
  }
  const pages = Math.max(1, Math.ceil((hits?.total || 0) / 50));
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <Castle size={18} /> Towers of Babble
          </div>
          <h1>Word Finder</h1>
        </div>
      </header>
      <main className="wrap">
        <form
          ref={form}
          onChange={change}
          onSubmit={(e) => {
            e.preventDefault();
            change();
          }}
          onReset={() => {
            setMode("rack");
            setKind("");
            setSort("word");
            setDirection("asc");
            setTimeout(change, 0);
          }}
        >
          <div className="fields">
            <label className="rack">
              Rack letters
              <div>
                <Search size={20} />
                <input
                  autoComplete="off"
                  name="rack"
                  placeholder="Type letters or ? for wildcards"
                />
              </div>
            </label>
            <label>
              Search mode
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setHits(undefined);
                }}
              >
                <option value="rack">Rack / browse</option>
                <option value="fixed">Fixed positions</option>
                <option value="free">Extra board letters</option>
                <option value="meta">Meta-word line</option>
              </select>
            </label>
            {mode === "free"
              ? input("board")
              : mode !== "rack" &&
                input("pattern", false, "Pattern", "Dots for gaps")}
            {input("extra", true, "Missing letters", "0")}
            <button
              type="button"
              className="primary"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal />
              Filters
              <ChevronDown />
            </button>
            <button type="reset" title="Reset all" aria-label="Reset all">
              <RotateCcw />
            </button>
          </div>
          {mode === "meta" && (
            <p>
              Enter a line left to right or top to bottom. Use dots for gaps.
              Filters apply to the line word. Your rack supplies the buildings.
            </p>
          )}
          <div hidden={!filters}>
            <div className="advanced">
              {Object.entries(options)
                .filter(([k]) => k !== "kind")
                .map(([k, v]) => select(k, v))}
              {["required", "excluded", "prefix", "suffix", "contains"].map(
                (k) => input(k),
              )}
              {select("repeat", ["yes", "no"])}
              {["start", "end"].map((k) => select(k, ["vowel", "consonant"]))}
            </div>
            <details>
              <summary>Base stat ranges</summary>
              <div className="advanced">
                {stats.map((k) => (
                  <div key={k}>
                    {input("min" + k, true, "Min " + label(k))}
                    {input("max" + k, true, "Max " + label(k))}
                  </div>
                ))}
              </div>
            </details>
          </div>
          <nav>
            {["", ...Object.keys(types)].map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k);
                  change();
                }}
              >
                {k ? (
                  <Badge kind={k} />
                ) : (
                  <span className="badge">
                    <Layers size={16} />
                    All units
                  </span>
                )}
              </button>
            ))}
          </nav>
        </form>
        <div className="toolbar">
          <h2 aria-live="polite">
            {busy
              ? "Searching…"
              : hits
                ? hits.total.toLocaleString("en-US") + " matches"
                : "Results"}
          </h2>
          <span className="spacer" />
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              change();
            }}
          >
            {["word", "missing", ...stats].map((k) => (
              <option value={k} key={k}>
                Sort by {label(k)}
              </option>
            ))}
          </select>
          <button aria-label="Reverse sort" onClick={() => order(sort)}>
            {direction === "asc" ? "↑" : "↓"}
          </button>
          <button
            aria-label="Previous"
            disabled={busy || page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          {page} / {pages.toLocaleString("en-US")}
          <button
            aria-label="Next"
            disabled={busy || page >= pages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {mode === "meta" && hits && !busy && (
          <Builds hits={hits} query={submitted} />
        )}
        {hits?.total ? (
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  {heading("word", "Word")}
                  <th>Unit type</th>
                  {heading("scrabble", "Points")}
                  {heading("budget", "Budget")}
                  <th>Wild</th>
                  {heading("missing", "Missing")}
                  <th>Flags</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {hits.results.map((r) => (
                  <tr
                    key={r.word}
                    onClick={async () => {
                      try {
                        setDetails(await api("words/" + r.word));
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                  >
                    <td>
                      <button className="word">{r.word}</button>
                    </td>
                    <td>
                      <Badge kind={r.kind} />
                    </td>
                    <td>{r.scrabble}</td>
                    <td>{r.budget}</td>
                    <td>{r.wildcards || "–"}</td>
                    <td>{r.missing || "–"}</td>
                    <td>
                      {r.flags
                        .filter((x) => x !== "database")
                        .map(label)
                        .join(", ") || "–"}
                    </td>
                    <td>
                      <ChevronRight size={17} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !busy && !error && mode === "meta" && !hits ? (
          <section>Enter a line pattern to find meta-words.</section>
        ) : (
          !busy &&
          hits && (
            <section>No matches. Try fewer filters or add a wildcard.</section>
          )
        )}
        <footer>
          {status} · Base stats{" "}
          <button onClick={() => init(true)}>
            <RefreshCw />
            Reload data
          </button>
        </footer>
        {details && <Info data={details} close={() => setDetails(undefined)} />}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
