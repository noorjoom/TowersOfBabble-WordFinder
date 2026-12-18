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
function App() {
  const [options, setOptions] = useState<Record<string, string[]>>({}),
    [status, setStatus] = useState("Loading…"),
    [error, setError] = useState(""),
    [mode, setMode] = useState("rack");
  const [hits, setHits] = useState<ReturnType<typeof search>>(),
    [page, setPage] = useState(1),
    [details, setDetails] = useState("");
  const [submitted, setSubmitted] = useState<Query>({});
  const form = useRef<HTMLFormElement>(null);
  async function init(reload = false) {
    setHits(undefined);
    setError("");
    try {
      const data = await api(
        reload ? "reload" : "status",
        reload ? {} : undefined,
      );
      setStatus(data.count + " units · Base stats");
      setOptions(await api("filters"));
    } catch (e) {
      setStatus("Check BABBLE_ASSETS");
      setError(String(e));
    }
  }
  useEffect(() => {
    void init();
  }, []);
  async function run(p: number, paging = false) {
    const query = !paging
      ? (Object.fromEntries(new FormData(form.current!)) as Query)
      : submitted;
    setSubmitted(query);
    setDetails("");
    setError("");
    setHits(undefined);
    try {
      setHits(
        await api(mode === "meta" ? "meta-search" : "search", {
          ...query,
          page: String(p),
        }),
      );
      setPage(p);
    } catch (e) {
      setError(String(e));
    }
  }
  function input(k: string, num = false, label = k) {
    return (
      <label key={k}>
        {label}
        <input type={num ? "number" : "text"} step="any" name={k} />
      </label>
    );
  }
  function select(k: string, values: string[], all = true) {
    return (
      <label key={k}>
        {k}
        <select name={k}>
          {all && <option value="">Any</option>}
          {values.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <main>
      <h1>Babble Finder</h1>
      {status} <button onClick={() => init(true)}>Reload data</button>
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          run(1);
        }}
        onReset={() => {
          setMode("rack");
          setHits(undefined);
          setError("");
        }}
      >
        <label>
          Mode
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
        {input("rack", false, "Rack (? = wild)")}
        {mode === "free"
          ? input("board")
          : mode !== "rack" && input("pattern", false, "Pattern (. = gap)")}
        {input("extra", true, "Missing allowance")}
        {mode === "meta" && (
          <p>
            Enter left to right or top to bottom. Rack and allowance apply to
            individual builds. Filters apply to the line word. Suggestions may
            reuse the same tiles.
          </p>
        )}
        <details>
          <summary>Unit and letter filters</summary>
          {Object.entries(options).map(([k, v]) => select(k, v))}
          {["required", "excluded", "prefix", "suffix", "contains"].map((k) =>
            input(k),
          )}
          {select("repeat", ["yes", "no"])}
          {["start", "end"].map((k) => select(k, ["vowel", "consonant"]))}
        </details>
        <details>
          <summary>Stat ranges</summary>
          {stats.map((k) => (
            <div key={k}>
              {input("min" + k, true, "Min " + k)}
              {input("max" + k, true, "Max " + k)}
            </div>
          ))}
        </details>
        {select("sort", ["word", "missing", ...stats], false)}
        {select("direction", ["asc", "desc"], false)}
        <button>Search</button>
        <button type="reset">Reset</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {hits && (
        <>
          <h2>{hits.total} matches</h2>
          <button disabled={page === 1} onClick={() => run(page - 1, true)}>
            Previous
          </button>{" "}
          Page {page}{" "}
          <button
            disabled={page * 50 >= hits.total}
            onClick={() => run(page + 1, true)}
          >
            Next
          </button>
          {mode === "meta" && <Builds hits={hits} query={submitted} />}
          {Object.entries(hits.buildings).map(([x, list]) => (
            <details key={x}>
              <summary>
                Build {x.toUpperCase()} · {list.length} candidates
              </summary>
              <pre>{list.map((v) => JSON.stringify(v)).join("\n")}</pre>
            </details>
          ))}
          <table>
            <thead>
              <tr>
                {[
                  "Word",
                  "Type",
                  "Points",
                  "Budget",
                  "Wild",
                  "Missing",
                  "Flags",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hits.results.map((r) => (
                <tr key={r.word}>
                  <td>
                    <button
                      onClick={async () =>
                        setDetails(
                          JSON.stringify(await api("words/" + r.word), null, 2),
                        )
                      }
                    >
                      {r.word}
                    </button>
                  </td>
                  <td>{r.kind}</td>
                  <td>{r.scrabble}</td>
                  <td>{r.budget}</td>
                  <td>{r.wildcards}</td>
                  <td>{r.missing}</td>
                  <td>{r.flags.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {details && (
        <aside>
          <button onClick={() => setDetails("")}>Close</button>
          <pre>{details}</pre>
        </aside>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
