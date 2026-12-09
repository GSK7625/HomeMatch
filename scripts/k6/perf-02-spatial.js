import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal';

const searchMulti = new Trend('search_multifilter_ms', true);
const searchRadius = new Trend('search_radius_5km_ms', true);
const mapPinsRadius = new Trend('map_pins_radius_5km_ms', true);
const unexpectedStatus = new Counter('unexpected_status');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)', 'count'],
  scenarios: {
    warmup: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 5,
      exec: 'warmupRun',
    },
    measure: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 205,
      startTime: '5s',
      exec: 'measureRun',
    },
  },
};

function hitSpatial(record) {
  const r1 = http.get(
    `${BASE_URL}/api/v1/listings/search?minPrice=1000000&maxPrice=12000000&roomType=STUDIO&page=1&pageSize=12`,
    { tags: { endpoint: 'search_multifilter' } }
  );
  const r2 = http.get(
    `${BASE_URL}/api/v1/listings/search?latitude=21.0285&longitude=105.8542&radiusMeters=5000&page=1&pageSize=20`,
    { tags: { endpoint: 'search_radius_5km' } }
  );
  const r3 = http.get(
    `${BASE_URL}/api/v1/listings/map-pins?latitude=21.0285&longitude=105.8542&radiusMeters=5000&limit=300`,
    { tags: { endpoint: 'map_pins_radius_5km' } }
  );

  for (const [res, trend] of [[r1, searchMulti], [r2, searchRadius], [r3, mapPinsRadius]]) {
    const ok = check(res, { 'status is 200': (r) => r.status === 200 });
    if (record) {
      trend.add(res.timings.duration);
      if (!ok) unexpectedStatus.add(1);
    }
  }
}

export function warmupRun() {
  hitSpatial(false);
}

export function measureRun() {
  hitSpatial(true);
}

export function handleSummary(data) {
  const keys = ['search_multifilter_ms', 'search_radius_5km_ms', 'map_pins_radius_5km_ms'];
  const summary = {
    base_url: BASE_URL,
    unexpected_status: data.metrics.unexpected_status ? data.metrics.unexpected_status.values.count : 0,
    endpoints: {},
  };
  for (const k of keys) {
    const m = data.metrics[k] ? data.metrics[k].values : {};
    summary.endpoints[k] = {
      count: m.count || 0,
      avg: Number((m.avg || 0).toFixed(2)),
      p50: Number((m['med'] || 0).toFixed(2)),
      p95: Number((m['p(95)'] || 0).toFixed(2)),
      p99: Number((m['p(99)'] || 0).toFixed(2)),
      max: Number((m.max || 0).toFixed(2)),
    };
  }
  return {
    stdout: JSON.stringify(summary, null, 2) + '\n',
  };
}
