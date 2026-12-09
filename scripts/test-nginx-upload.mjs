#!/usr/bin/env node
/**
 * Kiểm chứng Nginx Reverse Proxy client_max_body_size (TC-SEC-03-B):
 * Gửi multipart/form-data tới http://localhost/api/v1/listings/1/images/uploads
 * để xác minh ảnh hưởng của multipart overhead đối với video đúng 50 MB và > 50 MB.
 */
const BASE_URL = (process.env.BASE_URL || 'http://localhost').replace(/\/+$/, '');

async function sendMultipart(label, byteLength, mimeType, fileName) {
  const boundary = '----HomeMatchNfrBoundary7MA4YWxkTrZu0gW';
  const header = Buffer.from(
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n`,
    'utf8'
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const payload = Buffer.alloc(byteLength, 0);
  if (mimeType === 'video/mp4') {
    payload[3] = 0x18;
    Buffer.from('ftypisom').copy(payload, 4);
  } else {
    payload[0] = 0xff; payload[1] = 0xd8; payload[2] = 0xff; payload[3] = 0xe0;
  }

  const body = Buffer.concat([header, payload, footer]);
  const res = await fetch(`${BASE_URL}/api/v1/listings/1/images/uploads`, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  });
  const text = await res.text();
  return { label, fileBytes: byteLength, totalHttpBytes: body.length, status: res.status, server: res.headers.get('server'), snippet: text.slice(0, 120).replace(/\s+/g, ' ') };
}

(async () => {
  const cases = [
    await sendMultipart('JPEG 5 MB via Nginx (with multipart overhead)', 5 * 1024 * 1024, 'image/jpeg', 'test-5mb.jpg'),
    await sendMultipart('MP4 exact 50 MB via Nginx (with multipart overhead)', 50 * 1024 * 1024, 'video/mp4', 'test-50mb.mp4'),
    await sendMultipart('MP4 50 MB + 1 byte via Nginx', 50 * 1024 * 1024 + 1, 'video/mp4', 'test-over-50mb.mp4'),
  ];
  for (const c of cases) {
    console.log(JSON.stringify(c));
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
