// Feature switches. Flip a value to true to show a feature, false to hide it.
export const SHOW_SUBSCRIBE_BUTTON = true;
// ───────────── Home page buttons ─────────────

// "Explore Directory" button in the hero section.
// (When it is hidden, the Census 2011 button is centred on its own.)
export const SHOW_EXPLORE_DIRECTORY = false;

// "Forerunner Census 2011" button + the video pop-up it opens.
export const SHOW_CENSUS_VIDEO_BUTTON = true;

// "Sources" tab (dropdown with Census of India / Local Government Directory) in the header.
export const SHOW_SOURCES_MENU = true;

// ───────────── Pages ─────────────

// Population Dashboard (Census 2011): the /population-dashboard page itself.
// Hidden until it is complete. For local testing only, use:
//   export const SHOW_POPULATION_DASHBOARD = import.meta.env.DEV;
export const SHOW_POPULATION_DASHBOARD = true;

// ───────────── Content protection (see hooks/useContentProtection.js) ─────────────

// Master switch: right click, text selection, copy / cut / drag and the save /
// view-source / print shortcuts are blocked on the pages that use the hook.
export const CONTENT_PROTECTION = true;

// Developer tools (F12, Ctrl+Shift+I / J / C). Allowed while you run `npm run dev`,
// blocked automatically in the published build. Set to true to allow them there too.
export const ALLOW_DEVTOOLS = import.meta.env.DEV;
