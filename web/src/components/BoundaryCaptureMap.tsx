"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";

export interface CornerPoint {
  lon: number;
  lat: number;
  accuracyM?: number;
}

interface BoundaryCaptureMapProps {
  corners: CornerPoint[];
  tapEnabled: boolean;
  onAddCorner: (corner: CornerPoint) => void;
  focusCenter?: [number, number] | null;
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

function buildCaptureGeoJSON(corners: CornerPoint[]) {
  const features: GeoJSON.Feature[] = corners.map((c, idx) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [c.lon, c.lat] },
    properties: { index: idx + 1 },
  }));

  if (corners.length >= 2) {
    const coords = corners.map((c) => [c.lon, c.lat]);
    if (corners.length >= 3) {
      features.push({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [[...coords, coords[0]]],
        },
        properties: { kind: "boundary" },
      });
    } else {
      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: coords,
        },
        properties: { kind: "edge" },
      });
    }
  }

  return {
    type: "FeatureCollection" as const,
    features,
  };
}

export function BoundaryCaptureMap({
  corners,
  tapEnabled,
  onAddCorner,
  focusCenter,
}: BoundaryCaptureMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const tapEnabledRef = useRef(tapEnabled);
  const onAddRef = useRef(onAddCorner);
  const cornersRef = useRef(corners);

  useEffect(() => {
    tapEnabledRef.current = tapEnabled;
  }, [tapEnabled]);

  useEffect(() => {
    onAddRef.current = onAddCorner;
  }, [onAddCorner]);

  useEffect(() => {
    cornersRef.current = corners;
  }, [corners]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: ESRI_STYLE,
      center: [74.5245, 18.1492], // Baramati / Malegaon Bk
      zoom: 15,
      maxZoom: 18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("style.load", () => {
      loadedRef.current = true;
      map.addSource("capture", {
        type: "geojson",
        data: buildCaptureGeoJSON(cornersRef.current),
      });

      map.addLayer({
        id: "capture-fill",
        type: "fill",
        source: "capture",
        filter: ["==", "$type", "Polygon"],
        paint: {
          "fill-color": "#22c55e",
          "fill-opacity": 0.35,
        },
      });

      map.addLayer({
        id: "capture-line",
        type: "line",
        source: "capture",
        filter: ["in", "$type", "Polygon", "LineString"],
        paint: {
          "line-color": "#fde047",
          "line-width": 2.5,
        },
      });

      map.addLayer({
        id: "capture-points",
        type: "circle",
        source: "capture",
        filter: ["==", "$type", "Point"],
        paint: {
          "circle-radius": 6,
          "circle-color": "#ffffff",
          "circle-stroke-color": "#14532d",
          "circle-stroke-width": 2,
        },
      });
    });

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      if (!tapEnabledRef.current) return;
      onAddRef.current({
        lon: +e.lngLat.lng.toFixed(6),
        lat: +e.lngLat.lat.toFixed(6),
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = tapEnabled ? "crosshair" : "";
  }, [tapEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const src = map.getSource("capture") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(buildCaptureGeoJSON(corners));
    }
  }, [corners]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCenter) return;
    map.flyTo({ center: focusCenter, zoom: Math.max(map.getZoom(), 16), duration: 500 });
  }, [focusCenter]);

  return (
    <div className="overflow-hidden rounded border border-[var(--border)] bg-[var(--surface-subtle)]">
      <div ref={containerRef} className="h-[300px] w-full sm:h-[360px]" />
      <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
        {tapEnabled
          ? "Tap on the satellite map to mark each corner of the field."
          : "GPS walk mode: corners added from your phone GPS appear on the map."}
      </div>
    </div>
  );
}
