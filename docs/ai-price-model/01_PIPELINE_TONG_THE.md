# PIPELINE TỔNG THỂ – MÔ HÌNH ƯỚC LƯỢNG GIÁ CHÀO THUÊ (HomeMatch)

> **Câu hỏi mô hình trả lời:** "Một phòng có các đặc điểm như thế này thường được đăng cho thuê với giá khoảng bao nhiêu?"
> **Đầu vào:** khu vực, diện tích, loại phòng, tiện ích, nội thất, tầng, số người tối đa…
> **Nhãn:** giá chào thuê thực tế ghi trong tin đăng (VND/tháng).
> **Đầu ra:** khoảng giá `P10 – P50 – P90` + các yếu tố ảnh hưởng chính.
> **Trạng thái hiện tại:** Đã triển khai hoàn chỉnh tại `homematch-price-model/` (phiên bản model `20261101-v1`, **26.041** mẫu sạch, **38** đặc trưng đầu vào, tích hợp Docker + .NET Backend + Next.js Frontend).

---

## 1. Sơ đồ tổng thể

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ 1. Thu thập  │→ │ 2. Làm sạch  │→ │ 3. Geocoding │→ │ 4. Feature   │
│ (local)      │  │ & chuẩn hóa  │  │ (lat/lng)    │  │ engineering  │
└──────────────┘  └──────────────┘  └──────────────┘  └──────┬───────┘
                                                             │
┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────▼───────┐
│ 8. Giám sát  │← │ 7. Triển khai│← │ 6. Đánh giá  │← │ 5. Chia tập  │
│ & retrain    │  │ FastAPI      │  │ & giải thích │  │ & huấn luyện │
└──────────────┘  └──────────────┘  └──────────────┘  │ (Kaggle)     │
                                                      └──────────────┘
