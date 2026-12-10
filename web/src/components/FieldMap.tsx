"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import type { MergedField } from "@/lib/types";
import { STATUS_META } from "./StatusBadge";

interface FieldMapProps {
  fields: MergedField[];
  selectedId?: string | null;
  onSelectField?: (id: string) => void;
  heightClass?: string;
  interactive?: boolean;
}

const ESRI_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    "esri-world-imagery": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Imagery © Esri",
    },
  },
  layers: [
    {
      id: "esri-imagery-layer",
      type: "raster",
      source: "esri-world-imagery",
      minzoom: 0,
      maxzoom: 22,
    },
  ],
};

function toPolygonGeoJSON(fields: MergedField[], selectedId?: string | null) {
  return {
    type: "FeatureCollection" as const,
    features: fields.map((f) => ({
      type: "Feature" as const,
      geometry: f.feature.geometry,
      properties: {
        id: f.id,
        name: f.properties.name,
        village: f.properties.village,
        status: f.prediction.status,
        rank: f.prediction.rank,
        p50: f.prediction.p50,
        selected: selectedId === f.id ? 1 : 0,
      },
    })),
  };
}

function toCentroidGeoJSON(fields: MergedField[], selectedId?: string | null) {
  return {
    type: "FeatureCollection" as const,
    features: fields.map((f) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: f.centroid,
      },
      properties: {
        id: f.id,
        name: f.properties.name,
        village: f.properties.village,
        status: f.prediction.status,
        rank: f.prediction.rank,
        p50: f.prediction.p50,
        selected: selectedId === f.id ? 1 : 0,
      },
    })),
  };
}

