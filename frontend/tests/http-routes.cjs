const assert = require('node:assert/strict');
const base = process.env.FRONTEND_TEST_URL || 'http://localhost:3000';

(async () => {
  for (const route of ['/', '/listings']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    for (const removed of ['Bách - Kinh - Xây', 'Khu vực tìm nhiều:', 'Khu vực sinh viên', 'Trọ gần ĐH Quốc Gia Hà Nội', 'Trọ gần ĐH HUTECH', 'Căn hộ dịch vụ Quận 1']) {
      assert.ok(!html.includes(removed), `${route}: removed area shortcut ${removed}`);
    }
    assert.ok(html.includes('href="/listings"'), `${route}: ordinary listings navigation remains`);
    if (route === '/') {
      assert.ok(html.includes('Tỉnh / Thành phố'), 'home province search remains');
      assert.ok(!html.includes('Loại phòng') && !html.includes('Khoảng giá'), 'home roomType and priceRange filters removed');
      assert.ok(html.includes('Từ khóa tìm kiếm') && html.includes('Tìm phòng'), 'home keyword search remains');
      assert.ok(html.includes('Homestay') && html.includes('Dãy trọ'), 'home property tabs remain');
    }
  }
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
  console.log('PASS: area shortcuts removed with ordinary search/filters preserved, real Vietnamese 404s, legal pages and SSR guards');
})().catch(error => { console.error(error); process.exitCode = 1; });
