"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@/components/map-styles.css";
import { MapViewportBounds, PropertyListing } from "@/types";
import {
  buildClusterPopupHtml,
  clusterListingsByZoom,
  escapeMapHtml,
  findClusterForPopupSelection,
  formatShortPinPrice,
  MapPopupSelection,
  shouldAutoFitMap,
} from "@/features/listings/map-clustering";
import { getListingDetailPath } from "@/lib/utils";
import {
  MapPin,
  Navigation,
  Sparkles,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
} from "lucide-react";

interface ListingsInteractiveMapProps {
  listings: PropertyListing[];
  totalCount?: number | null;
  truncated?: boolean;
  isLoading?: boolean;
  radiusMeters?: number;
  userLocation?: { lat: number; lng: number } | null;
  fitTriggerKey?: string | number;
  pinsFilterKey?: string | number;
  onBoundsChange?: (bounds: MapViewportBounds) => void;
  onLocateMe?: () => void;
}

function getListingCoordinates(listing: PropertyListing): [number, number] | null {
  if (
    typeof listing.latitude === "number" &&
    typeof listing.longitude === "number" &&
    Number.isFinite(listing.latitude) &&
    Number.isFinite(listing.longitude) &&
    !isNaN(listing.latitude) &&
    !isNaN(listing.longitude)
  ) {
    return [listing.latitude, listing.longitude];
  }
  return null;
}

function buildSinglePopupHtml(listing: PropertyListing): string {
  const priceText = formatShortPinPrice(listing.price);
  const coverImage =
    listing.images && listing.images.length > 0
      ? listing.images[0]
      : "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=500&q=80";

  const detailHref = getListingDetailPath(listing.id, listing.slug);

  return `
    <div class="hm-map-popup-card">
      <div class="hm-map-popup-img-wrap">
        <img src="${escapeMapHtml(coverImage)}" alt="${escapeMapHtml(listing.title)}" loading="lazy" decoding="async" />
        <span class="hm-map-popup-type-tag">${escapeMapHtml(listing.roomType || "Phòng trọ")}</span>
      </div>
      <div class="hm-map-popup-body">
        <h4 class="hm-map-popup-title" title="${escapeMapHtml(listing.title)}">
          ${escapeMapHtml(listing.title)}
        </h4>
        <p class="hm-map-popup-address">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: inline-block; vertical-align: -1px; margin-right: 3px; color: #0f766e;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          ${escapeMapHtml(listing.address || "")}
        </p>
        <div class="hm-map-popup-meta">
          <span class="hm-map-popup-price">
            ${priceText}<span class="hm-map-popup-price-unit">/tháng</span>
          </span>
          ${listing.area ? `<span class="hm-map-popup-area">${listing.area} m²</span>` : ""}
        </div>
        <a href="${escapeMapHtml(detailHref)}" class="hm-map-popup-btn">
          <span>Xem chi tiết</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </a>
      </div>
    </div>
  `;
}

