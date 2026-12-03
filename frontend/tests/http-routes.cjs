const assert = require('node:assert/strict');
const base = process.env.FRONTEND_TEST_URL || 'http://localhost:3000';

(async () => {
  for (const route of ['/nonexistent-page-404', '/admin/users', '/legal/no-such-policy', '/legal/__proto__']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 404, route);
    const html = await response.text();
    assert.ok(html.includes('Không tìm thấy trang'), route);
    assert.ok(html.includes('Về trang chủ'), route);
  }
  for (const slug of ['quy-che-hoat-dong', 'chinh-sach-bao-mat', 'giai-quyet-tranh-chap']) {
    const response = await fetch(`${base}/legal/${slug}`);
    assert.equal(response.status, 200, slug);
    assert.ok((await response.text()).includes('Bản dự thảo thông tin'), slug);
  }
  for (const route of ['/tenant/dashboard', '/landlord/properties', '/landlord/listings', '/landlord/utilities']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    assert.ok((await response.text()).includes('Đang kiểm tra quyền truy cập...'), route);
  }
  console.log('PASS: real Vietnamese 404s, legal slug safety/draft pages, and server-rendered hydration guards');
})().catch(error => { console.error(error); process.exitCode = 1; });
