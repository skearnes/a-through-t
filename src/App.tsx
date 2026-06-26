import { useState, useEffect, useMemo, useCallback, type CSSProperties } from "react";
import { LINES, allStations, lineStations, type Line } from "./data";
import { loadVisited, saveVisited, today, type Visited } from "./storage";
import "./App.css";

const ALL = allStations();
const TOTAL = ALL.size;

/** Format an ISO YYYY-MM-DD as a short "Mon D" label. */
function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function countVisited(names: Iterable<string>, visited: Visited): number {
  let n = 0;
  for (const name of names) if (name in visited) n += 1;
  return n;
}

export default function App() {
  const [visited, setVisited] = useState<Visited>({});
  const [loaded, setLoaded] = useState(false);
  const [persists, setPersists] = useState(true);
  const [activeLine, setActiveLine] = useState("red");
  const [view, setView] = useState<"map" | "share">("map");
  const [justFinished, setJustFinished] = useState<string | null>(null);

  // Load saved progress once on mount.
  useEffect(() => {
    const { visited: saved, persists: ok } = loadVisited(ALL);
    setVisited(saved);
    setPersists(ok);
    setLoaded(true);
  }, []);

  const persist = useCallback((next: Visited) => {
    if (!saveVisited(next)) setPersists(false);
  }, []);

  // Mark a station visited with today's date. Tapping an already-visited station
  // is a no-op here — removal is a separate, deliberate action so a stray tap
  // can't wipe a recorded visit.
  const markVisited = useCallback(
    (name: string, line: Line) => {
      setVisited((prev) => {
        if (name in prev) return prev;
        const next: Visited = { ...prev, [name]: today() };
        const stations = lineStations(line);
        let complete = stations.size > 0;
        for (const n of stations) {
          if (!(n in next)) {
            complete = false;
            break;
          }
        }
        if (complete) {
          setJustFinished(line.id);
          window.setTimeout(
            () => setJustFinished((cur) => (cur === line.id ? null : cur)),
            2600,
          );
        }
        persist(next);
        return next;
      });
    },
    [persist],
  );

  // Undo is intentionally a two-step action (confirm) — a recorded visit/date is
  // easy to lose and annoying to reconstruct.
  const removeVisit = useCallback(
    (name: string) => {
      if (!window.confirm(`Remove your visit to ${name}? You'll lose the recorded date.`))
        return;
      setVisited((prev) => {
        if (!(name in prev)) return prev;
        const next: Visited = { ...prev };
        delete next[name];
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const reset = useCallback(() => {
    if (!window.confirm("Clear every check-in and start over?")) return;
    setVisited({});
    persist({});
  }, [persist]);

  const done = useMemo(() => countVisited(ALL, visited), [visited]);
  const pct = TOTAL ? Math.round((done / TOTAL) * 100) : 0;
  const active = LINES.find((l) => l.id === activeLine) ?? LINES[0];

  // Small donut for the share view.
  const Ring = ({ line }: { line: Line }) => {
    const ls = lineStations(line);
    const d = countVisited(ls, visited);
    const p = ls.size ? d / ls.size : 0;
    const R = 22;
    const C = 2 * Math.PI * R;
    return (
      <div className="att__ring">
        <svg width="56" height="56" viewBox="0 0 56 56">
          <circle cx="28" cy="28" r={R} fill="none" stroke="#E4E6EC" strokeWidth="6" />
          <circle
            cx="28"
            cy="28"
            r={R}
            fill="none"
            stroke={line.color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - p)}
            transform="rotate(-90 28 28)"
          />
          <text
            x="28"
            y="32"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            fill="#16181D"
          >
            {Math.round(p * 100)}
          </text>
        </svg>
        <span>{line.name.replace(" Line", "")}</span>
      </div>
    );
  };

  if (!loaded) {
    return (
      <div className="att att--loading">
        Loading your map…
      </div>
    );
  }

  return (
    <div className="att">
      <div className="att__top">
        <div className="att__brand">
          {/* Brand mark: a row of station bullets — the "collect the dots"
              mechanic. Deliberately not the MBTA "T" roundel. */}
          <span className="att__logo" aria-hidden="true">
            <span className="att__logodot att__logodot--on" />
            <span className="att__logodot att__logodot--on" />
            <span className="att__logodot" />
            <span className="att__logodot" />
          </span>
          <div>
            <div className="att__word">a through t</div>
            <div className="att__sub">Station completion tracker</div>
          </div>
        </div>

        <div className="att__stat">
          <span className="att__big">{done}</span>
          <span className="att__of">of {TOTAL} stations</span>
          <span className="att__pct">{pct}%</span>
        </div>

        <div className="att__bar">
          {LINES.map((l) => {
            const ls = lineStations(l);
            const d = countVisited(ls, visited);
            return (
              <div className="att__seg" key={l.id} title={`${l.name}: ${d}/${ls.size}`}>
                <span style={{ width: `${(d / ls.size) * 100}%`, background: l.color }} />
              </div>
            );
          })}
        </div>
      </div>

      {view === "map" && (
        <>
          <div className="att__tabs">
            {LINES.map((l) => {
              const ls = lineStations(l);
              const d = countVisited(ls, visited);
              const on = activeLine === l.id;
              return (
                <button
                  key={l.id}
                  className="att__tab"
                  data-on={on}
                  style={on ? { background: l.color } : {}}
                  onClick={() => setActiveLine(l.id)}
                >
                  {!on && <span className="att__tabdot" style={{ background: l.color }} />}
                  {l.name.replace(" Line", "")}
                  <span className="att__tabnum">
                    {d}/{ls.size}
                  </span>
                </button>
              );
            })}
          </div>

          {justFinished &&
            (() => {
              const l = LINES.find((x) => x.id === justFinished);
              if (!l) return null;
              return (
                <div className="att__banner" style={{ background: l.color }}>
                  ● {l.name} complete — nicely done
                </div>
              );
            })()}

          <div className="att__body" style={{ "--line": active.color } as CSSProperties}>
            {active.routes.map((r) => {
              const d = countVisited(r.stations, visited);
              return (
                <div className="att__route" key={r.id}>
                  <div className="att__rlabel">
                    {r.label}
                    <span className="att__rcount">
                      {d}/{r.stations.length}
                    </span>
                  </div>
                  {r.stations.map((name, i) => {
                    const on = name in visited;
                    const date = on ? visited[name] : null;
                    const first = i === 0;
                    const last = i === r.stations.length - 1;
                    if (!on) {
                      return (
                        <button
                          key={name + i}
                          className="att__row"
                          data-on={false}
                          data-first={first}
                          data-last={last}
                          onClick={() => markVisited(name, active)}
                          aria-pressed={false}
                        >
                          <span className="att__rail">
                            <span className="att__dot" />
                          </span>
                          <span className="att__name">{name}</span>
                        </button>
                      );
                    }
                    return (
                      <div
                        key={name + i}
                        className="att__row"
                        data-on={true}
                        data-first={first}
                        data-last={last}
                      >
                        <span className="att__rail">
                          <span className="att__dot" />
                        </span>
                        <span className="att__name">
                          {name}
                          {date && <span className="att__date">{formatDate(date)}</span>}
                        </span>
                        <button
                          className="att__remove"
                          onClick={() => removeVisit(name)}
                          aria-label={`Remove your visit to ${name}`}
                          title="Remove visit"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </>
      )}

      {view === "share" && (
        <div className="att__card">
          <div className="att__cardpct">{pct}%</div>
          <div className="att__cardsub">
            {done} of {TOTAL} MBTA stations visited
          </div>
          <div className="att__rings">
            {LINES.map((l) => (
              <Ring key={l.id} line={l} />
            ))}
          </div>
          <div className="att__handle">@a.through.t</div>
        </div>
      )}

      <div className="att__foot">
        {view === "map" ? (
          <button className="att__sharebtn" onClick={() => setView("share")}>
            Share card
          </button>
        ) : (
          <button className="att__sharebtn" onClick={() => setView("map")}>
            Back to map
          </button>
        )}
        <button className="att__link" onClick={reset}>
          Reset
        </button>
        {!persists && (
          <span className="att__note">
            Heads up: progress isn't saving in this browser, so it'll reset when you
            reload.
          </span>
        )}
        <span className="att__note">
          Station lists are a starting scaffold — they'll be verified against the MBTA V3
          API, especially the Green Line branches.
        </span>
      </div>
    </div>
  );
}
