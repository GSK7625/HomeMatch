import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal';
const EMAIL = __ENV.TEST_EMAIL || 'tenant@homematch.vn';
const PASSWORD = __ENV.TEST_PASSWORD || 'Password123@';
const LISTING_ID = parseInt(__ENV.TEST_LISTING_ID || '1', 10);

const writeToReadSaveMs = new Trend('raw_save_cycle_ms', true);
const writeToReadUnsaveMs = new Trend('raw_unsave_cycle_ms', true);
const readAfterWriteOnlyMs = new Trend('raw_read_ms', true);
const consistencyFailures = new Counter('consistency_failures');
const unexpectedStatus = new Counter('unexpected_status');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)', 'count'],
  scenarios: {
    warmup: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 5,
      exec: 'warmup',
    },
    measure: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 100,
      startTime: '5s',
      exec: 'measure',
    },
  },
};

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/v1/identity/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (res.status !== 200) {
    throw new Error(`Login failed: ${res.status} ${res.body}`);
  }
  return { token: res.json().data.accessToken };
}

function cycle(token, record) {
  const headers = { Authorization: `Bearer ${token}` };

  // 1. Save listing -> immediate read GET /saved
  const rSave = http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers });
  const rRead1 = http.get(`${BASE_URL}/api/v1/listings/saved`, { headers });

  if (record) {
    if (rSave.status !== 200 || rRead1.status !== 200) unexpectedStatus.add(1);
    let savedVisible = false;
    try {
      const items = rRead1.json().data || [];
      savedVisible = items.some((x) => x.listingId === LISTING_ID);
    } catch (_) {}
    if (!check(rRead1, { 'saved immediately visible': () => savedVisible })) {
      consistencyFailures.add(1);
    }
    writeToReadSaveMs.add(rSave.timings.duration + rRead1.timings.duration);
    readAfterWriteOnlyMs.add(rRead1.timings.duration);
  }

  // 2. Unsave listing -> immediate read GET /saved (also leaves DB clean)
  const rUnsave = http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers });
  const rRead2 = http.get(`${BASE_URL}/api/v1/listings/saved`, { headers });

  if (record) {
    if (rUnsave.status !== 200 || rRead2.status !== 200) unexpectedStatus.add(1);
    let unsaveApplied = false;
    try {
      const items = rRead2.json().data || [];
      unsaveApplied = !items.some((x) => x.listingId === LISTING_ID);
    } catch (_) {}
    if (!check(rRead2, { 'unsave immediately reflected': () => unsaveApplied })) {
      consistencyFailures.add(1);
    }
    writeToReadUnsaveMs.add(rUnsave.timings.duration + rRead2.timings.duration);
    readAfterWriteOnlyMs.add(rRead2.timings.duration);
  }
}

export function warmup(data) {
  cycle(data.token, false);
}

export function measure(data) {
  cycle(data.token, true);
}

export function handleSummary(data) {
  const fmt = (k) => {
    const m = data.metrics[k] ? data.metrics[k].values : {};
    return {
      count: m.count || 0,
      avg: Number((m.avg || 0).toFixed(2)),
      p50: Number((m['med'] || 0).toFixed(2)),
      p95: Number((m['p(95)'] || 0).toFixed(2)),
      p99: Number((m['p(99)'] || 0).toFixed(2)),
      max: Number((m.max || 0).toFixed(2)),
    };
  };
  return {
    stdout: JSON.stringify({
      consistency_failures: data.metrics.consistency_failures ? data.metrics.consistency_failures.values.count : 0,
      unexpected_status: data.metrics.unexpected_status ? data.metrics.unexpected_status.values.count : 0,
      raw_save_cycle_ms: fmt('raw_save_cycle_ms'),
      raw_unsave_cycle_ms: fmt('raw_unsave_cycle_ms'),
      raw_read_ms: fmt('raw_read_ms'),
    }, null, 2) + '\n',
  };
}
