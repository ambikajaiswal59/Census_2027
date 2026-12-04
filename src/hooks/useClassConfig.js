import { useEffect, useMemo, useState } from "react";
import { getClassBreaks } from "../api.js";
import {
  CLASSIFICATION_OPTIONS,
  COLOR_RAMPS,
  DEFAULT_RAMP_ID,
  getRangesFromBreaks,
  formatIN,
} from "../data/dashboardConfig.js";

// ─────────────────────────────────────────────────────────────
// Loads the class breaks (and, if the backend sends them, the colour ramps and legend
// labels) from the backend. If the backend is unreachable or answers in an unexpected
// shape, the dashboard keeps working with the built-in values.
//
// The backend's exact JSON is not known yet, so everything about its shape lives in
// normalizeClassConfig() below. When the TL gives a sample response, only that function
// needs to change.
// ─────────────────────────────────────────────────────────────

const FALLBACK = {
  classOptions: CLASSIFICATION_OPTIONS,
  ramps: COLOR_RAMPS,
  breaks: null, // null = the dashboard keeps computing breaks itself
  classes: null,
  ranges: null,
  source: "local",
};

// Accepts a few likely spellings for each field and returns ONE fixed shape:
// { classOptions, ramps, breaks: number[]|null, ranges: [{id,label,color}]|null }
export function normalizeClassConfig(raw) {
  const data = raw?.data ?? raw ?? {};

  // The backend answers { success, data: [{ class_id, min_value, max_value }, ...] }.
  // Each item is one class; its max_value is the cut-off to the next class.
  const items = Array.isArray(data) ? data : data.classes || data.data || [];
  const classes = items
    .filter((c) => c && typeof c === "object")
    .map((c, index) => ({
      id: c.class_id ?? c.id,
      min: Number(c.min_value ?? c.min),
      max: Number(c.max_value ?? c.max),
      // Colour from the backend: on the class itself, or in a `colors` list by position.
      color: c.color ?? c.colour ?? c.hex ?? data.colors?.[index] ?? null,
    }))
    .filter((c) => Number.isFinite(c.min) && Number.isFinite(c.max))
    .sort((a, b) => a.id - b.id);

  // Inner cut-offs (classes - 1 values): the max of every class except the last.
  // A plain array of numbers is also accepted, in case the backend changes.
  const plain = (Array.isArray(data) ? data : data.breaks || [])
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const breaks = classes.length
    ? classes.slice(0, -1).map((c) => c.max)
    : plain;

  const classOptions =
    data.classOptions || data.class_options || data.classes_options || [];

  const rawRamps = data.ramps || data.palettes || [];
  const ramps = rawRamps
    .map((r, i) => ({
      id: String(r.id ?? r.key ?? r.name ?? i).toLowerCase(),
      name: r.name ?? r.label ?? String(r.id ?? i),
      colors: r.colors ?? r.palette ?? [],
      outline: r.outline,
    }))
    .filter((r) => r.colors.length > 0);

  const rawRanges = data.legend || data.ranges || [];
  const ranges = rawRanges.map((r, i) => ({
    id: r.id ?? i,
    label: r.label ?? r.name ?? `${r.min ?? ""} – ${r.max ?? ""}`,
    color: r.color ?? r.colour ?? r.hex,
  }));

  return {
    classOptions: classOptions.length ? classOptions : FALLBACK.classOptions,
    ramps: ramps.length ? ramps : FALLBACK.ramps,
    breaks: breaks.length ? breaks : null,
    classes: classes.length ? classes : null, // [{ id, min, max }] for colouring the map
    ranges: ranges.length ? ranges : null,
    source: "backend",
  };
}

// table: "states" | "districts" …; column: e.g. "total_population"; classCount: 5 or 3
export default function useClassConfig({
  table = "states",
  column = "total_population",
  classCount = 5,
  rampId = DEFAULT_RAMP_ID, // the chosen colour ramp (colours the legend and map)
  enabled = true, // false = do not call the backend (columns it does not support yet)
} = {}) {
  const [state, setState] = useState({
    ...FALLBACK,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!column || !enabled) {
      setState({ ...FALLBACK, loading: false, error: null });
      return undefined;
    }
    const controller = new AbortController();
    // Drop the previous answer while the new one loads, so no old classes show.
    setState((s) => ({
      ...s,
      loading: true,
      error: null,
      breaks: null,
      classes: null,
    }));

    getClassBreaks(
      { classes: classCount, column, layer: table },
      controller.signal,
    )
      .then((raw) => {
        // The backend answered for another column (or said no): treat it as unsupported.
        if (raw?.success === false || (raw?.column && raw.column !== column)) {
          setState({
            ...FALLBACK,
            loading: false,
            error: "No classes for this column",
          });
          return;
        }
        setState({ ...normalizeClassConfig(raw), loading: false, error: null });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState({ ...FALLBACK, loading: false, error: err.message });
      });

    return () => controller.abort();
  }, [table, column, classCount, enabled]);

  // Ranges in the dashboard's own shape ({ id, label, min, max, color }), or null when
  // the backend has no answer (then the dashboard keeps its own ranges).
  // Labels show each class's own min_value – max_value from the backend, so the
  // first and last classes show their real bounds instead of "<" and ">".
  const ranges = useMemo(() => {
    const base = getRangesFromBreaks(state.breaks, classCount, rampId);
    // No backend classes, or a class without a backend colour: no ranges (nothing old).
    if (!base || !state.classes || state.classes.length !== base.length) {
      return null;
    }
    // Colours come from the ramp chosen in "Classes gradation" (getRangesFromBreaks).
    return base.map((range, index) => ({
      ...range,
      // Numbers the tile server needs to colour the map (first class starts at 0).
      tileMin: index === 0 ? 0 : state.classes[index].min,
      // TL rule: only the last class's upper limit is doubled, so the top class covers
      // the largest states. The legend labels above keep the backend's values.
      tileMax:
        index === base.length - 1
          ? state.classes[index].max * 2
          : state.classes[index].max,
      // The first class starts at 0, like the other legend ranges.
      label: `${formatIN(index === 0 ? 0 : state.classes[index].min)} – ${formatIN(state.classes[index].max)}`,
    }));
  }, [state.breaks, state.classes, classCount, rampId]);

  return { ...state, ranges };
}
