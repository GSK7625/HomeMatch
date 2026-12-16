export function validateViewing(phone: string, date: string, time: string, now = Date.now()): string | null {
  // Same phone convention as Identity's UpdateProfileValidator.
  const normalizedPhone = phone.trim().replace(/[\s-]/g, "");
  if (!/^(0|\+84)[0-9]{9,10}$/.test(normalizedPhone))
    return "Số điện thoại không hợp lệ (ví dụ: 0912345678 hoặc +84912345678).";
  if (!date.trim() || !time.trim())
    return "Vui lòng chọn ngày và giờ xem phòng.";
  const scheduled = new Date(`${date}T${time}:00`).getTime();
  if (!Number.isFinite(scheduled) || scheduled <= now + 5 * 60 * 1000)
    return "Vui lòng chọn thời gian xem phòng cách hiện tại hơn 5 phút.";
  return null;
}

export function listingMoneyErrors(price: number, deposit: number) {
  return {
    price: !Number.isSafeInteger(price) || price <= 0 ? "Giá thuê phải là số nguyên dương." : "",
    deposit: !Number.isSafeInteger(deposit) || deposit < 0 ? "Tiền đặt cọc phải là số nguyên không âm." : "",
  };
}

export function selectedCatalogIds(ids: number[], catalog: { id: number }[]): number[] {
  return [...new Set(ids)].filter(id => catalog.some(item => item.id === id));
}