function computeBounds(fields: MergedField[]): [[number, number], [number, number]] | null {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const f of fields) {
    const rings = f.feature.geometry?.coordinates ?? [];
    for (const ring of rings) {
      for (const [lon, lat] of ring) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  if (!Number.isFinite(minLon)) return null;
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}

export function FieldMap({
  fields,
  selectedId,
  onSelectField,
  heightClass = "h-[360px] lg:h-[580px]",
  interactive = true,
}: FieldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const styleLoadedRef = useRef(false);
  const onSelectRef = useRef(onSelectField);
  const fieldsRef = useRef(fields);
  const selectedRef = useRef(selectedId);
  const lastFittedKeyRef = useRef<string>("");

  const fieldsKey = useMemo(() => fields.map((f) => f.id).join(","), [fields]);

  useEffect(() => {
    onSelectRef.current = onSelectField;
  }, [onSelectField]);

  useEffect(() => {
    fieldsRef.current = fields;
    selectedRef.current = selectedId;
  }, [fields, selectedId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const initialBounds = computeBounds(fieldsRef.current);
    const singleField = fieldsRef.current.length === 1;
    const fitOpts: maplibregl.FitBoundsOptions = {
      padding: singleField ? 48 : 40,
      maxZoom: singleField ? 17 : 14,
      duration: 0,
    };

    const map = new maplibregl.Map({
      container,
      style: ESRI_STYLE,
      maxZoom: 18,
      ...(initialBounds
        ? { bounds: initialBounds, fitBoundsOptions: fitOpts }
        : { center: [74.52, 18.16], zoom: 11 }),
      interactive,
      attributionControl: false,
    });

    lastFittedKeyRef.current = fieldsRef.current.map((f) => f.id).join(",");

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    if (interactive) {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    }

    const setupLayers = () => {
      if (styleLoadedRef.current) return;
      styleLoadedRef.current = true;

      if (!map.getSource("fields")) {
        map.addSource("fields", {
          type: "geojson",
          data: toPolygonGeoJSON(fieldsRef.current, selectedRef.current),
        });
      }

      if (!map.getSource("field-centroids")) {
        map.addSource("field-centroids", {
          type: "geojson",
          data: toCentroidGeoJSON(fieldsRef.current, selectedRef.current),
        });
      }

      if (!map.getLayer("fields-fill")) {
        map.addLayer({
          id: "fields-fill",
          type: "fill",
          source: "fields",
          paint: {
            "fill-color": [
              "match",
              ["get", "status"],
              "ripe",
              STATUS_META.ripe.mapFill,
              "test_now",
              STATUS_META.test_now.mapFill,
              "soon",
              STATUS_META.soon.mapFill,
              "growing",
              STATUS_META.growing.mapFill,
              STATUS_META.growing.mapFill,
            ],
            "fill-opacity": ["case", ["==", ["get", "selected"], 1], 0.6, 0.42],
          },
        });
      }

      if (!map.getLayer("fields-outline")) {
        map.addLayer({
          id: "fields-outline",
          type: "line",
          source: "fields",
          paint: {
            "line-color": [
              "case",
              ["==", ["get", "selected"], 1],
              "#ffffff",
              [
                "match",
                ["get", "status"],
                "ripe",
                "#bbf7d0",
                "test_now",
                "#fde68a",
                "soon",
                "#bae6fd",
                "#e2e8f0",
              ],
            ],
            "line-width": ["case", ["==", ["get", "selected"], 1], 3.5, 2],
          },
        });
      }

      // Below zoom ~13, show a status-coloured circle marker per field so they stay clearly visible.
      if (!map.getLayer("fields-circle")) {
        map.addLayer({
          id: "fields-circle",
          type: "circle",
          source: "field-centroids",
          maxzoom: 13.5,
          paint: {
            "circle-color": [
              "match",
              ["get", "status"],
              "ripe",
              STATUS_META.ripe.mapFill,
              "test_now",
              STATUS_META.test_now.mapFill,
              "soon",
              STATUS_META.soon.mapFill,
              "growing",
              STATUS_META.growing.mapFill,
              STATUS_META.growing.mapFill,
            ],
            "circle-radius": ["case", ["==", ["get", "selected"], 1], 9.5, 7],
            "circle-stroke-color": [
              "case",
              ["==", ["get", "selected"], 1],
              "#ffffff",
              "#111827",
            ],
            "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 2.5, 1.5],
            "circle-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              12.5,
              0.95,
              13.5,
              0,
            ],
            "circle-stroke-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              12.5,
              1,
              13.5,
              0,
            ],
          },
        });
      }

      const bounds = computeBounds(fieldsRef.current);
      if (bounds) {
        const isSingle = fieldsRef.current.length === 1;
        map.fitBounds(bounds, {
          padding: isSingle ? 48 : 40,
          maxZoom: isSingle ? 17 : 14,
          duration: 0,
        });
      }

      if (interactive) {
        const showPopup = (e: maplibregl.MapLayerMouseEvent) => {
          const feat = e.features?.[0];
          if (!feat?.properties) return;
          const props = feat.properties as {
            id: string;
            village: string;
            status: string;
            rank: number;
            p50: string;
          };
          popupRef.current?.remove();
          const label =
            STATUS_META[props.status as keyof typeof STATUS_META]?.label ?? props.status;
          popupRef.current = new maplibregl.Popup({
            closeButton: false,
            closeOnClick: false,
            offset: 10,
          })
            .setLngLat(e.lngLat)
            .setHTML(
              `<div style="font-family:system-ui,sans-serif;font-size:12px;line-height:1.35;color:#182018;">
                <strong>#${props.rank} ${props.id}</strong> · ${props.village}<br/>
                <span>${label} · Est. ${props.p50}</span>
              </div>`
            )
            .addTo(map);
        };

        const handleSelect = (e: maplibregl.MapLayerMouseEvent) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (id && onSelectRef.current) {
            onSelectRef.current(id);
          }
        };

        for (const layerId of ["fields-fill", "fields-circle"]) {
          map.on("mouseenter", layerId, () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", layerId, () => {
            map.getCanvas().style.cursor = "";
            popupRef.current?.remove();
            popupRef.current = null;
          });
          map.on("mousemove", layerId, showPopup);
          map.on("click", layerId, handleSelect);
        }
      }
    };

    map.on("style.load", setupLayers);
    if (map.isStyleLoaded()) {
      setupLayers();
    }

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
      styleLoadedRef.current = false;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const polySrc = map.getSource("fields") as maplibregl.GeoJSONSource | undefined;
    if (polySrc) {
      polySrc.setData(toPolygonGeoJSON(fields, selectedId));
    }
    const pointSrc = map.getSource("field-centroids") as maplibregl.GeoJSONSource | undefined;
    if (pointSrc) {
      pointSrc.setData(toCentroidGeoJSON(fields, selectedId));
    }

    if (fieldsKey !== lastFittedKeyRef.current) {
      lastFittedKeyRef.current = fieldsKey;
      const bounds = computeBounds(fields);
      if (bounds) {
        const isSingle = fields.length === 1;
        map.fitBounds(bounds, {
          padding: isSingle ? 48 : 40,
          maxZoom: isSingle ? 17 : 14,
          duration: 300,
        });
      }
    }
  }, [fields, fieldsKey, selectedId]);

  return (
    <div className="relative overflow-hidden rounded border border-[var(--border)] bg-[var(--surface-subtle)]">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
        <span className="font-medium text-[var(--text)]">Map key:</span>
        {(["ripe", "test_now", "soon", "growing"] as const).map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm border border-black/20"
              style={{ backgroundColor: STATUS_META[status].mapFill }}
            />
            {STATUS_META[status].label}
          </span>
        ))}
      </div>
    </div>
  );
}
