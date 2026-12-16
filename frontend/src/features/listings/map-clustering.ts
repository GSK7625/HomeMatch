import { PropertyListing } from "@/types";
import { getListingDetailPath } from "@/lib/utils";

export interface MapClusterItem {
  key: string;
  latitude: number;
  longitude: number;
  items: PropertyListing[];
  hasGeographicSpread: boolean;
}

export interface AutoFitCheckInput {
  hasValidBounds: boolean;
  pinCount: number;
  isLoading: boolean;
  hasUserInteracted: boolean;
  fitTriggerKey: string | number;
  pinsFilterKey?: string | number;
  lastAppliedFitKey: string | number | null;
}

export type MapPopupSelection =
  | { type: "single"; listingId: string }
  | { type: "cluster"; clusterKey: string; itemIds: string[] };

export function findClusterForPopupSelection(
  clusters: MapClusterItem[],
  selection: MapPopupSelection | null
): MapClusterItem | null {
  if (!selection || clusters.length === 0) {
    return null;
  }

  if (selection.type === "single") {
    const exactSingle = clusters.find(
      (cluster) => cluster.items.length === 1 && cluster.items[0].id === selection.listingId
    );
    if (exactSingle) return exactSingle;
    return (
      clusters.find((cluster) =>
        cluster.items.some((item) => item.id === selection.listingId)
      ) ?? null
    );
  }

  const exactCluster = clusters.find((cluster) => cluster.key === selection.clusterKey);
  if (exactCluster) return exactCluster;

  const targetIds = new Set(selection.itemIds);
  let bestCluster: MapClusterItem | null = null;
  let bestOverlap = 0;
  for (const cluster of clusters) {
    let overlap = 0;
    for (const item of cluster.items) {
      if (targetIds.has(item.id)) overlap += 1;
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestCluster = cluster;
    }
  }
  return bestCluster;
}

export function escapeMapHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function formatShortPinPrice(price: number): string {
  return price >= 1000000
    ? (price / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tr"
    : (price / 1000).toLocaleString("vi-VN") + "k";
}

/**
 * Quyết định có tự động fitBounds hay không:
 * chỉ fit khi dữ liệu ghim khớp đúng với bộ lọc hiện tại (pinsFilterKey === fitTriggerKey),
 * không đang tải và người dùng chưa tự kéo/zoom bản đồ sau lần đổi bộ lọc gần nhất.
 */
export function shouldAutoFitMap({
  hasValidBounds,
  pinCount,
  isLoading,
  hasUserInteracted,
  fitTriggerKey,
  pinsFilterKey,
  lastAppliedFitKey,
}: AutoFitCheckInput): boolean {
  if (!hasValidBounds || pinCount <= 0 || isLoading || hasUserInteracted) {
    return false;
  }
  if (pinsFilterKey !== undefined && pinsFilterKey !== fitTriggerKey) {
    return false;
  }
  return lastAppliedFitKey !== fitTriggerKey;
}

/**
 * Render đầy đủ toàn bộ phòng trong cụm (hỗ trợ > 8 phòng với danh sách cuộn được).
 */
export function buildClusterPopupHtml(items: PropertyListing[]): string {
  const rows = items
    .map((item) => {
      const detailHref = getListingDetailPath(item.id, item.slug);
      return `
      <a href="${escapeMapHtml(detailHref)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;text-decoration:none;border:1px solid #e7e5e4;background:#faf9f6;">
        <span style="font-size:12px;font-weight:600;color:#1c1917;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">${escapeMapHtml(item.title)}</span>
        <span style="font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;color:#0f766e;white-space:nowrap;">${formatShortPinPrice(item.price)}</span>
      </a>`;
    })
    .join("");

  return `
    <div style="width:248px;max-width:calc(100vw - 48px);padding:10px;font-family:inherit;">
      <div style="font-size:13px;font-weight:700;color:#1c1917;margin-bottom:8px;">
        ${items.length} phòng tại khu vực này
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;padding-right:2px;">
        ${rows}
      </div>
    </div>
  `;
}

function projectToWorldPixels(lat: number, lng: number, zoom: number, cellSizePx: number) {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const scale = 256 * Math.pow(2, zoom);
  const worldX = ((lng + 180) / 360) * scale;
  const worldY = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return {
    cellX: Math.floor(worldX / cellSizePx),
    cellY: Math.floor(worldY / cellSizePx),
  };
}

/**
 * Gom cụm các phòng ở gần nhau theo ô lưới pixel dựa trên mức zoom hiện tại.
 * - Các phòng cùng tọa độ (ví dụ nhiều phòng trong cùng một tòa nhà) vẫn được gom thành 1 cụm
 *   ở mọi mức zoom để không bị che khuất nhau trên bản đồ.
 */
export function clusterListingsByZoom(
  listings: PropertyListing[],
  zoom: number,
  cellSizePx = 56
): MapClusterItem[] {
  const effectiveCell = zoom >= 17 ? 16 : cellSizePx;
  const buckets = new Map<string, PropertyListing[]>();

  for (const item of listings) {
    if (
      typeof item.latitude !== "number" ||
      typeof item.longitude !== "number" ||
      !Number.isFinite(item.latitude) ||
      !Number.isFinite(item.longitude)
    ) {
      continue;
    }

    const { cellX, cellY } = projectToWorldPixels(item.latitude, item.longitude, zoom, effectiveCell);
    const key = `${cellX}:${cellY}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const clusters: MapClusterItem[] = [];
  for (const [key, items] of buckets.entries()) {
    let latSum = 0;
    let lngSum = 0;
    let minLat = items[0].latitude!;
    let maxLat = items[0].latitude!;
    let minLng = items[0].longitude!;
    let maxLng = items[0].longitude!;

    for (const item of items) {
      const lat = item.latitude!;
      const lng = item.longitude!;
      latSum += lat;
      lngSum += lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }

    clusters.push({
      key,
      latitude: latSum / items.length,
      longitude: lngSum / items.length,
      items,
      hasGeographicSpread: maxLat - minLat > 0.00025 || maxLng - minLng > 0.00025,
    });
  }

  return clusters;
}
