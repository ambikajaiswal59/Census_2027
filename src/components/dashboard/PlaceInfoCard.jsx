import { formatIN } from "../../data/dashboardConfig.js";

// Card with the figures for the place clicked on the map (the ✕ closes it).
// Props: info { loading, error, rows, x, y }, paramLabel, onClose.
export default function PlaceInfoCard({ info, paramLabel, onClose }) {
  const row = info.rows?.[0];
  const isDistrictRow = Boolean(row?.district);
  const place = row ? (isDistrictRow ? row.district : row.state) : "";
  const parent = isDistrictRow ? row.state : "";
  const counts = row
    ? Object.entries(row).filter(
        ([key, value]) =>
          key !== "state" && key !== "district" && typeof value === "number",
      )
    : [];

  return (
    <div
      className="absolute z-10 w-[190px] max-w-[60%] overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white text-[12px] shadow-[0_10px_28px_-6px_rgba(2,2,68,.35)]"
      style={{ left: info.x + 14, top: info.y + 14 }}
    >
      {/* Header: place name on the brand gradient */}
      <div className="relative flex items-start gap-2 bg-gradient-to-r from-navy to-blue px-3.5 py-2.5 pr-9 text-white">
        <div className="min-w-0">
          <div className="text-[9px] font-extrabold uppercase tracking-[.14em] text-white/70">
            {isDistrictRow ? "District" : "State / UT"}
          </div>
          <div className="truncate font-serif text-[15px] font-semibold leading-tight">
            {place || "Place"}
          </div>
          {parent && (
            <div className="truncate text-[11px] text-white/80">{parent}</div>
          )}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-2.5 top-2.5 grid h-[22px] w-[22px] place-items-center rounded-md text-white/80 hover:bg-white/15 hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* Body: the figure for the selected parameter */}
      <div className="px-3.5 py-3">
        {info.loading && (
          <div className="flex items-center gap-2 text-muted">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#CFE4FA] border-t-navy" />
            Loading…
          </div>
        )}
        {info.error && <div className="text-[#B42318]">{info.error}</div>}
        {info.rows?.length === 0 && (
          <div className="text-muted">No information for this place.</div>
        )}

        {counts.map(([key, value]) => (
          <div key={key}>
            <div className="text-[9px] font-extrabold uppercase tracking-[.12em] text-muted">
              {paramLabel}
            </div>
            <div className="mt-0.5 font-serif text-[20px] font-semibold leading-none text-navy">
              {formatIN(value)}
            </div>
            {/* <div className="mt-2.5 h-1 w-full rounded-full bg-gradient-to-r from-[#CFE4FA] to-blue" /> */}
          </div>
        ))}
      </div>
    </div>
  );
}