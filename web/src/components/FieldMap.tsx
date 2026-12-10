"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";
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
      attribution: "Imagery © Esri",
    },
  },
  layers: [
    {
      id: "esri-imagery-layer",
      type: "raster",
      source: "esri-world-imagery",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function toMapGeoJSON(fields: MergedField[], selectedId?: string | null) {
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
  const loadedRef = useRef(false);
  const onSelectRef = useRef(onSelectField);
  const fieldsRef = useRef(fields);
  const selectedRef = useRef(selectedId);

  useEffect(() => {
    onSelectRef.current = onSelectField;
  }, [onSelectField]);

  useEffect(() => {
    fieldsRef.current = fields;
    selectedRef.current = selectedId;
  }, [fields, selectedId]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: ESRI_STYLE,
      center: [74.52, 18.16],
      zoom: 11,
      interactive,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    if (interactive) {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    }

    map.on("load", () => {
      loadedRef.current = true;
      map.addSource("fields", {
        type: "geojson",
        data: toMapGeoJSON(fieldsRef.current, selectedRef.current),
      });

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
          "fill-opacity": ["case", ["==", ["get", "selected"], 1], 0.65, 0.45],
        },
      });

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
          "line-width": ["case", ["==", ["get", "selected"], 1], 3, 1.75],
        },
      });

      const bounds = computeBounds(fieldsRef.current);
      if (bounds) {
        map.fitBounds(bounds, {
          padding: fieldsRef.current.length === 1 ? 64 : 44,
          maxZoom: fieldsRef.current.length === 1 ? 16 : 14,
          duration: 0,
        });
      }

      if (interactive) {
        map.on("mouseenter", "fields-fill", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "fields-fill", () => {
          map.getCanvas().style.cursor = "";
          popupRef.current?.remove();
          popupRef.current = null;
        });
        map.on("mousemove", "fields-fill", (e: maplibregl.MapLayerMouseEvent) => {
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
        });
        map.on("click", "fields-fill", (e: maplibregl.MapLayerMouseEvent) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (id && onSelectRef.current) {
            onSelectRef.current(id);
          }
        });
      }
    });

    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const src = map.getSource("fields") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(toMapGeoJSON(fields, selectedId));
    }
    const bounds = computeBounds(fields);
    if (bounds) {
      map.fitBounds(bounds, {
        padding: fields.length === 1 ? 64 : 44,
        maxZoom: fields.length === 1 ? 16 : 14,
        duration: 350,
      });
    }
  }, [fields, selectedId]);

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
