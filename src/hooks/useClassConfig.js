import { useEffect, useState } from "react";
import { getClassConfig } from "../api.js";
import {
  CLASSIFICATION_OPTIONS,
  COLOR_RAMPS,
  DEFAULT_RAMP_ID,
} from "../data/dashboardConfig.js";

// ─────────────────────────────────────────────────────────────
// Loads the class counts, colour ramps and legend ranges from the backend.
// If the backend is unreachable or answers in an unexpected shape, the dashboard keeps
// working with the built-in values from data/dashboardConfig.js.
//
// The backend's exact JSON is not known yet, so everything about its shape lives in
// normalizeClassConfig() below. When the TL gives the real format, only that function
// (and the request body in us
// eClassConfig) needs to change.
// ─────────────────────────────────────────────────────────────

const FALLBACK = {
  classOptions: CLASSIFICATION_OPTIONS,
  ramps: COLOR_RAMPS,
  ranges: null, // null = the dashboard keeps computing ranges itself
  tileUrl: null,
  source: "local",
};

// Accepts a few likely spellings for each field and returns ONE fixed shape:
// { classOptions: [5,3], ramps: [{id,name,colors,outline?}], ranges: [{id,label,color}], tileUrl }
export function normalizeClassConfig(raw) {
  const data = raw?.data ?? raw ?? {};

  const classOptions =
    data.classOptions || data.class_options || data.classes_options || [];

  const rawRamps = data.ramps || data.palettes || data.colors || [];
  const ramps = rawRamps
    .map((r, i) => ({
      id: String(r.id ?? r.key ?? r.name ?? i).toLowerCase(),
      name: r.name ?? r.label ?? String(r.id ?? i),
      colors: r.colors ?? r.palette ?? [],
      outline: r.outline,
    }))
    .filter((r) => r.colors.length > 0);

  const rawRanges = data.legend || data.ranges || data.breaks || [];
  const ranges = rawRanges.map((r, i) => ({
    id: r.id ?? i,
    label: r.label ?? r.name ?? `${r.min ?? ""} – ${r.max ?? ""}`,
    color: r.color ?? r.colour ?? r.hex,
  }));

  return {
    classOptions: classOptions.length ? classOptions : FALLBACK.classOptions,
    ramps: ramps.length ? ramps : FALLBACK.ramps,
    ranges: ranges.length ? ranges : null,
    tileUrl: data.tileUrl ?? data.tile_url ?? null,
    source: "backend",
  };
}

// column: the field being shown (e.g. "households"); classCount: 5 or 3; rampId: "yellow"…
export default function useClassConfig({
  column,
  classCount = 5,
  rampId = DEFAULT_RAMP_ID,
} = {}) {
  const [state, setState] = useState({
    ...FALLBACK,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!column) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    getClassConfig(
      { column, classes: classCount, palette: rampId },
      controller.signal,
    )
      .then((raw) =>
        setState({ ...normalizeClassConfig(raw), loading: false, error: null }),
      )
      .catch((err) => {
        if (err.name === "AbortError") return;
        // keep working with the built-in values
        setState({ ...FALLBACK, loading: false, error: err.message });
      });

    return () => controller.abort();
  }, [column, classCount, rampId]);

  return state;
}
