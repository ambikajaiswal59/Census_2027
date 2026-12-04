import { useEffect, useRef, useState } from "react";
import Map from "ol/Map.js";
import View from "ol/View.js";
import TileLayer from "ol/layer/Tile.js";
import VectorLayer from "ol/layer/Vector.js";
import VectorSource from "ol/source/Vector.js";
import XYZ from "ol/source/XYZ.js";
import Feature from "ol/Feature.js";
import Point from "ol/geom/Point.js";
import { Style, Text, Fill, Stroke } from "ol/style.js";
import { transformExtent, fromLonLat, toLonLat } from "ol/proj.js";
import { defaults as defaultInteractions } from "ol/interaction.js";
import "ol/ol.css";
import { getInfo, getLabels } from "../../api.js";
import PlaceInfoCard from "./PlaceInfoCard.jsx";
import { getParameters } from "../../data/dashboardConfig.js";

// OpenLayers map of the census dashboard.
//
// For now the map is ONE layer: the coloured tiles painted by the backend tile
// server. The old browser-drawn layers (state / district shapes, borders, picked-area

// outline and names) are removed, so there is no hover, click-to-select on the map yet.
// The zoom, reset and fullscreen buttons still work. Names are drawn only when the abc
// button is on (showLabels), from the backend's /get_labels.

// Address of the tile server. Put VITE_TILE_URL in .env to change it without editing
// this file (for example VITE_TILE_URL=http://192.168.1.28:6999).

const TILE_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_TILE_URL) ||
  "http://192.168.1.28:6999";

// Tile URL for the current ranges and level. Colours and breaks come from the
// backend's classes (ranges carry tileMin / tileMax); the table follows State / District.
// Returns null when the backend has not sent classes: then no coloured tiles are drawn.
function buildTileUrl(level, column, ranges) {
  const fromBackend = (ranges || []).filter((r) => Number.isFinite(r.tileMax));
  if (!fromBackend.length) return null;

  const colors = fromBackend.map((r) => r.color);
  const values = fromBackend.map((r) => [r.tileMin, r.tileMax]);
  const table = level === "District" ? "districts" : "states";
  // Boundary style per level: states are darker and thicker than districts.
  const outline =
    table === "districts"
      ? { width: 1, color: "#9E9E9E" } // grey
      : { width: 2, color: "#404040" }; // dark grey (whole numbers only)

  return `${TILE_BASE_URL}/thematic/{z}/{x}/{y}.png?column=${encodeURIComponent(column)}&layer=${table}&method=ranges&outlineWidth=${outline.width}&opacity=1.0&outlineColor=${encodeURIComponent(outline.color)}&classes=${fromBackend.length}&classesColors=${encodeURIComponent(colors)}&classesValues=${encodeURIComponent(values)}`;
}

// State boundary drawn above the district tiles so state lines stay visible.
// Given by the tile server team; shown only on the District level.
const STATE_BOUNDARY_URL = `${TILE_BASE_URL}/boundary/{z}/{x}/{y}.png?&layer=states&outlineWidth=1&opacity=0.01&outlineColor=${encodeURIComponent("#404040")}&fillColor=${encodeURIComponent("#10623bff")}`;

// India, in lon / lat, used to frame the first view and the reset button.
const INDIA_EXTENT_LONLAT = [68.1, 6.5, 97.5, 37.3];

const MIN_ZOOM_OFFSET = 0.3; // how far you can zoom out from the framed view
const MAX_ZOOM = 9.2; // State / UT map zooms less far
const MAX_ZOOM_DISTRICT = 10.4;

// One tile layer for one tile URL. A new URL means a new layer (see the effect below).
function createTileLayer(url) {
  const layer = new TileLayer({
    source: new XYZ({
      url,
      minZoom: 5,
      maxZoom: 18,
      crossOrigin: "anonymous",
      tileSize: 256,
      transition: 0,
      wrapX: false,
    }),
    zIndex: 0,
  });

  // Say in the browser console why no colours show (server down, wrong column or
  // table, blocked by CORS).
  let warned = false;
  layer.getSource().on("tileloaderror", (event) => {
    if (warned) return;
    warned = true;
    console.warn(
      "[map tiles] A tile failed to load. Open this address in a browser tab to see why:",
      event.tile?.getKey?.(),
    );
  });

  return layer;
}

