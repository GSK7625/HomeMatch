import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal';
const TARGET_CCU = parseInt(__ENV.TARGET_CCU || '30', 10);
const WARMUP_VUS = Math.max(1, Math.min(5, TARGET_CCU));

const overallDuration = new Trend('overall_req_ms', true);
const holdDuration = new Trend('hold_req_ms', true);
const holdHomeDuration = new Trend('hold_home_ms', true);
const holdSearchDuration = new Trend('hold_search_ms', true);
const reqTotal = new Counter('total_requests');
const reqHold = new Counter('hold_requests');
const status5xx = new Counter('status_5xx');
const status4xx = new Counter('status_4xx');
const networkErrors = new Counter('network_errors');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)', 'count'],
  scenarios: {
    concurrent_load: {
      executor: 'ramping-vus',
      startVUs: WARMUP_VUS,
      stages: [
        { duration: '30s', target: WARMUP_VUS },   // Warm-up: 30s
        { duration: '30s', target: TARGET_CCU },   // Ramp-up: 30s
        { duration: '5m', target: TARGET_CCU },    // Hold: 5m
      ],
      gracefulRampDown: '5s',
    },
  },
};

export function setup() {
  return { startMs: Date.now() };
}

export default function (data) {
  const isHold = (Date.now() - data.startMs) >= 60_000;

  const rHome = http.get(`${BASE_URL}/`, { tags: { route: 'home' } });
  const rSearch = http.get(`${BASE_URL}/api/v1/listings/search?page=1&pageSize=12`, { tags: { route: 'search' } });
  const rPins = http.get(`${BASE_URL}/api/v1/listings/map-pins?limit=200`, { tags: { route: 'map_pins' } });

  for (const [res, name] of [[rHome, 'home'], [rSearch, 'search'], [rPins, 'pins']]) {
    reqTotal.add(1);
    overallDuration.add(res.timings.duration);
    if (res.status === 0) {
      networkErrors.add(1);
    } else if (res.status >= 500) {
      status5xx.add(1);
    } else if (res.status >= 400) {
      status4xx.add(1);
    }
    check(res, { 'no 5xx and status 200': (r) => r.status === 200 });

    if (isHold) {
      reqHold.add(1);
      holdDuration.add(res.timings.duration);
      if (name === 'home') holdHomeDuration.add(res.timings.duration);
      if (name === 'search') holdSearchDuration.add(res.timings.duration);
    }
  }

  sleep(0.5);
}

export function handleSummary(data) {
  const mOverall = data.metrics.overall_req_ms ? data.metrics.overall_req_ms.values : {};
  const mHold = data.metrics.hold_req_ms ? data.metrics.hold_req_ms.values : {};
  const mHoldHome = data.metrics.hold_home_ms ? data.metrics.hold_home_ms.values : {};
  const mHoldSearch = data.metrics.hold_search_ms ? data.metrics.hold_search_ms.values : {};
  const mHttpReqs = data.metrics.http_reqs ? data.metrics.http_reqs.values : {};

  const total = data.metrics.total_requests ? data.metrics.total_requests.values.count : 0;
  const holdCount = data.metrics.hold_requests ? data.metrics.hold_requests.values.count : 0;
  const c5xx = data.metrics.status_5xx ? data.metrics.status_5xx.values.count : 0;
  const c4xx = data.metrics.status_4xx ? data.metrics.status_4xx.values.count : 0;
  const netErr = data.metrics.network_errors ? data.metrics.network_errors.values.count : 0;

  const summary = {
    target_ccu: TARGET_CCU,
    schedule: '30s warmup -> 30s ramp-up -> 5m hold',
    total_requests: total,
    hold_requests: holdCount,
    overall_rps: Number((mHttpReqs.rate || 0).toFixed(2)),
    hold_rps: Number((holdCount / 300.0).toFixed(2)),
    status_5xx_count: c5xx,
    status_5xx_pct: total > 0 ? Number(((c5xx * 100) / total).toFixed(4)) : 0,
    status_4xx_count: c4xx,
    network_errors: netErr,
    overall_ms: {
      avg: Number((mOverall.avg || 0).toFixed(2)),
      p50: Number((mOverall['med'] || 0).toFixed(2)),
      p95: Number((mOverall['p(95)'] || 0).toFixed(2)),
      p99: Number((mOverall['p(99)'] || 0).toFixed(2)),
      max: Number((mOverall.max || 0).toFixed(2)),
    },
    hold_ms: {
      avg: Number((mHold.avg || 0).toFixed(2)),
      p50: Number((mHold['med'] || 0).toFixed(2)),
      p95: Number((mHold['p(95)'] || 0).toFixed(2)),
      p99: Number((mHold['p(99)'] || 0).toFixed(2)),
      max: Number((mHold.max || 0).toFixed(2)),
    },
    hold_home_p95_ms: Number((mHoldHome['p(95)'] || 0).toFixed(2)),
    hold_search_p95_ms: Number((mHoldSearch['p(95)'] || 0).toFixed(2)),
  };

  return {
    stdout: JSON.stringify(summary, null, 2) + '\n',
  };
}
