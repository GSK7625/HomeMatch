#!/usr/bin/env node
/**
 * Kịch bản đo kiểm tự động Hiệu năng & Chịu tải Phi chức năng (TC-NFR-PERF-01..03, TC-NFR-REL-01)
 * Sử dụng trực tiếp Node.js fetch (không cài thêm thư viện ngoài).
 *
 * Cách chạy:
 *   node scripts/nfr-benchmark.mjs
 *   BASE_URL=http://localhost ITERATIONS=20 node scripts/nfr-benchmark.mjs
 */

const BASE_URL = (process.env.BASE_URL || 'http://localhost').replace(/\/+$/, '');
const ITERATIONS = Number(process.env.ITERATIONS || 20);
const TENANT_EMAIL = process.env.TENANT_EMAIL || 'tenant@homematch.vn';
const TENANT_PASSWORD = process.env.TENANT_PASSWORD || 'Password123@';

function calcStats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const p95 = sorted[Math.min(n - 1, Math.ceil(n * 0.95) - 1)];
  return {
    min: Number(sorted[0].toFixed(1)),
    median: Number(median.toFixed(1)),
    p95: Number(p95.toFixed(1)),
    max: Number(sorted[n - 1].toFixed(1)),
  };
}

async function timedRequest(url, options = {}) {
  const start = performance.now();
  const res = await fetch(url, options);
  const text = await res.text();
  return { status: res.status, ms: performance.now() - start, text };
}

async function measureSequential(tcId, name, thresholdMs, fn) {
  await fn(); // Warm-up (loại khỏi thống kê)
  const samples = [];
  let ok2xx = 0;
  for (let i = 0; i < ITERATIONS; i++) {
    const r = await fn();
    samples.push(r.ms);
    if (r.status >= 200 && r.status < 300) ok2xx++;
  }
  const s = calcStats(samples);
  const passed = ok2xx === ITERATIONS && s.p95 <= thresholdMs;
  return { tcId, mode: `Sequential (${ITERATIONS})`, name, thresholdMs, ...s, ok: `${ok2xx}/${ITERATIONS}`, rps: '-', passed };
}

async function measureConcurrent(tcId, name, url, ccu, waves, maxP95Ms) {
  await timedRequest(url); // Warm-up
  const samples = [];
  let ok2xx = 0;
  let err5xx = 0;
  const total = ccu * waves;
  const wallStart = performance.now();

  for (let w = 0; w < waves; w++) {
    const batch = await Promise.all(
      Array.from({ length: ccu }, async () => {
        const s = performance.now();
        const r = await fetch(url);
        await r.arrayBuffer();
        return { status: r.status, ms: performance.now() - s };
      })
    );
    for (const item of batch) {
      samples.push(item.ms);
      if (item.status >= 200 && item.status < 300) ok2xx++;
      if (item.status >= 500) err5xx++;
    }
  }

  const wallSec = (performance.now() - wallStart) / 1000;
  const s = calcStats(samples);
  const rps = (total / wallSec).toFixed(1);
  const passed = err5xx === 0 && ok2xx === total && (maxP95Ms === null || s.p95 <= maxP95Ms);
  return { tcId, mode: `${ccu} CCU (${total} req)`, name, thresholdMs: maxP95Ms ?? '0% 5xx', ...s, ok: `${ok2xx}/${total}`, rps, passed };
}