export const ListingsInteractiveMap: React.FC<ListingsInteractiveMapProps> = ({
  totalCount,
  truncated = false,
  isLoading = false,
  radiusMeters,
  listings,
  userLocation,
  fitTriggerKey = "default",
  pinsFilterKey,
  onBoundsChange,
  onLocateMe,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const lastBoundsRef = useRef<L.LatLngBounds | null>(null);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const isProgrammaticMoveRef = useRef(false);
  const hasUserInteractedRef = useRef(false);
  const lastSeenFilterKeyRef = useRef<string | number>(fitTriggerKey);
  const lastAppliedFitKeyRef = useRef<string | number | null>(null);
  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;
  const activeListingCountRef = useRef(0);
  const openPopupSelectionRef = useRef<MapPopupSelection | null>(null);
  const isRebuildingMarkersRef = useRef(false);

  const [isMapReady, setIsMapReady] = useState(false);
  const [currentZoom, setCurrentZoom] = useState<number>(13);
  const [activeListingCount, setActiveListingCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fitBoundsSilentlyRef = useRef<(bounds: L.LatLngBounds) => void>(() => {});

  const fitBoundsSilently = useCallback((bounds: L.LatLngBounds) => {
    const map = mapRef.current;
    if (!map || !bounds.isValid()) return;
    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    isProgrammaticMoveRef.current = true;
    try {
      map.invalidateSize({ pan: false });
      map.fitBounds(bounds, {
        padding: isMobile ? [20, 20] : [45, 45],
        maxZoom: 16,
        animate: false,
      });
    } finally {
      isProgrammaticMoveRef.current = false;
    }
  }, []);
  fitBoundsSilentlyRef.current = fitBoundsSilently;

  useEffect(() => {
    onBoundsChangeRef.current = onBoundsChange;
  }, [onBoundsChange]);

  // Hook 1: Initialize map ONCE on component mount
  useEffect(() => {
    if (!containerRef.current) return;
    let isCancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let timer1: NodeJS.Timeout | null = null;
    let timer2: NodeJS.Timeout | null = null;
    let timer3: NodeJS.Timeout | null = null;

    const setupMap = async () => {
      const LModule = (await import("leaflet")).default;
      if (isCancelled || !containerRef.current) return;

      // Clean up existing leaflet ID if container was recycled
      const containerEl = containerRef.current as HTMLDivElement & {
        _leaflet_id?: number;
      };
      if (containerEl._leaflet_id) {
        delete containerEl._leaflet_id;
      }

      leafletRef.current = LModule;

      const map = LModule
        .map(containerRef.current, {
          zoomControl: false, // Sleek custom controls to prevent layout clashes
          scrollWheelZoom: true,
          fadeAnimation: false, // Turn off to eliminate _leaflet_pos race condition
          zoomAnimation: false, // Turn off animated transitions to prevent unmount clashes
        })
        .setView([21.0285, 105.8542], 13);

      // Google Maps standard raster tiles - ultra fast in Vietnam (<100ms), no ERR_CONNECTION_REFUSED
      LModule
        .tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
          attribution:
            '&copy; <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer">Google Maps</a>',
        })
        .addTo(map);

      const markersGroup = LModule.layerGroup().addTo(map);
      markersLayerRef.current = markersGroup;
      mapRef.current = map;

      map.on("dragstart", () => {
        hasUserInteractedRef.current = true;
      });
      map.on("zoomstart", () => {
        if (!isProgrammaticMoveRef.current) {
          hasUserInteractedRef.current = true;
        }
      });
      map.on("zoomend", () => {
        if (!isCancelled) {
          setCurrentZoom(map.getZoom());
        }
      });
      map.on("moveend", () => {
        if (isCancelled) return;
        setCurrentZoom(map.getZoom());
        if (isProgrammaticMoveRef.current) {
          return;
        }
        const b = map.getBounds();
        onBoundsChangeRef.current?.({
          minLat: Math.max(-89.9, b.getSouth()),
          maxLat: Math.min(89.9, b.getNorth()),
          minLng: Math.max(-180, b.getWest()),
          maxLng: Math.min(180, b.getEast()),
        });
      });

      // Multi-stage size invalidation to handle mobile reflow & container mount
      const triggerSizeAndFit = () => {
        if (!isCancelled && mapRef.current) {
          if (!hasUserInteractedRef.current && lastBoundsRef.current?.isValid()) {
            fitBoundsSilentlyRef.current(lastBoundsRef.current);
          } else {
            mapRef.current.invalidateSize({ pan: false });
          }
        }
      };

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          triggerSizeAndFit();
        });
        resizeObserver.observe(containerRef.current);
      }

      timer1 = setTimeout(triggerSizeAndFit, 100);
      timer2 = setTimeout(triggerSizeAndFit, 350);
      timer3 = setTimeout(triggerSizeAndFit, 700);

      setCurrentZoom(map.getZoom());
      setIsMapReady(true);
    };

    setupMap();

    return () => {
      isCancelled = true;
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      if (timer3) clearTimeout(timer3);
      if (resizeObserver) resizeObserver.disconnect();
      if (mapRef.current) {
        try {
          mapRef.current.stop();
          mapRef.current.off();
          mapRef.current.remove();
        } catch {
          // Ignore any unmount race condition
        }
        mapRef.current = null;
      }
      setIsMapReady(false);
    };
  }, []);

  // Hook 2: Update markers & clusters safely on existing map without recreating L.Map
  useEffect(() => {
    const map = mapRef.current;
    const LModule = leafletRef.current;
    const markersGroup = markersLayerRef.current;

    if (!isMapReady || !map || !LModule || !markersGroup) return;

    if (lastSeenFilterKeyRef.current !== fitTriggerKey) {
      lastSeenFilterKeyRef.current = fitTriggerKey;
      hasUserInteractedRef.current = false;
    }

    isRebuildingMarkersRef.current = true;
    try {
      markersGroup.clearLayers();
      const bounds = LModule.latLngBounds([]);

      // 1. Add user location marker if present
      if (userLocation) {
        if (radiusMeters) {
          LModule.circle([userLocation.lat, userLocation.lng], {
            radius: radiusMeters,
            weight: 2,
            color: "#0F766E",
            fillColor: "#14B8A6",
            fillOpacity: 0.12,
          }).addTo(markersGroup);
        }
        const userIcon = LModule.divIcon({
          className: "hm-user-gps-marker-wrapper",
          html: `
            <div class="hm-user-gps-marker">
              <span class="hm-user-gps-ping"></span>
              <span class="hm-user-gps-dot"></span>
            </div>
          `,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        LModule
          .marker([userLocation.lat, userLocation.lng], { icon: userIcon })
          .bindTooltip("Vị trí của bạn", { permanent: false, direction: "top" })
          .addTo(markersGroup);

        bounds.extend([userLocation.lat, userLocation.lng]);
      }

      // 2. Cluster and render markers according to current zoom
      const zoom = currentZoom;
      const clusters = clusterListingsByZoom(listings, zoom);
      const popupMarkersByClusterKey = new Map<string, L.Marker>();
      let validCount = 0;

      const bindSelectablePopup = (marker: L.Marker, selection: MapPopupSelection, clusterKey: string) => {
        marker.on("popupopen", () => {
          hasUserInteractedRef.current = true;
          openPopupSelectionRef.current = selection;
        });
        marker.on("popupclose", () => {
          if (!isRebuildingMarkersRef.current) {
            openPopupSelectionRef.current = null;
          }
        });
        popupMarkersByClusterKey.set(clusterKey, marker);
      };

      clusters.forEach((cluster) => {
        validCount += cluster.items.length;
        cluster.items.forEach((item) => {
          const c = getListingCoordinates(item);
          if (c) bounds.extend(c);
        });

        if (cluster.items.length === 1) {
          const listing = cluster.items[0];
          const priceText = formatShortPinPrice(listing.price);
          const priceIcon = LModule.divIcon({
            className: "hm-price-marker-wrapper",
            html: `
              <div class="hm-price-pin" title="${escapeMapHtml(listing.title)} - ${priceText}">
                <span>${priceText}</span>
              </div>
            `,
            iconSize: [64, 30],
            iconAnchor: [32, 30],
            popupAnchor: [0, -32],
          });

          const singleMarker = LModule
            .marker([cluster.latitude, cluster.longitude], { icon: priceIcon })
            .bindPopup(buildSinglePopupHtml(listing), {
              maxWidth: 240,
              autoPan: true,
              autoPanPadding: [12, 12],
              closeButton: true,
              className: "hm-leaflet-popup",
            });
          bindSelectablePopup(singleMarker, { type: "single", listingId: listing.id }, cluster.key);
          singleMarker.addTo(markersGroup);
          return;
        }

        const clusterIcon = LModule.divIcon({
          className: "hm-cluster-marker-wrapper",
          html: `<div class="hm-cluster-pin" title="${cluster.items.length} phòng trong cụm">${cluster.items.length} phòng</div>`,
          iconSize: [74, 38],
          iconAnchor: [37, 19],
          popupAnchor: [0, -20],
        });

        const marker = LModule.marker([cluster.latitude, cluster.longitude], { icon: clusterIcon });

        if (cluster.hasGeographicSpread && zoom < 17) {
          marker.on("click", () => {
            hasUserInteractedRef.current = true;
            const clusterBounds = LModule.latLngBounds(
              cluster.items
                .map(getListingCoordinates)
                .filter((coords): coords is [number, number] => coords !== null)
            );
            if (clusterBounds.isValid()) {
              map.fitBounds(clusterBounds, { padding: [50, 50], maxZoom: 17, animate: false });
            }
          });
        } else {
          marker.bindPopup(buildClusterPopupHtml(cluster.items), {
            maxWidth: 260,
            autoPan: true,
            autoPanPadding: [12, 12],
            closeButton: true,
            className: "hm-leaflet-popup",
          });
          bindSelectablePopup(
            marker,
            {
              type: "cluster",
              clusterKey: cluster.key,
              itemIds: cluster.items.map((item) => item.id),
            },
            cluster.key
          );
        }

        marker.addTo(markersGroup);
      });

      if (openPopupSelectionRef.current) {
        const matchedCluster = findClusterForPopupSelection(clusters, openPopupSelectionRef.current);
        const matchedMarker = matchedCluster ? popupMarkersByClusterKey.get(matchedCluster.key) : undefined;
        if (matchedMarker) {
          matchedMarker.openPopup();
        } else {
          openPopupSelectionRef.current = null;
        }
      }

      lastBoundsRef.current = bounds;
      activeListingCountRef.current = validCount;
      setActiveListingCount(validCount);

      if (
        shouldAutoFitMap({
          hasValidBounds: bounds.isValid(),
          pinCount: validCount,
          isLoading: isLoadingRef.current,
          hasUserInteracted: hasUserInteractedRef.current,
          fitTriggerKey,
          pinsFilterKey,
          lastAppliedFitKey: lastAppliedFitKeyRef.current,
        })
      ) {
        lastAppliedFitKeyRef.current = fitTriggerKey;
        fitBoundsSilently(bounds);
      }
    } catch (err) {
      console.warn("Could not update map markers", err);
    } finally {
      isRebuildingMarkersRef.current = false;
    }
  }, [isMapReady, listings, userLocation, radiusMeters, currentZoom, fitTriggerKey, pinsFilterKey, fitBoundsSilently]);

  // Hook 2b: Apply pending auto-fit once loading finishes without tearing down markers/popups
  useEffect(() => {
    const bounds = lastBoundsRef.current;
    if (!isMapReady || !bounds) return;
    if (
      shouldAutoFitMap({
        hasValidBounds: bounds.isValid(),
        pinCount: activeListingCountRef.current,
        isLoading,
        hasUserInteracted: hasUserInteractedRef.current,
        fitTriggerKey,
        pinsFilterKey,
        lastAppliedFitKey: lastAppliedFitKeyRef.current,
      })
    ) {
      lastAppliedFitKeyRef.current = fitTriggerKey;
      fitBoundsSilently(bounds);
    }
  }, [isMapReady, isLoading, fitTriggerKey, pinsFilterKey, fitBoundsSilently]);

  // Hook 3: Center on user location when GPS coordinates change
  useEffect(() => {
    if (!isMapReady || !mapRef.current || !userLocation) return;
    isProgrammaticMoveRef.current = true;
    try {
      mapRef.current.setView([userLocation.lat, userLocation.lng], 15, { animate: false });
    } finally {
      isProgrammaticMoveRef.current = false;
    }
  }, [userLocation, isMapReady]);

  // Hook 4: Re-calculate map size & bounds when entering/exiting fullscreen
  useEffect(() => {
    if (!mapRef.current) return;
    const timer = setTimeout(() => {
      if (mapRef.current) {
        if (!hasUserInteractedRef.current && lastBoundsRef.current?.isValid()) {
          fitBoundsSilently(lastBoundsRef.current);
        } else {
          mapRef.current.invalidateSize({ pan: false });
        }
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [isFullscreen, fitBoundsSilently]);

  // Zoom and fit controls
  const handleZoomIn = useCallback(() => {
    hasUserInteractedRef.current = true;
    mapRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    hasUserInteractedRef.current = true;
    mapRef.current?.zoomOut();
  }, []);

  const handleFitAll = useCallback(() => {
    const map = mapRef.current;
    const LModule = leafletRef.current;
    if (!map || !LModule || listings.length === 0) return;

    hasUserInteractedRef.current = false;
    const bounds = LModule.latLngBounds([]);
    if (userLocation) {
      bounds.extend([userLocation.lat, userLocation.lng]);
    }
    listings.forEach((l) => {
      const coords = getListingCoordinates(l);
      if (coords) bounds.extend(coords);
    });

    fitBoundsSilently(bounds);
  }, [listings, userLocation, fitBoundsSilently]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-[90] bg-surface flex flex-col p-3 sm:p-5 gap-3"
          : "bg-surface rounded-xl border border-stone-200 shadow-card p-4 sm:p-5 space-y-3.5 transition-all"
      }
    >
      {/* Map Header */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading font-semibold text-sm sm:text-base text-ink-primary tracking-tight truncate">
                Bản đồ vị trí phòng trọ
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-800 border border-primary-100 tabular-nums shrink-0">
                <Sparkles className="w-3 h-3 text-primary-600" aria-hidden="true" />
                <span>
                  {isLoading
                    ? "Đang tải ghim bản đồ..."
                    : totalCount != null
                      ? `${activeListingCount} ghim trong vùng xem / ${totalCount} phòng có vị trí`
                      : truncated
                        ? `${activeListingCount} ghim trong vùng xem / nhiều phòng phù hợp`
                        : `${activeListingCount} ghim trong vùng xem`}
                </span>
              </span>
            </div>
            <p className="text-xs text-ink-muted">
              {truncated
                ? activeListingCount === 0
                  ? "Không tìm thấy phòng phù hợp trong nhóm kết quả đầu — hãy lọc thêm hoặc thu hẹp vùng nhìn. "
                  : `Đang hiển thị tối đa ${activeListingCount} ghim nổi bật — hãy phóng to để xem chi tiết hơn. `
                : ""}
              Bấm vào cụm số hoặc giá tiền để xem phòng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onLocateMe && (
            <button
              type="button"
              onClick={onLocateMe}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-card transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
              title="Định vị vị trí hiện tại của bạn trên bản đồ"
            >
              <Navigation className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span className="hidden sm:inline">Tìm gần tôi</span>
              <span className="sm:hidden">Gần tôi</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="min-w-[40px] min-h-[40px] p-2 rounded-lg border border-stone-200 bg-subtle hover:bg-stone-200/70 text-ink-primary transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
            title={isFullscreen ? "Thu nhỏ lại" : "Mở rộng toàn màn hình"}
            aria-label={isFullscreen ? "Thu nhỏ lại" : "Mở rộng toàn màn hình"}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {isFullscreen && (
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="min-w-[40px] min-h-[40px] p-2 rounded-lg border border-stone-200 bg-subtle hover:bg-stone-200/70 text-ink-primary transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
              title="Đóng bản đồ toàn màn hình"
              aria-label="Đóng bản đồ toàn màn hình"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Leaflet Map Container */}
      <div
        className={
          isFullscreen
            ? "relative flex-1 w-full rounded-xl overflow-hidden border border-stone-200 bg-subtle"
            : "relative w-full rounded-xl overflow-hidden border border-stone-200 bg-subtle h-[340px] sm:h-[420px]"
        }
      >
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Floating Custom Map Controls (Top-Right) */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1 bg-surface/95 p-1 rounded-xl border border-stone-200 shadow-card">
          <button
            type="button"
            onClick={handleZoomIn}
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-ink-secondary hover:bg-subtle hover:text-primary-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            title="Phóng to bản đồ"
            aria-label="Phóng to bản đồ"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="w-full h-px bg-stone-200" />
          <button
            type="button"
            onClick={handleZoomOut}
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-ink-secondary hover:bg-subtle hover:text-primary-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            title="Thu nhỏ bản đồ"
            aria-label="Thu nhỏ bản đồ"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="w-full h-px bg-stone-200" />
          <button
            type="button"
            onClick={handleFitAll}
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-ink-secondary hover:bg-subtle hover:text-primary-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
            title="Căn chỉnh hiển thị toàn bộ phòng"
            aria-label="Căn chỉnh hiển thị toàn bộ phòng"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Floating helper pill (Bottom-Left) */}
        <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-80px)] bg-surface/95 px-3 py-1.5 rounded-full border border-stone-200 shadow-card text-xs font-medium text-ink-secondary flex items-center gap-2 pointer-events-none truncate">
          <span className="w-2 h-2 rounded-full bg-primary-600 animate-pulse shrink-0" aria-hidden="true" />
          <span className="sm:hidden truncate">Chạm ghim để xem</span>
          <span className="hidden sm:inline">Bấm vào ghim giá tiền để xem phòng</span>
        </div>
      </div>
    </div>
  );
};
