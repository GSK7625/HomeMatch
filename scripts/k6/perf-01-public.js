import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal';

const htmlHome = new Trend('html_home_ms', true);
const htmlListings = new Trend('html_listings_ms', true);
const htmlDetail = new Trend('html_detail_ms', true);
const apiSearch = new Trend('api_search_ms', true);
const apiMapPins = new Trend('api_map_pins_ms', true);
const apiDetail = new Trend('api_detail_ms', true);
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
      startTime: '8s',
      exec: 'measureRun',
    },
  },
};

function hitAll(record) {
  const r1 = http.get(`${BASE_URL}/`, { tags: { endpoint: 'html_home' } });
  const r2 = http.get(`${BASE_URL}/listings`, { tags: { endpoint: 'html_listings' } });
  const r3 = http.get(`${BASE_URL}/listings/1`, { tags: { endpoint: 'html_detail' } });
  const r4 = http.get(`${BASE_URL}/api/v1/listings/search?page=1&pageSize=12`, { tags: { endpoint: 'api_search' } });
  const r5 = http.get(`${BASE_URL}/api/v1/listings/map-pins?limit=200`, { tags: { endpoint: 'api_map_pins' } });
  const r6 = http.get(`${BASE_URL}/api/v1/listings/1`, { tags: { endpoint: 'api_detail' } });

  const responses = [
    [r1, htmlHome],
    [r2, htmlListings],
    [r3, htmlDetail],
    [r4, apiSearch],
    [r5, apiMapPins],
    [r6, apiDetail],
  ];

  for (const [res, trend] of responses) {
    const ok = check(res, { 'status is 200': (r) => r.status === 200 });
    if (record) {
      trend.add(res.timings.duration);
      if (!ok) unexpectedStatus.add(1);
    }
  }
}

export function warmupRun() {
  hitAll(false);
}

export function measureRun() {
  hitAll(true);
}

export function handleSummary(data) {
  const keys = ['html_home_ms', 'html_listings_ms', 'html_detail_ms', 'api_search_ms', 'api_map_pins_ms', 'api_detail_ms'];
  const summary = { unexpected_status: data.metrics.unexpected_status ? data.metrics.unexpected_status.values.count : 0, routes: {} };
  for (const k of keys) {
    const m = data.metrics[k] ? data.metrics[k].values : {};
    summary.routes[k] = {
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
