"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@/components/map-styles.css";
import { MapPin, Navigation, ExternalLink } from "lucide-react";

interface MapLocationViewerProps {
  latitude?: number | null;
  longitude?: number | null;
  title?: string;
  address?: string;
  height?: number | string;
  heightClassName?: string;
}

// Custom Warm Architectural Editorial pin icon (Pine Teal #0F766E) for Leaflet viewer
const createViewerPinIcon = (leaflet: typeof L) => {
  return leaflet.divIcon({
    className: "hm-leaflet-viewer-marker",
    html: `
      <div style="position: relative; width: 32px; height: 32px; transform: translate(-50%, -100%);">
        <div style="width: 32px; height: 32px; background: #0f766e; border: 2.5px solid #ffffff; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); box-shadow: 0 4px 10px rgba(28,25,23,0.3); display: flex; align-items: center; justify-content: center;">
          <div style="width: 10px; height: 10px; background: #ffffff; border-radius: 50%; transform: rotate(45deg);"></div>
        </div>
        <div style="position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); width: 8px; height: 3px; background: rgba(28,25,23,0.25); border-radius: 50%; filter: blur(1px);"></div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  });
};

export const MapLocationViewer: React.FC<MapLocationViewerProps> = ({
  latitude,
  longitude,
  title,
  address,
  height = 260,
  heightClassName = "h-[260px] sm:h-[320px]",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  const effectiveHeight = typeof height === "number" ? `${height}px` : height || "260px";

  useEffect(() => {
    const containerEl = containerRef.current as (HTMLDivElement & { _leaflet_id?: number }) | null;
    if (!hasCoords || !containerEl) return;
    let isCancelled = false;

    let resizeObserver: ResizeObserver | null = null;
    let timer0: NodeJS.Timeout | null = null;
    let timer1: NodeJS.Timeout | null = null;
    let timer2: NodeJS.Timeout | null = null;

    const initMap = async () => {
      const leaflet = (await import("leaflet")).default;
      if (isCancelled || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      if (containerRef.current && (containerRef.current as { _leaflet_id?: number })._leaflet_id) {
        delete (containerRef.current as { _leaflet_id?: number })._leaflet_id;
      }

      const map = leaflet
        .map(containerRef.current, {
          zoomControl: true,
          scrollWheelZoom: true,
          doubleClickZoom: true,
          touchZoom: true,
        })
        .setView([latitude, longitude], 16);

      // Google Maps standard raster tiles - ultra fast in Vietnam (<150ms), reliable, crisp Vietnamese labels
      leaflet
        .tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
          attribution:
            '&copy; <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer">Google Maps</a>',
        })
        .addTo(map);

      const marker = leaflet
        .marker([latitude, longitude], {
          icon: createViewerPinIcon(leaflet),
        })
        .addTo(map);

      if (title || address) {
        marker.bindPopup(`
          <div style="font-size: 12px; font-family: inherit; line-height: 1.4;">
            ${title ? `<strong>${title}</strong><br/>` : ""}
            ${address ? `<span style="color: #57534e;">${address}</span>` : ""}
          </div>
        `);
      }

      mapRef.current = map;
      map.invalidateSize();

      requestAnimationFrame(() => {
        if (!isCancelled && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      });

      timer0 = setTimeout(() => {
        if (!isCancelled && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 50);

      timer1 = setTimeout(() => {
        if (!isCancelled && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 150);

      timer2 = setTimeout(() => {
        if (!isCancelled && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 400);

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          if (!isCancelled && mapRef.current) {
            mapRef.current.invalidateSize();
          }
        });
        resizeObserver.observe(containerRef.current);
      }
    };

    initMap();

    return () => {
      isCancelled = true;
      if (timer0) clearTimeout(timer0);
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      if (containerEl._leaflet_id) {
        delete containerEl._leaflet_id;
      }
    };
  }, [hasCoords, latitude, longitude, title, address]);

  if (!hasCoords) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-subtle p-6 text-center text-ink-muted space-y-2">
        <MapPin className="w-6 h-6 mx-auto text-ink-muted" aria-hidden="true" />
        <p className="text-xs font-semibold">Tòa nhà này chưa có tọa độ GPS định vị chính xác.</p>
        {address && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-primary-700 font-semibold hover:underline"
          >
            <span>Tìm địa chỉ trên Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    );
  }

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  const openStreetMapUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;

  return (
    <div className="space-y-2.5">
      <div
        className={`relative rounded-2xl overflow-hidden border border-stone-200 shadow-card bg-subtle ${heightClassName || ""}`}
        style={{ height: effectiveHeight, minHeight: "220px" }}
      >
        <div
          ref={containerRef}
          className="w-full h-full z-0"
          style={{ width: "100%", height: "100%", minHeight: "220px" }}
        />

        {/* Top-right quick actions */}
        <div className="absolute top-2.5 right-2.5 z-[400] flex items-center gap-1.5">
          <a
            href={googleMapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-600/95 hover:bg-primary-700 text-white text-xs font-semibold shadow-card transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Chỉ đường</span>
          </a>
          <a
            href={openStreetMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Mở vị trí trên OpenStreetMap"
            title="Mở trên OpenStreetMap"
            className="inline-flex items-center justify-center p-2 rounded-xl bg-surface/95 hover:bg-surface text-ink-primary shadow-card border border-stone-200 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-muted px-1 flex-wrap gap-2">
        <div className="flex items-center gap-1.5 font-mono text-ink-secondary tabular-nums">
          <MapPin className="w-3.5 h-3.5 text-primary-700 shrink-0" aria-hidden="true" />
          <span>
            Tọa độ GPS: {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </span>
        </div>
        <a
          href={googleMapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-700 hover:underline font-semibold inline-flex items-center gap-1"
        >
          <span>Xem đường đi trên Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
};