```

| Giai đoạn | Chạy ở đâu | Đầu ra chính |
|---|---|---|
| 1. Thu thập | Máy local | `data/raw/*.html`, `raw_listings.jsonl` |
| 2. Làm sạch | Local | `data/interim/clean_listings.csv` |
| 3. Geocoding | Local | `data/interim/geocoded.csv` |
| 4–6. Feature, huấn luyện, đánh giá | **Kaggle** | `model_*.joblib`, `feature_schema.json`, `metrics.json` |
| 7. Triển khai | Server dự án | Service `POST /api/price-estimate` |
| 8. Giám sát | Server dự án | Log, báo cáo lệch dữ liệu |

---

## 2. Cấu trúc thư mục repo đề xuất

```
homematch-price-model/
├── data/
│   ├── raw/                  # HTML thô đã cào (không commit)
│   ├── interim/              # dữ liệu trung gian
│   └── processed/            # file upload lên Kaggle
├── scraper/
│   ├── crawl_list.py         # lấy URL tin theo trang/danh mục
│   ├── crawl_detail.py       # tải HTML từng tin
│   └── parse_detail.py       # parse HTML → JSON
├── pipeline/
│   ├── clean.py
│   ├── geocode.py
│   └── features.py
├── notebooks/
│   └── train_kaggle.ipynb
├── service/                  # FastAPI (xem file 03)
├── models/                   # artifact tải về từ Kaggle
├── config.yaml
└── README.md
```

---

## 3. Giai đoạn 0 – Chuẩn bị & pháp lý

- [ ] Đọc `robots.txt` và điều khoản sử dụng của nguồn dữ liệu; ghi lại kết luận vào báo cáo.
- [ ] Chỉ thu thập trường cần cho mô hình. **Không** thu thập: số điện thoại, tên/Zalo chủ nhà, ảnh.
- [ ] Ghi rõ nguồn và mục đích học thuật trong báo cáo.
- [ ] Phạm vi địa lý: **Hà Nội** và **TP.HCM** (khớp `properties.administrative_provinces`).
- [ ] Mục tiêu kích thước: 5.000 – 15.000 tin sau khi làm sạch.

---

## 4. Giai đoạn 1 – Thu thập dữ liệu

### 4.1 Chiến lược 2 bước (tách tải và parse)

1. **Crawl list:** duyệt trang danh sách theo tỉnh/danh mục, thu URL tin.
2. **Crawl detail:** tải HTML từng tin, lưu `data/raw/{listing_id}.html`.
3. **Parse:** đọc HTML đã lưu → JSON. Khi sửa lỗi parse chỉ cần chạy lại bước này, không cào lại.

### 4.2 Quy tắc cào lịch sự

| Quy tắc | Giá trị đề xuất |
|---|---|
| Độ trễ giữa request | 1–3 giây ngẫu nhiên |
| Retry | Tối đa 3 lần, backoff lũy thừa |
| User-Agent | Trình duyệt thông thường, kèm thông tin liên hệ nếu có thể |
| Dừng khi | Gặp HTTP 403/429 liên tục → nghỉ và giảm tốc độ |
| Lưu trạng thái | File checkpoint để chạy tiếp khi bị ngắt |

### 4.3 Schema dữ liệu thô (`raw_listings.jsonl`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `source` | str | `phongtro123`, … |
| `source_id` | str | ID tin trên site |
| `url` | str | |
| `title` | str | Chỉ dùng để trích thông tin, không đưa vào mô hình |
| `category` | str | Phòng trọ / Nhà nguyên căn / Căn hộ mini / … |
| `price_raw` | str | Ví dụ "2,5 triệu/tháng" |
| `area_raw` | str | Ví dụ "25 m²" |
| `address_raw` | str | Địa chỉ đầy đủ |
| `description` | str | Dùng để trích tiện ích |
| `posted_at` | str | Ngày đăng |
| `deposit_raw` | str | Nếu có |
| `electricity_raw` | str | Giá điện, nếu có |
| `water_raw` | str | Giá nước, nếu có |
| `crawled_at` | str | Thời điểm cào |

### 4.4 Khung scraper tham khảo

```python
# scraper/crawl_detail.py  (khung tối thiểu – cần chỉnh selector theo HTML thực tế)
import time, random, pathlib, requests

HEADERS = {"User-Agent": "Mozilla/5.0 (research project; contact: you@example.com)"}
RAW_DIR = pathlib.Path("data/raw"); RAW_DIR.mkdir(parents=True, exist_ok=True)

def fetch(url: str, retries: int = 3) -> str | None:
    for i in range(retries):
        r = requests.get(url, headers=HEADERS, timeout=20)
        if r.status_code == 200:
            return r.text
        if r.status_code in (403, 429):
            time.sleep(30 * (i + 1))      # lùi lại khi bị chặn
        else:
            time.sleep(2 ** i)
    return None

def crawl(urls: list[str]):
    for url in urls:
        sid = url.rstrip("/").split("-")[-1].replace(".html", "")
        out = RAW_DIR / f"{sid}.html"
        if out.exists():                   # checkpoint
            continue
        html = fetch(url)
        if html:
            out.write_text(html, encoding="utf-8")
        time.sleep(random.uniform(1, 3))
```

> Nếu trang render bằng JavaScript và `requests` không lấy được nội dung, chuyển sang `playwright`.

---

## 5. Giai đoạn 2 – Làm sạch & chuẩn hóa

### 5.1 Parse các trường số

```python
import re

def parse_price(s: str) -> int | None:
    """'2,5 triệu/tháng' -> 2_500_000 ; '800 nghìn' -> 800_000 ; '3.200.000đ' -> 3_200_000"""
    if not s: return None
    t = s.lower().replace(",", ".")
    m = re.search(r"(\d+(?:\.\d+)?)\s*(triệu|tr|nghìn|k|ngàn)?", t)
    if not m: return None
    val, unit = float(m.group(1)), m.group(2)
    if unit in ("triệu", "tr"):        return int(val * 1_000_000)
    if unit in ("nghìn", "k", "ngàn"): return int(val * 1_000)
    # số đầy đủ như 3.200.000
    digits = re.sub(r"[^\d]", "", s)
    return int(digits) if digits else None

def parse_area(s: str) -> float | None:
    if not s: return None
    m = re.search(r"(\d+(?:[.,]\d+)?)", s)
    return float(m.group(1).replace(",", ".")) if m else None
```

> Viết **unit test** cho hai hàm trên với ít nhất 20 chuỗi thật lấy từ dữ liệu. Lỗi parse giá là nguồn nhiễu lớn nhất.

### 5.2 Quy tắc lọc

| Bước | Điều kiện loại bỏ |
|---|---|
| Thiếu bắt buộc | Thiếu giá, diện tích hoặc địa chỉ |
| Miền hợp lý | `price` ngoài [500.000 ; 50.000.000], `area` ngoài [5 ; 200] m² (chỉnh theo loại) |
| Giá/m² bất thường | Ngoài phân vị 1%–99% **trong từng quận × loại phòng** |
| Tin trùng | Trùng `(address_norm, area, price)` hoặc mô tả giống > 90% |
| Tin hết hạn / quá cũ | Quá 12 tháng (nếu có ngày đăng) |

```python
def drop_outliers(df):
    df["ppm2"] = df["price"] / df["area_sqm"]
    g = df.groupby(["district", "room_type"])["ppm2"]
    lo, hi = g.transform(lambda s: s.quantile(0.01)), g.transform(lambda s: s.quantile(0.99))
    return df[(df.ppm2 >= lo) & (df.ppm2 <= hi)].drop(columns="ppm2")
```

### 5.3 Ánh xạ về schema HomeMatch

**`room_type`** (khớp `rooms.room_type`): `STUDIO`, `1B1B`, `2B1B`, `DORMITORY`, `ROOM`

| Từ khóa / danh mục nguồn | `room_type` |
|---|---|
| "phòng trọ", "phòng cho thuê" | `ROOM` |
| "studio", "căn hộ mini", "chung cư mini" | `STUDIO` |
| "1 phòng ngủ", "1PN" | `1B1B` |
| "2 phòng ngủ", "2PN" | `2B1B` |
| "ký túc xá", "KTX", "sleepbox" | `DORMITORY` |

**`property_type`** (khớp `properties.property_type`): `APARTMENT`, `BOARDING_HOUSE`, `SERVICED_APARTMENT`, `HOMESTAY`.

### 5.4 Trích tiện ích từ mô tả

Mỗi tiện ích → 1 cột 0/1. Dùng danh sách từ khóa (không dấu + có dấu), chuẩn hóa chữ thường trước khi khớp.

| Mã tiện ích (`amenities.code`) | Từ khóa gợi ý |
|---|---|
| `AIR_CONDITIONER` | điều hòa, máy lạnh, điều hoà |
| `WATER_HEATER` | nóng lạnh, bình nước nóng |
| `WASHING_MACHINE` | máy giặt |
| `SMART_LOCK` | khóa vân tay, khóa thông minh |
| `PRIVATE_WC` | wc riêng, vệ sinh khép kín, toilet riêng |
| `BED` | giường |
| `WARDROBE` | tủ quần áo, tủ đồ |
| `KITCHEN` | bếp, khu nấu ăn |
| `BALCONY` | ban công |
| `ELEVATOR` | thang máy |
| `PARKING` | chỗ để xe, gửi xe, hầm xe |
| `LOFT` | gác lửng, gác xép |
| `WINDOW` | cửa sổ, thoáng |
| `WIFI` | wifi, internet |
| `FRIDGE` | tủ lạnh |
| `FURNISHED_FULL` | full nội thất, đầy đủ nội thất |

```python
import unicodedata, re
def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn").replace("đ", "d")

AMENITY_KW = {
    "AIR_CONDITIONER": ["dieu hoa", "may lanh"],
    "WATER_HEATER":    ["nong lanh", "binh nuoc nong"],
    "WASHING_MACHINE": ["may giat"],
    "PRIVATE_WC":      ["wc rieng", "khep kin", "toilet rieng"],
    # ... bổ sung các mã còn lại
}
def extract_amenities(text: str) -> dict:
    t = norm(text)
    return {f"am_{k}": int(any(w in t for w in kws)) for k, kws in AMENITY_KW.items()}
```

> **Cảnh báo phủ định:** "không có điều hòa" sẽ bị khớp nhầm. Xử lý bằng cách bỏ qua khi từ khóa đứng sau "không", "chưa", "ko" trong 3 từ.

### 5.5 Chuẩn hóa địa chỉ

1. Tách `province`, `district`, `ward`, `street` từ `address_raw`.
2. Đối chiếu tên với `properties.administrative_wards` (`district_name`, `name`) để có `ward_code`.
3. Chuẩn hóa viết tắt: "Q.1", "Q1" → "Quận 1"; "P." → "Phường"; "TP.HCM" → "Hồ Chí Minh".
4. Lưu `address_norm` để dedupe và geocode.

> Lưu ý: DB seed hiện chỉ có 2 phường mẫu. Cần nạp đầy đủ danh mục phường/xã Hà Nội và TP.HCM trước khi map `ward_code`; giai đoạn huấn luyện có thể dùng `district` + `ward_name` dạng chuỗi.

---

## 6. Giai đoạn 3 – Geocoding

- Dùng Nominatim (OpenStreetMap) hoặc dịch vụ tương đương. Nominatim giới hạn ~1 request/giây, nên cache kết quả.
- Nếu địa chỉ chi tiết không geocode được, **lùi về tọa độ trung tâm phường/quận** và đánh dấu `geo_precision` = `ward` / `district`.
- Kiểm tra tọa độ nằm trong hộp bao của tỉnh; ngoài hộp → coi là lỗi, đặt thiếu.

| Cột | Ý nghĩa |
|---|---|
| `lat`, `lng` | Tọa độ |
| `geo_precision` | `street` / `ward` / `district` |

---

## 7. Giai đoạn 4 – Feature engineering

### 7.1 Nhóm đặc trưng

| Nhóm | Đặc trưng | Có sẵn trong form HomeMatch? |
|---|---|---|
| Vị trí | `province`, `district`, `ward`, `lat`, `lng` | Có (chọn khu vực / ghim bản đồ) |
| Không gian dẫn xuất | `dist_center_km`, `dist_nearest_uni_km`, `dist_nearest_metro_km`, `knn_median_ppm2` | Tính phía server |
| Phòng | `area_sqm`, `log_area`, `room_type`, `property_type`, `floor`, `max_occupants` | Có |
| Tiện ích | `am_*` (0/1), `n_amenities` | Có |
| Chính sách (tùy chọn) | `allow_pets`, `deposit_months`, `min_lease_months` | Có (`listings`) |

### 7.2 Quy tắc chống rò rỉ dữ liệu (leakage)

- **Không dùng** tiêu đề, mô tả thô, `view_count`, `is_featured`, giá điện/nước từ tin (chúng không có hoặc phản ánh giá).
- Mọi thống kê dựa trên giá (như `knn_median_ppm2`, target encoding) **chỉ tính từ tập train**, và với dòng train phải **loại chính nó và các phòng cùng tòa nhà** (xem file 02).
- Điểm cần tự hỏi cho mỗi đặc trưng: *"Khi người dùng nhập form, mình có giá trị này không?"* Nếu không → bỏ.

### 7.3 Đặc trưng địa điểm tham chiếu

Chuẩn bị bảng nhỏ `reference_points.csv` (tên, loại, lat, lng): trung tâm (Hồ Gươm, Bến Thành), trường đại học lớn, ga metro/BRT. Khoảng cách tính bằng công thức haversine.

---

## 8. Giai đoạn 5 – Chia tập dữ liệu

| Tập | Tỉ lệ | Mục đích |
|---|---|---|
| Train | 70% | Huấn luyện |
| Validation | 15% | Chọn siêu tham số, early stopping |
| Test | 15% | Đánh giá cuối, **chỉ chạy một lần** |

- Dùng **GroupShuffleSplit/GroupKFold** theo `building_key` (hash của địa chỉ chuẩn hóa). Nếu chia ngẫu nhiên, các phòng cùng tòa nhà nằm cả hai phía sẽ làm điểm số cao giả tạo.
- Nếu có `posted_at`: bổ sung một đánh giá phụ "train trên tin cũ, test trên tin mới nhất".
- Phân tầng theo `district` để mỗi tập đều đủ mẫu từng khu vực.

---

## 9. Giai đoạn 6 – Huấn luyện & đánh giá

Chi tiết xem **`02_KIEN_TRUC_MO_HINH.md`** và **`03_HUAN_LUYEN_KAGGLE_VA_TICH_HOP.md`**. Tóm tắt:

1. Baseline: trung vị theo `district × room_type`, Ridge, Random Forest.
2. Mô hình chính: LightGBM / CatBoost trên `log1p(price)`.
3. Quantile P10/P50/P90 để trả khoảng giá.
4. SHAP để giải thích.
5. Phân tích lỗi theo quận, loại phòng, khoảng giá.

**Tiêu chí chấp nhận (gợi ý, điều chỉnh sau khi có baseline):**

| Chỉ số | Mục tiêu |
|---|---|
| MdAPE (test) | ≤ 15% |
| Tỷ lệ sai lệch ≤ 20% | ≥ 70% |
| Độ phủ khoảng P10–P90 | 75% – 85% (danh nghĩa 80%) |
| Hơn baseline trung vị quận | Giảm MAE ≥ 15% |

---

## 10. Giai đoạn 7 – Đóng gói & triển khai

- Artifact: `model_p10.joblib`, `model_p50.joblib`, `model_p90.joblib`, `feature_schema.json`, `reference_points.csv`, `knn_index.joblib`, `metrics.json`.
- Phục vụ qua FastAPI (file 03).
- Phiên bản hóa: `model_version = "YYYYMMDD-vN"`, trả về trong mọi phản hồi.
- Hiệu năng: suy luận < 200 ms/yêu cầu, phù hợp yêu cầu phi chức năng ≤ 3 giây của HomeMatch.

---

## 11. Giai đoạn 8 – Giám sát & huấn luyện lại

| Hạng mục | Cách làm |
|---|---|
| Log yêu cầu | Lưu đầu vào, khoảng dự đoán, `model_version` |
| So sánh với thực tế | Khi chủ nhà đăng giá, so `listings.price` với khoảng dự đoán đã trả |
| Lệch dữ liệu | Theo dõi phân phối `area`, `district`, tỉ lệ giá nằm ngoài [P10, P90] |
| Huấn luyện lại | Mỗi 3 tháng hoặc khi độ phủ khoảng lệch quá 10 điểm % |
| Dữ liệu mới | Khi HomeMatch có đủ tin đăng thật, trộn với dữ liệu cào |

---

## 12. Checklist tổng

- [ ] Đã đọc robots.txt / điều khoản, không thu thập dữ liệu cá nhân
- [ ] Unit test cho `parse_price`, `parse_area`
- [ ] Không còn tin trùng; ngoại lệ đã xử lý theo nhóm
- [ ] `room_type`, `property_type` đúng giá trị CHECK của DB
- [ ] Tọa độ nằm trong biên tỉnh; có `geo_precision`
- [ ] Tách tập theo nhóm tòa nhà
- [ ] Không có đặc trưng rò rỉ (hỏi: "form có giá trị này không?")
- [ ] Có baseline và so sánh định lượng
- [ ] Có đánh giá theo quận / loại phòng
- [ ] Artifact có phiên bản và `feature_schema.json`

---

## 13. Rủi ro & cách giảm thiểu

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Bị chặn khi cào / thay đổi HTML | Cao | Lưu HTML thô, cào chậm, có nguồn dự phòng |
| Giá ảo / tin câu khách | Trung bình | Lọc ngoại lệ theo nhóm, dùng trung vị |
| Lệch dữ liệu về vài quận | Trung bình | Phân tầng, báo cáo lỗi theo quận, cảnh báo khi ngoài phạm vi |
| Rò rỉ dữ liệu làm điểm ảo | Cao | Chia theo nhóm, kiểm tra đặc trưng |
| Giá chào ≠ giá chốt | Thấp (đúng mục tiêu) | Nêu rõ trong giao diện và báo cáo |