async function main() {
  console.log(`=== HomeMatch Non-Functional Benchmark (${BASE_URL}) ===\n`);

  const health = await timedRequest(`${BASE_URL}/health`);
  if (health.status !== 200) {
    throw new Error(`Endpoint /health trả mã ${health.status}. Hãy khởi động Docker stack trước khi chạy.`);
  }

  const searchInit = await timedRequest(`${BASE_URL}/api/v1/listings/search?page=1&pageSize=10`);
  const searchPayload = JSON.parse(searchInit.text);
  const sampleId = searchPayload?.data?.items?.[0]?.id ?? 1;
  const totalListings = searchPayload?.data?.totalCount ?? 0;

  let accessToken = null;
  const loginBody = JSON.stringify({ email: TENANT_EMAIL, password: TENANT_PASSWORD, rememberMe: false });
  const loginInit = await timedRequest(`${BASE_URL}/api/v1/identity/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: loginBody,
  });
  if (loginInit.status === 200) {
    accessToken = JSON.parse(loginInit.text)?.data?.accessToken ?? null;
  }

  const rows = [];

  // 1. TC-NFR-PERF-01: Trang công khai & API tài khoản
  rows.push(await measureSequential('TC-NFR-PERF-01', 'GET / (Trang chủ SSR)', 3000, () => timedRequest(`${BASE_URL}/`)));
  rows.push(await measureSequential('TC-NFR-PERF-01', 'GET /listings (Danh sách SSR)', 3000, () => timedRequest(`${BASE_URL}/listings`)));
  rows.push(await measureSequential('TC-NFR-PERF-01', `GET /listings/${sampleId} (Chi tiết)`, 3000, () => timedRequest(`${BASE_URL}/listings/${sampleId}`)));

  if (accessToken) {
    rows.push(
      await measureSequential('TC-NFR-PERF-01', 'POST /identity/auth/login', 2000, () =>
        timedRequest(`${BASE_URL}/api/v1/identity/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: loginBody,
        })
      )
    );
    rows.push(
      await measureSequential('TC-NFR-PERF-01', 'GET /identity/me', 2000, () =>
        timedRequest(`${BASE_URL}/api/v1/identity/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
      )
    );
  }

  // 2. TC-NFR-PERF-02: Tìm kiếm đa tiêu chí & PostGIS
  rows.push(
    await measureSequential('TC-NFR-PERF-02', 'GET /listings/search (Lọc giá 1–5tr)', 3000, () =>
      timedRequest(`${BASE_URL}/api/v1/listings/search?minPrice=1000000&maxPrice=5000000&page=1&pageSize=10`)
    )
  );
  rows.push(
    await measureSequential('TC-NFR-PERF-02', 'GET /listings/search (PostGIS 5km)', 3000, () =>
      timedRequest(`${BASE_URL}/api/v1/listings/search?latitude=21.0285&longitude=105.8542&radiusMeters=5000&page=1&pageSize=10`)
    )
  );
  rows.push(
    await measureSequential('TC-NFR-PERF-02', 'GET /listings/map-pins (Bản đồ)', 3000, () =>
      timedRequest(`${BASE_URL}/api/v1/listings/map-pins?latitude=21.0285&longitude=105.8542&radiusMeters=5000`)
    )
  );

  // 3. TC-NFR-PERF-03: Kiểm thử chịu tải đồng thời (30 CCU & 50 CCU)
  rows.push(await measureConcurrent('TC-NFR-PERF-03', 'GET /listings/search (Tải chuẩn)', `${BASE_URL}/api/v1/listings/search?page=1&pageSize=10`, 30, 5, 2000));
  rows.push(await measureConcurrent('TC-NFR-PERF-03', 'GET / (Trang chủ dưới tải 50 CCU)', `${BASE_URL}/`, 50, 4, 3000));
  rows.push(await measureConcurrent('TC-NFR-PERF-03', 'GET /listings/search (Đỉnh 50 CCU)', `${BASE_URL}/api/v1/listings/search?page=1&pageSize=10`, 50, 4, null));

  console.log(`Tổng số tin đăng công khai hiện có: ${totalListings}\n`);
  console.log('| Mã TC | Chế độ | Kịch bản | Median (ms) | p95 (ms) | Ngưỡng | 2xx OK | RPS | Kết quả |');
  console.log('| :--- | :--- | :--- | ---: | ---: | ---: | :---: | ---: | :---: |');
  for (const r of rows) {
    console.log(
      `| ${r.tcId} | ${r.mode} | ${r.name} | ${r.median} | ${r.p95} | ${r.thresholdMs} | ${r.ok} | ${r.rps} | ${r.passed ? 'PASS' : 'FAIL'} |`
    );
  }

  const failed = rows.filter((r) => !r.passed);
  if (failed.length > 0) {
    console.error(`\nCó ${failed.length} kịch bản vượt ngưỡng mục tiêu.`);
    process.exit(1);
  }
  console.log('\nTất cả kịch bản hiệu năng và chịu tải đều ĐẠT (PASS).');
}

main().catch((err) => {
  console.error('Lỗi khi chạy benchmark:', err.message);
  process.exit(1);
});
