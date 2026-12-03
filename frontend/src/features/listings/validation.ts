export function validateViewing(phone: string, date: string, time: string, now = Date.now()): string | null {
  // Same phone convention as Identity's UpdateProfileValidator.
  if (!/^(0|\+84)[0-9]{9,10}$/.test(phone.trim()))
    return "Số điện thoại không hợp lệ (ví dụ: 0912345678 hoặc +84912345678).";
  const scheduled = new Date(`${date}T${time}:00`).getTime();
  if (!Number.isFinite(scheduled) || scheduled <= now + 5 * 60 * 1000)
    return "Vui lòng chọn thời gian xem phòng cách hiện tại hơn 5 phút.";
  return null;
}

export function listingMoneyErrors(price: number, deposit: number) {
  return {
    price: !Number.isFinite(price) || price <= 0 ? "Giá thuê phải lớn hơn 0." : "",
    deposit: !Number.isFinite(deposit) || deposit < 0 ? "Tiền đặt cọc không được âm." : "",
  };
}

export function selectedCatalogIds(ids: number[], catalog: { id: number }[]): number[] {
  return [...new Set(ids)].filter(id => catalog.some(item => item.id === id));
}