// Name key for matching a table row to a place from the backend ("Tamil Nadu" == "Tamilnadu").
const nameKey = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

// Moves the view to a place and zooms in (states to level 6, districts to level 8,
// or stays where it is when already closer).
function zoomView(view, lon, lat, isDistrict) {
  const maxZoom = isDistrict ? MAX_ZOOM_DISTRICT : MAX_ZOOM;
  const wanted = isDistrict ? 8 : 6;
  view.animate({
    center: fromLonLat([lon, lat]),
    zoom: Math.min(maxZoom, Math.max(view.getZoom() ?? 0, wanted)),
    duration: 500,
  });
}

// Names as a vector layer: one point per state / district, text drawn with a white halo
// so it reads on any colour. declutter hides names that would overlap.
function createLabelLayer(labels) {
  const features = labels.map((label) => {
    const feature = new Feature({
      geometry: new Point(fromLonLat([label.lon, label.lat])),
    });
    feature.set("name", label.name);
    return feature;
  });

  return new VectorLayer({
    source: new VectorSource({ features }),
    zIndex: 2, // above the tiles and the state boundary
    declutter: true,
    style: (feature) =>
      new Style({
        text: new Text({
          text: feature.get("name"),
          font: "600 11px Inter, system-ui, sans-serif",
          fill: new Fill({ color: "#020244" }),
          stroke: new Stroke({ color: "#FFFFFF", width: 3 }),
          padding: [2, 2, 2, 2],
        }),
      }),
  });
}

