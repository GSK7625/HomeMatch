import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal';
const EMAIL = __ENV.TEST_EMAIL || 'tenant@homematch.vn';
const PASSWORD = __ENV.TEST_PASSWORD || 'Password123@';
const LISTING_ID = __ENV.TEST_LISTING_ID || '1';

const apiLogin = new Trend('api_login_ms', true);
const apiMe = new Trend('api_me_ms', true);
const apiSave = new Trend('api_save_ms', true);
const unexpectedStatus = new Counter('unexpected_status');

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)', 'count'],
  scenarios: {
    warmup: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 5,
      exec: 'warmupMeAndSave',
    },
    measure_me_and_save: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 205,
      startTime: '5s',
      exec: 'measureMeAndSave',
    },
    // Login endpoint enforces RateLimiting (100 req/min). Pace at ~82 req/min (every 730ms) so 205 samples measure login latency cleanly without tripping 429.
    measure_login: {
      executor: 'constant-arrival-rate',
      rate: 82,
      timeUnit: '1m',
      duration: '155s',
      preAllocatedVUs: 2,
      maxVUs: 5,
      startTime: '5s',
      exec: 'measureLogin',
    },
  },
};

function doLogin() {
  return http.post(
    `${BASE_URL}/api/v1/identity/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'login' } }
  );
}

export function setup() {
  const res = doLogin();
  if (res.status !== 200) {
    throw new Error(`Setup login failed: ${res.status} ${res.body}`);
  }
  const body = res.json();
  return { token: body.data.accessToken };
}

export function warmupMeAndSave(data) {
  const headers = { Authorization: `Bearer ${data.token}` };
  http.get(`${BASE_URL}/api/v1/identity/me`, { headers });
  // Even toggle count (save + unsave) leaves state unchanged
  http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers });
  http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers });
}

export function measureMeAndSave(data) {
  const headers = { Authorization: `Bearer ${data.token}` };
  const rMe = http.get(`${BASE_URL}/api/v1/identity/me`, { headers, tags: { endpoint: 'me' } });
  const okMe = check(rMe, { 'me 200': (r) => r.status === 200 });
  apiMe.add(rMe.timings.duration);
  if (!okMe) unexpectedStatus.add(1);

  // Save (true) then immediately Unsave (false) -> restores state, records save API sample
  const rSave = http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers, tags: { endpoint: 'save' } });
  const okSave = check(rSave, { 'save 200': (r) => r.status === 200 });
  apiSave.add(rSave.timings.duration);
  if (!okSave) unexpectedStatus.add(1);

  const rUnsave = http.post(`${BASE_URL}/api/v1/listings/${LISTING_ID}/save`, null, { headers, tags: { endpoint: 'unsave' } });
  const okUnsave = check(rUnsave, { 'unsave 200': (r) => r.status === 200 });
  if (!okUnsave) unexpectedStatus.add(1);
}

export function measureLogin() {
  const rLogin = doLogin();
  const okLogin = check(rLogin, { 'login 200': (r) => r.status === 200 });
  apiLogin.add(rLogin.timings.duration);
  if (!okLogin) unexpectedStatus.add(1);
}

export function handleSummary(data) {
  const keys = ['api_login_ms', 'api_me_ms', 'api_save_ms'];
  const summary = { unexpected_status: data.metrics.unexpected_status ? data.metrics.unexpected_status.values.count : 0, apis: {} };
  for (const k of keys) {
    const m = data.metrics[k] ? data.metrics[k].values : {};
    summary.apis[k] = {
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
