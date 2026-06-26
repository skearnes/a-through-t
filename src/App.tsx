import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { LINES, allStations, lineStations, type Line } from "./data";
import {
  loadVisited,
  saveVisited,
  loadLines,
  saveLines,
  today,
  type Visited,
} from "./storage";
import { fetchLines } from "./mbta";
import "./App.css";

type SyncState = "idle" | "syncing" | "error";

/** Format an ISO YYYY-MM-DD as a short "Mon D, YYYY" label. */
function formatSyncedAt(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Open a date input's native picker, ignoring the error if it's already open. */
function openPicker(el: HTMLInputElement): void {
  try {
    el.showPicker?.();
  } catch {
    // showPicker throws if a picker is already showing — nothing to do.
  }
}

/**
 * Keyboard handler for a picker-only date input: block manual digit entry, but
 * let Enter/Space open the native calendar so it stays keyboard-accessible.
 */
function pickerOnlyKeyDown(e: ReactKeyboardEvent<HTMLInputElement>): void {
  e.preventDefault();
  if (e.key === "Enter" || e.key === " ") openPicker(e.currentTarget);
}

function countVisited(names: Iterable<string>, visited: Visited): number {
  let n = 0;
  for (const name of names) if (name in visited) n += 1;
  return n;
}

export default function App() {
  const [lines, setLines] = useState<Line[]>(LINES);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [visited, setVisited] = useState<Visited>({});
  const [loaded, setLoaded] = useState(false);
  const [persists, setPersists] = useState(true);
  const [activeLine, setActiveLine] = useState("red");
  const [view, setView] = useState<"map" | "share">("map");
  const [justFinished, setJustFinished] = useState<string | null>(null);

  const ALL = useMemo(() => allStations(lines), [lines]);
  const TOTAL = ALL.size;

  // Load cached MBTA-synced data (falling back to the static list) and saved
  // progress once on mount.
  useEffect(() => {
    const cached = loadLines();
    const startLines = cached?.lines ?? LINES;
    setLines(startLines);
    setSyncedAt(cached?.syncedAt ?? null);
    const { visited: saved, persists: ok } = loadVisited(allStations(startLines));
    setVisited(saved);
    setPersists(ok);
    setLoaded(true);
  }, []);

  const persist = useCallback((next: Visited) => {
    if (!saveVisited(next)) setPersists(false);
  }, []);

  // Pull the authoritative station lists from the MBTA V3 API. On success the
  // new lists are cached and any saved check-ins for stations that no longer
  // exist are dropped; on failure we keep whatever lists we already had.
  const sync = useCallback(async () => {
    setSyncState("syncing");
    setSyncError(null);
    try {
      const fresh = await fetchLines();
      const at = new Date().toISOString();
      setLines(fresh);
      setSyncedAt(at);
      saveLines({ lines: fresh, syncedAt: at });
      const known = allStations(fresh);
      setVisited((prev) => {
        const next: Visited = {};
        for (const [name, date] of Object.entries(prev)) {
          if (known.has(name)) next[name] = date;
        }
        persist(next);
        return next;
      });
      setSyncState("idle");
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Sync failed");
      setSyncState("error");
    }
  }, [persist]);

  // Mark a station visited with a chosen date (confirmed via the date picker).
  // Tapping an already-visited station is a no-op here — removal is a separate,
  // deliberate action so a stray tap can't wipe a recorded visit.
  const markVisited = useCallback(
    (name: string, line: Line, date: string) => {
      setVisited((prev) => {
        if (name in prev) return prev;
        const next: Visited = { ...prev, [name]: date || today() };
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

  // Edit a recorded visit date. An empty value keeps the station marked but
  // clears its date (null = visited, date unknown).
  const setVisitDate = useCallback(
    (name: string, iso: string) => {
      setVisited((prev) => {
        if (!(name in prev)) return prev;
        const value = iso || null;
        if (prev[name] === value) return prev;
        const next: Visited = { ...prev, [name]: value };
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

  const done = useMemo(() => countVisited(ALL, visited), [ALL, visited]);
  const pct = TOTAL ? Math.round((done / TOTAL) * 100) : 0;
  const active = lines.find((l) => l.id === activeLine) ?? lines[0];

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
          {lines.map((l) => {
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
            {lines.map((l) => {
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
              const l = lines.find((x) => x.id === justFinished);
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
                      // Tapping a station opens the date picker to confirm the
                      // visit date rather than marking it immediately. A full-row
                      // transparent date input is the tap target; choosing a date
                      // (the picker's confirmation) marks the station.
                      return (
                        <div
                          key={name + i}
                          className="att__row att__row--pick"
                          data-on={false}
                          data-first={first}
                          data-last={last}
                        >
                          <span className="att__rail">
                            <span className="att__dot" />
                          </span>
                          <span className="att__name">{name}</span>
                          <input
                            className="att__pick"
                            type="date"
                            max={today()}
                            onKeyDown={pickerOnlyKeyDown}
                            onClick={(e) => openPicker(e.currentTarget)}
                            onChange={(e) =>
                              e.target.value && markVisited(name, active, e.target.value)
                            }
                            aria-label={`Mark ${name} visited — choose a visit date`}
                          />
                        </div>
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
                        <span className="att__name">{name}</span>
                        <input
                          className="att__date"
                          type="date"
                          value={date ?? ""}
                          max={today()}
                          onKeyDown={pickerOnlyKeyDown}
                          onClick={(e) => openPicker(e.currentTarget)}
                          onChange={(e) => setVisitDate(name, e.target.value)}
                          aria-label={`Visit date for ${name}`}
                        />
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
            {lines.map((l) => (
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
        <button
          className="att__link"
          onClick={sync}
          disabled={syncState === "syncing"}
        >
          {syncState === "syncing" ? "Syncing…" : "Sync from MBTA"}
        </button>
        {!persists && (
          <span className="att__note">
            Heads up: progress isn't saving in this browser, so it'll reset when you
            reload.
          </span>
        )}
        {syncState === "error" && (
          <span className="att__note att__note--err">
            Couldn't sync ({syncError}). Showing the
            {syncedAt ? " last synced" : " offline"} station list.
          </span>
        )}
        <span className="att__note">
          {syncedAt
            ? `Stations synced from the MBTA on ${formatSyncedAt(syncedAt)}.`
            : "Using the built-in offline station list — tap “Sync from MBTA” for the latest."}
        </span>
      </div>
    </div>
  );
}