export default function OlMap({
  level,
  activeParamKey, // the selected column (e.g. "total_population"), sent to the tile server
  ranges = [],
  showLabels = false, // names on the map (the abc button in MapCard)
  selectedRow = null, // a row picked in the table: the map zooms to that place
  onControlsReady, // ({ zoomIn, zoomOut, reset })
  onLoaded, // the map is on screen (hides MapCard's loader)
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const tileLayerRef = useRef(null);
  const mapRef = useRef(null);
  const boundaryLayerRef = useRef(null);
  const labelLayerRef = useRef(null);
  const infoRequest = useRef(0); // counts clicks, so only the latest answer is shown
  const [info, setInfo] = useState(null); // figures of the place clicked on the map
  const frameRef = useRef(null);
  const levelReady = useRef(false); // false until the first level run (no reset on first load) // fits India in the view (the default view)
  const labelCache = useRef({}); // place names and positions per layer, loaded once
  const lastPoint = useRef(null); // the place last clicked: refetched when the column changes

  const isDistrict = level === "District";

  // Always the latest callbacks, read inside OpenLayers events (created once).
  const live = useRef({});
  const tileUrl = buildTileUrl(level, activeParamKey, ranges);
  live.current = { onLoaded, tileUrl, level, activeParamKey };

  /* ---------------- build the map once ---------------- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const view = new View({
      projection: "EPSG:3857",
      center: [0, 0],
      zoom: 4.5,
      minZoom: 3,
      maxZoom: MAX_ZOOM,
      constrainResolution: false,
    });
    viewRef.current = view;

    const map = new Map({
      target: host,
      layers: [],
      view,
      controls: [],
      interactions: defaultInteractions({
        altShiftDragRotate: false,
        pinchRotate: false,
      }),
    });

    mapRef.current = map;

    // A click on the map asks the backend for the figures of that place (get_info).
    map.on("singleclick", (event) => {
      const [lon, lat] = toLonLat(event.coordinate);
      const { level: currentLevel, activeParamKey: column } = live.current;
      const layer = currentLevel === "District" ? "districts" : "states";
      // The clicked place is zoomed to and moved to the middle of the map;
      // its figures card opens there too.
      const size = map.getSize() || [0, 0];
      const [x, y] = [size[0] / 2, size[1] / 2];
      const view = viewRef.current;
      if (view) {
        const maxZoom =
          currentLevel === "District" ? MAX_ZOOM_DISTRICT : MAX_ZOOM;
        const wanted = currentLevel === "District" ? 8 : 6;
        view.animate({
          center: fromLonLat([lon, lat]),
          zoom: Math.min(maxZoom, Math.max(view.getZoom() ?? 0, wanted)),
          duration: 500,
        });
      }
      const requestId = ++infoRequest.current;
      lastPoint.current = { layer, location: [lat, lon], x, y };

      setInfo({ loading: true, x, y });
      getInfo({ layer, column, location: [lat, lon] })
        .then((rows) => {
          if (requestId === infoRequest.current) setInfo({ rows, x, y });
        })
        .catch((err) => {
          if (requestId === infoRequest.current) {
            setInfo({ error: err.message, x, y });
          }
        });
    });

    const indiaExtent = transformExtent(
      INDIA_EXTENT_LONLAT,
      "EPSG:4326",
      "EPSG:3857",
    );

    const frame = (duration = 0) => {
      const size = map.getSize();
      if (!size || !size[0] || !size[1]) return;

      view.fit(indiaExtent, {
        size,
        padding: [10, 10, 10, 10],
        duration,
      });
    };

    frameRef.current = frame;

    let framed = false;

    // Keep the canvas the size of its box (fullscreen, window resize, flex layout).
    const observer = new ResizeObserver(() => {
      map.updateSize();
      map.render();

      // Frame only once the box has both a width and a height (the card may still be sizing).
      if (!framed && map.getSize()?.[0] && map.getSize()?.[1]) {
        framed = true;
        frame(0);

        const z = view.getZoom();
        if (typeof z === "number") {
          view.setMinZoom(Math.max(1, z - MIN_ZOOM_OFFSET));
        }
      }
    });
    observer.observe(host);

    // The loader goes away once the map has drawn for the first time.
    map.once("rendercomplete", () => live.current.onLoaded?.());

    onControlsReady?.({
      zoomIn: () =>
        view.animate({ zoom: (view.getZoom() ?? 5) + 0.4, duration: 200 }),
      zoomOut: () =>
        view.animate({ zoom: (view.getZoom() ?? 5) - 0.4, duration: 200 }),
      reset: () => {
        // Back to the default view: the figures card closes and the place is forgotten.
        lastPoint.current = null;
        setInfo(null);
        frame(450);
      },
    });

    // On first load, do what the refresh button does for the view: fit the default view
    // shortly after the map is built, once the card has settled.
    const autoFit = setTimeout(() => frame(450), 300);

    return () => {
      clearTimeout(autoFit);
      observer.disconnect();
      map.setTarget(undefined);
      map.dispose();
      viewRef.current = null;
      mapRef.current = null;
      tileLayerRef.current = null;
      boundaryLayerRef.current = null;
      labelLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- ranges or level changed: new tile layer ---------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (tileUrl) {
      tileLayerRef.current = createTileLayer(tileUrl);
      map.addLayer(tileLayerRef.current);
      // Re-read the box size and redraw: tiles that arrive after the first paint
      // would otherwise stay hidden until the next view change.
      map.updateSize();
      map.render();
    }
  }, [tileUrl]);

  /* ---------------- district level: state boundary above the tiles ---------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (boundaryLayerRef.current) {
      map.removeLayer(boundaryLayerRef.current);
      boundaryLayerRef.current = null;
    }
    if (isDistrict) {
      const layer = new TileLayer({
        source: new XYZ({
          url: STATE_BOUNDARY_URL,
          minZoom: 5,
          maxZoom: 18,
          crossOrigin: "anonymous",
          tileSize: 256,
          transition: 0,
          wrapX: false,
        }),
        zIndex: 1, // above the district tiles (zIndex 0)
      });
      boundaryLayerRef.current = layer;
      map.addLayer(layer);
    }
  }, [isDistrict]);

  /* ---------------- first data on the page: reset the view, as the refresh button does ---------------- */
  // Runs once, when the colour tiles first have their data (page load or redirect).
  // Same as pressing the refresh button: default view, figures card closed.
  const autoResetDone = useRef(false);
  useEffect(() => {
    if (!tileUrl || autoResetDone.current) return undefined;
    autoResetDone.current = true;

    const id = setTimeout(() => {
      lastPoint.current = null;
      setInfo(null);
      frameRef.current?.(450);
    }, 300);
    return () => clearTimeout(id);
  }, [tileUrl]);

  /* ---------------- abc button: names of the states / districts ---------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    // Remove the names on screen first (switched off, or the level changed).
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }
    if (!showLabels) return undefined;

    const controller = new AbortController();
    getLabels(isDistrict ? "districts" : "states", controller.signal)
      .then((labels) => {
        // Ignore an answer that arrives after the names were switched off or the map ended.
        if (controller.signal.aborted || mapRef.current !== map) return;
        if (labelLayerRef.current) map.removeLayer(labelLayerRef.current);
        labelLayerRef.current = createLabelLayer(labels);
        map.addLayer(labelLayerRef.current);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        console.warn("[map labels] Names could not be loaded:", err.message);
      });

    return () => controller.abort();
  }, [showLabels, isDistrict]);

  /* ---------------- level switched ---------------- */
  // The tiles are the same for both levels for now, so there is nothing to reload:
  // only zoom limit changes, and the page's loader is cleared.
  useEffect(() => {
    viewRef.current?.setMaxZoom(isDistrict ? MAX_ZOOM_DISTRICT : MAX_ZOOM);
    lastPoint.current = null; // the place belongs to the level it was clicked on
    setInfo(null);
    if (levelReady.current) frameRef.current?.(450); // a level switch shows the default view
    levelReady.current = true;

    // Clear the page's loader a moment later: the parent card turns it on after
    // this effect runs, so clearing it straight away would leave it stuck on.
    const id = setTimeout(() => live.current.onLoaded?.(), 60);
    return () => clearTimeout(id);
  }, [isDistrict]);

  /* ---------------- column changed: refresh the open place's figure ---------------- */
  // Declared after the level effect, so a level switch clears the place first.
  useEffect(() => {
    const point = lastPoint.current;
    if (!point) return;

    const requestId = ++infoRequest.current;
    setInfo({ loading: true, x: point.x, y: point.y });
    getInfo({
      layer: point.layer,
      column: activeParamKey,
      location: point.location,
    })
      .then((rows) => {
        if (requestId === infoRequest.current)
          setInfo({ rows, x: point.x, y: point.y });
      })
      .catch((err) => {
        if (requestId === infoRequest.current) {
          setInfo({ error: err.message, x: point.x, y: point.y });
        }
      });
  }, [activeParamKey]);

  // Opens the figures card for a place, in the middle of the map.
  function openPlaceInfo(layer, lat, lon, x, y) {
    lastPoint.current = { layer, location: [lat, lon], x, y };
    const requestId = ++infoRequest.current;

    setInfo({ loading: true, x, y });
    getInfo({
      layer,
      column: live.current.activeParamKey,
      location: [lat, lon],
    })
      .then((rows) => {
        if (requestId === infoRequest.current) setInfo({ rows, x, y });
      })
      .catch((err) => {
        if (requestId === infoRequest.current)
          setInfo({ error: err.message, x, y });
      });
  }

  /* ---------------- table row picked: zoom to that state / district ---------------- */
  useEffect(() => {
    if (!selectedRow) return undefined;

    const layer = isDistrict ? "districts" : "states";
    const wanted = nameKey(
      isDistrict ? selectedRow.district : selectedRow.state,
    );
    if (!wanted) return undefined;

    let cancelled = false;
    const zoomToRow = (labels) => {
      const view = viewRef.current;
      const hit = labels.find((label) => nameKey(label.name) === wanted);
      if (cancelled || !view || !hit) return;
      zoomView(view, hit.lon, hit.lat, isDistrict);

      // The place's figures card opens at once, like a map click.
      const size = mapRef.current?.getSize() || [0, 0];
      openPlaceInfo(layer, hit.lat, hit.lon, size[0] / 2, size[1] / 2);
    };

    if (labelCache.current[layer]) {
      zoomToRow(labelCache.current[layer]);
    } else {
      getLabels(layer)
        .then((labels) => {
          labelCache.current[layer] = labels;
          zoomToRow(labels);
        })
        .catch((err) =>
          console.warn(
            "[map zoom] Place positions could not be loaded:",
            err.message,
          ),
        );
    }

    return () => {
      cancelled = true;
    };
  }, [selectedRow, isDistrict]);

  return (
    <>
      <div ref={hostRef} className="absolute inset-0" />
      {info && (
        <PlaceInfoCard
          info={info}
          paramLabel={
            getParameters().find((p) => p.key === activeParamKey)?.label ||
            "Population"
          }
          onClose={() => {
            lastPoint.current = null;
            setInfo(null);
          }}
        />
      )}
    </>
  );
}
