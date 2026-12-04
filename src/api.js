// ─────────────────────────────────────────────────────────────
// Every backend call lives in this one file. Pages and hooks import the functions
// below and never call fetch themselves.
//
// The backend address comes from VITE_API_BASE_URL in .env, e.g.
//   VITE_API_BASE_URL=http://192.168.1.16:8000
// (restart `npm run dev` after changing it)
// ─────────────────────────────────────────────────────────────

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export const sendSubscribeOtp = async () => {};
export const verifySubscribeOtp = async () => {};
export const saveSubscriber = async () => {};

// Builds ?a=1&b=2 from an object, leaving out empty values.
function toQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      qs.append(key, value);
    }
  });
  const text = qs.toString();
  return text ? `?${text}` : "";
}

// One place for the request, the error message and the JSON reading.
async function request(
  path,
  { params, signal, headers, baseUrl = BASE_URL, ...options } = {},
) {
  const res = await fetch(`${baseUrl}${path}${toQuery(params)}`, {
    ...options,
    signal,
    // Only requests with a body need Content-Type (keeps GET requests simple).
    headers: options.body
      ? { "Content-Type": "application/json", ...headers }
      : headers,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
      // Validation errors (422) come as a list of { msg, ... }.
      if (Array.isArray(body?.detail)) {
        detail = body.detail.map((d) => d.msg).filter(Boolean).join("; ");
      }
    } catch {
      /* the response was not JSON */
    }
    throw new Error(`API ${res.status}: ${detail}`);
  }

  return res.json();
}

// Kept so older code that calls apiGet(path, params, signal) keeps working.
export const apiGet = (path, params = {}, signal) =>
  request(path, { params, signal });

// ───────────── Stats ─────────────

// GET /api/stats/latest
// -> { states_uts, districts, sub_districts, development_blocks, villages, created_at }
export const getLatestStats = (signal) =>
  request("/api/stats/latest", { signal });

// ───────────── Directory ─────────────

// Frontend level name -> backend list endpoint
const LEVEL_ENDPOINT = {
  State: "/api/directory/states",
  District: "/api/directory/districts",
  "Sub-District": "/api/directory/sub-districts",
  "Development Block": "/api/directory/blocks",
  Village: "/api/directory/villages",
};

// These levels are big, so the backend paginates them (limit/offset)
export const PAGED_LEVELS = new Set([
  "District",
  "Sub-District",
  "Development Block",
  "Village",
]);
export const PAGE_SIZE = 100;

// params: { limit, offset, q, code }
export const fetchDirectory = (level, params, signal) =>
  request(LEVEL_ENDPOINT[level], { params, signal });

// params: { level, query, sort }
export const searchDirectory = ({ level, query, sort } = {}, signal) =>
  request("/api/directory/search", {
    params: { level, q: query, sort },
    signal,
  });

// ───────────── Announcements ─────────────

// GET /censusapi/api/announcements
// -> { count, data: [{ id, serial_number, title, link, created_at }] }
export const getAnnouncements = (signal) =>
  request("/censusapi/api/announcements", { signal });

// ───────────── Class breaks (classes & colours) ─────────────

// The class-break backend runs on the TL's machine (python: api_get_class_breaks).
// When the real address or path is known, change ONLY these two lines (or set
// VITE_CLASSES_API_URL in .env):
const CLASSES_BASE_URL = (
  import.meta.env.VITE_CLASSES_API_URL || "http://192.168.1.28:6999"
).replace(/\/+$/, "");
const CLASSES_PATH = "/get_class_breaks"; // <- TODO: confirm the exact path with the TL

// POST <CLASSES_BASE_URL><CLASSES_PATH>
// body: { classes: 5, column: "total_population", layer: "states" | "districts" }
// -> the break values for that column (shape handled by normalizeClassConfig)
export const getClassBreaks = (
  { classes = 5, column = "total_population", layer = "states" } = {},
  signal,
) =>
  request(CLASSES_PATH, {
    baseUrl: CLASSES_BASE_URL,
    method: "POST",
    body: JSON.stringify({ classes, column, layer }),
    signal,
  });

// ───────────── Labels (names drawn on the map) ─────────────

// POST <CLASSES_BASE_URL>/get_labels   body: { layer: "states" | "districts" }
// The backend answers { success, data: "<GeoJSON FeatureCollection as a text string>" }.
// Returns a plain list: [{ name, lon, lat }], one per state or district.
export const getLabels = async (layer = "states", signal) => {
  const raw = await request("/get_labels", {
    baseUrl: CLASSES_BASE_URL,
    method: "POST",
    body: JSON.stringify({ layer }),
    signal,
  });

  if (raw?.success === false) throw new Error("Labels are not available");

  // The GeoJSON comes as text, so it is read here once.
  const geo = typeof raw?.data === "string" ? JSON.parse(raw.data) : raw?.data;

  return (geo?.features || [])
    .map((feature) => {
      const [lon, lat] = feature.geometry?.coordinates || [];
      return {
        // Districts carry "district", states carry "state".
        name: feature.properties?.district ?? feature.properties?.state ?? "",
        lon: Number(lon),
        lat: Number(lat),
      };
    })
    .filter((label) => label.name && Number.isFinite(label.lon) && Number.isFinite(label.lat));
};

// ───────────── Info (figures for the place clicked on the map) ─────────────

// POST <CLASSES_BASE_URL>/get_info
// body: { layer: "states" | "districts", column: "total_population", location: "lat,lon" }
// -> { success, data: [{ state, population }] }  (district rows also carry "district")
export const getInfo = async ({ layer, column, location }, signal) => {
  const raw = await request("/get_info", {
    baseUrl: CLASSES_BASE_URL,
    method: "POST",
    // The backend takes the point as one text value: "lat,lon".
    body: JSON.stringify({ layer, column, location: location.join(",") }),
    signal,
  });

  if (raw?.success === false) throw new Error("No information for this place");
  return Array.isArray(raw?.data) ? raw.data : [];
};

// ───────────── Subscribe (email OTP, then details) ─────────────
// Paths are placeholders until the TL confirms them.
// export const sendSubscribeOtp = (email, signal) =>
//   request("/subscribe/send-otp", {
//     method: "POST",
//     body: JSON.stringify({ email }),
//     signal,
//   });

// export const verifySubscribeOtp = (email, otp, signal) =>
//   request("/subscribe/verify-otp", {
//     method: "POST",
//     body: JSON.stringify({ email, otp }),
//     signal,
//   });

// export const saveSubscriber = (values, signal) =>
//   request("/subscribe", {
//     method: "POST",
//     body: JSON.stringify(values),
//     signal,
//   });

// True when a backend address is configured (used to fall back to dummy data).
export const hasBackend = Boolean(BASE_URL);