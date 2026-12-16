# KIẾN TRÚC MÔ HÌNH – ƯỚC LƯỢNG GIÁ CHÀO THUÊ

## 1. Định nghĩa bài toán

- **Loại bài toán:** hồi quy trên dữ liệu bảng (tabular regression), kèm dự đoán khoảng (quantile regression).
- **Biến mục tiêu:** `price` – giá chào thuê (VND/tháng). Huấn luyện trên `y = log1p(price)`.
- **Đầu ra:** `P10`, `P50` (giá phổ biến), `P90` và danh sách yếu tố ảnh hưởng.
- **Lý do không dùng deep learning:** dữ liệu vài nghìn đến vài chục nghìn dòng, đặc trưng dạng bảng; cây tăng cường gradient thường cho kết quả tốt hơn, huấn luyện nhanh, giải thích được và chạy ổn trên CPU.

---

## 2. Kiến trúc tổng quan

```
 Form người dùng / DB HomeMatch
              │
              ▼
 ┌────────────────────────────┐
 │ Validation & chuẩn hóa     │  kiểm miền giá trị, quận hợp lệ, area > 0
 └────────────┬───────────────┘
              ▼
 ┌────────────────────────────┐
 │ Feature builder            │  log_area, n_amenities, khoảng cách tới
 │ (dùng chung train/serve)   │  trung tâm/trường/metro, KNN giá láng giềng
 └────────────┬───────────────┘
              ▼
 ┌────────────────────────────┐
 │ Bộ ba mô hình quantile     │  LightGBM alpha=0.1 / 0.5 / 0.9
 │ (P10, P50, P90)            │
 └────────────┬───────────────┘
              ▼
 ┌────────────────────────────┐
 │ Hậu xử lý                  │  expm1, sắp xếp P10≤P50≤P90, làm tròn
 │                            │  nghìn đồng, cờ "ngoài phạm vi"
 └────────────┬───────────────┘
              ▼
 ┌────────────────────────────┐
 │ Giải thích (SHAP, tùy chọn)│  top yếu tố tăng/giảm giá
 └────────────┬───────────────┘
              ▼
   { p10, p50, p90, factors, model_version, warnings }
```

> **Nguyên tắc:** cùng một `feature builder` được dùng khi huấn luyện và khi phục vụ để tránh lệch (train–serve skew). Đóng gói thành một module Python duy nhất.

---

## 3. Đặc trưng đầu vào

### 3.1 Danh sách

| Nhóm | Đặc trưng | Kiểu | Ghi chú |
|---|---|---|---|
| Vị trí | `province` | category | Hà Nội / TP.HCM |
| | `district` | category | Quận/huyện |
| | `ward` | category | Tùy chọn, có thể thiếu |
| | `lat`, `lng` | float | Từ geocode hoặc ghim bản đồ |
| | `geo_precision` | category | `street`/`ward`/`district` |
| Không gian | `dist_center_km` | float | Haversine tới trung tâm |
| | `dist_uni_km` | float | Tới trường đại học gần nhất |
| | `dist_metro_km` | float | Tới ga metro gần nhất |
| | `knn_median_ppm2` | float | Trung vị giá/m² của k láng giềng (xem §5) |
| | `knn_count_1km` | int | Số tin trong bán kính 1 km (mật độ) |
| Phòng | `area_sqm` | float | |
| | `log_area` | float | `log(area_sqm)` |
| | `room_type` | category | `STUDIO`, `1B1B`, `2B1B`, `DORMITORY`, `ROOM` |
| | `property_type` | category | `APARTMENT`, `BOARDING_HOUSE`, `SERVICED_APARTMENT`, `HOMESTAY` |
| | `floor` | int | |
| | `max_occupants` | int | |
| Tiện ích | `am_*` | 0/1 | Mỗi tiện ích một cột |
| | `n_amenities` | int | Tổng số tiện ích |
| | `furnish_score` | int | Điểm nội thất: giường, tủ, bếp, điều hòa, nóng lạnh… |
| Chính sách | `allow_pets` | 0/1 | Tùy chọn |
| | `deposit_months` | int | Tùy chọn |
| | `min_lease_months` | int | Tùy chọn |

### 3.2 Xử lý giá trị thiếu

- LightGBM và CatBoost xử lý `NaN` trực tiếp → **không điền trung bình** cho đặc trưng số.
- Tiện ích thiếu thông tin = 0.
- `ward` thiếu → `"UNKNOWN"`; `lat/lng` thiếu → để `NaN` và dùng tọa độ trung tâm quận nếu có.

### 3.3 Mã hóa biến phân loại

- **LightGBM:** kiểu `category` của pandas (`categorical_feature`), đặt `cat_smooth` và `min_data_per_group` vừa phải để tránh quá khớp với phường ít mẫu.
- **CatBoost:** truyền `cat_features`, dùng ordered target statistics có sẵn, ít rủi ro rò rỉ hơn.
- Tránh one-hot cho `ward` (hàng trăm giá trị).

---

## 4. Các mô hình trong thí nghiệm

| # | Mô hình | Vai trò |
|---|---|---|
| B0 | Trung vị `district × room_type` (nhân diện tích theo giá/m²) | Baseline cơ sở, mốc tối thiểu phải vượt |
| B1 | Ridge trên `log1p(price)` | Baseline tuyến tính |
| B2 | Random Forest | Baseline phi tuyến |
| M1 | **LightGBM** | Ứng viên chính |
| M2 | **CatBoost** | Ứng viên chính (mạnh với biến phân loại) |
| Q | LightGBM/CatBoost quantile (α = 0.1, 0.5, 0.9) | Mô hình triển khai |
| E | Trung bình M1 + M2 (tùy chọn) | Tăng độ ổn định |

**Quy tắc chọn:** mô hình có MdAPE thấp nhất trên **validation theo nhóm**, chênh lệch nhỏ thì chọn mô hình đơn giản hơn.

---

## 5. Đặc trưng láng giềng không gian (leakage-safe)

Giá của các phòng gần nhau là tín hiệu rất mạnh, nhưng dễ rò rỉ nếu tính sai.

**Quy tắc:**
1. Chỉ dùng tập **train** làm "kho láng giềng".
2. Với dòng train: khi tìm láng giềng, **loại bỏ chính nó và mọi dòng cùng `building_key`**.
3. Với dòng val/test/inference: dùng toàn bộ kho train.

```python
import numpy as np
from sklearn.neighbors import BallTree

EARTH_R = 6371.0

class KnnPriceFeature:
    def __init__(self, k=15):
        self.k = k

    def fit(self, df_train):
        # df_train có: lat, lng, price, area_sqm, building_key
        self.df = df_train.reset_index(drop=True)
        self.ppm2 = (self.df.price / self.df.area_sqm).values
        self.bkey = self.df.building_key.values
        coords = np.radians(self.df[["lat", "lng"]].values)
        self.tree = BallTree(coords, metric="haversine")
        return self

    def transform(self, df, exclude_same_building=False, building_keys=None):
        coords = np.radians(df[["lat", "lng"]].values)
        extra = 30 if exclude_same_building else 0
        dist, idx = self.tree.query(coords, k=self.k + extra)
        out_med, out_cnt = [], []
        for i in range(len(df)):
            cand = idx[i]
            d = dist[i] * EARTH_R
            if exclude_same_building:
                mask = self.bkey[cand] != building_keys[i]
                cand, d = cand[mask], d[mask]
            cand, d = cand[: self.k], d[: self.k]
            out_med.append(np.median(self.ppm2[cand]) if len(cand) else np.nan)
            out_cnt.append(int((d <= 1.0).sum()))
        return np.array(out_med), np.array(out_cnt)
```

> Nếu không đủ thời gian cài đặt, có thể bỏ đặc trưng này và dựa vào `lat/lng` + `district`; mô hình cây vẫn học được cấu trúc không gian thô. Đây là tối ưu hóa, không bắt buộc.

---

## 6. Huấn luyện

### 6.1 Cấu hình LightGBM tham khảo

```python
import lightgbm as lgb

base_params = dict(
    n_estimators=3000,
    learning_rate=0.03,
    num_leaves=31,
    min_child_samples=20,
    subsample=0.8, subsample_freq=1,
    colsample_bytree=0.8,
    reg_lambda=1.0,
    random_state=42,
    verbose=-1,
)

def fit_quantile(alpha, X_tr, y_tr, X_va, y_va):
    m = lgb.LGBMRegressor(objective="quantile", alpha=alpha, **base_params)
    m.fit(X_tr, y_tr, eval_set=[(X_va, y_va)],
          callbacks=[lgb.early_stopping(100), lgb.log_evaluation(0)])
    return m

models = {a: fit_quantile(a, X_tr, y_tr, X_va, y_va) for a in (0.1, 0.5, 0.9)}
```

### 6.2 Không gian tìm siêu tham số (Optuna)

| Tham số | Khoảng |
|---|---|
| `learning_rate` | 0.01 – 0.1 (log) |
| `num_leaves` | 15 – 127 |
| `min_child_samples` | 5 – 60 |
| `subsample` | 0.6 – 1.0 |
| `colsample_bytree` | 0.5 – 1.0 |
| `reg_lambda` | 1e-3 – 10 (log) |

- Tối ưu theo **MAE trên thang log** hoặc MdAPE của mô hình P50, dùng `GroupKFold(5)`.
- Số lần thử: 40 – 80 là đủ.
- Chọn siêu tham số bằng mô hình P50, rồi dùng lại cho P10/P90 (chỉ đổi `alpha`).

### 6.3 Xử lý "quantile crossing"

Ba mô hình độc lập có thể cho `P10 > P50`. Hậu xử lý:

```python
def finalize(p10, p50, p90):
    lo, mid, hi = np.sort([p10, p50, p90])      # ép thứ tự
    round_k = lambda v: int(round(v / 50_000) * 50_000)   # làm tròn 50 nghìn
    return round_k(lo), round_k(mid), round_k(hi)
```

### 6.4 Hiệu chỉnh độ phủ (tùy chọn nâng cao)

Khoảng P10–P90 danh nghĩa phủ 80% nhưng thực tế thường lệch. Dùng **conformalized quantile regression** trên tập validation:

```python
def conformal_offset(y_va, lo_va, hi_va, coverage=0.8):
    # điểm vi phạm: khoảng cách ra ngoài khoảng dự đoán (log-scale)
    s = np.maximum(lo_va - y_va, y_va - hi_va)
    n = len(s)
    q = np.quantile(s, min(1.0, (n + 1) * coverage / n))
    return q          # lo' = lo - q ; hi' = hi + q  (q có thể âm → thu hẹp)
```

Lưu `offset` vào `metrics.json` và áp dụng khi suy luận.

---

## 7. Đánh giá

### 7.1 Chỉ số

| Chỉ số | Công thức / ý nghĩa |
|---|---|
| MAE (VND) | Sai số tuyệt đối trung bình trên thang gốc |
| MdAPE | Trung vị của `|ŷ − y| / y` – ít nhạy ngoại lệ, **chỉ số chính** |
| MAPE | Trung bình của `|ŷ − y| / y` |
| R² (log) | Độ giải thích trên thang log |
| Within-10%, Within-20% | Tỷ lệ dự đoán sai lệch dưới 10% / 20% |
| Coverage (P10–P90) | Tỷ lệ giá thật nằm trong khoảng; kỳ vọng ≈ 80% |
| Interval width | Độ rộng khoảng trung bình (càng hẹp càng hữu ích nếu coverage đạt) |

```python
def regression_report(y_true, y_pred, lo=None, hi=None):
    ape = np.abs(y_pred - y_true) / y_true
    rep = {
        "MAE": float(np.mean(np.abs(y_pred - y_true))),
        "MdAPE": float(np.median(ape)),
        "MAPE": float(np.mean(ape)),
        "within10": float((ape <= 0.10).mean()),
        "within20": float((ape <= 0.20).mean()),
    }
    if lo is not None and hi is not None:
        rep["coverage"] = float(((y_true >= lo) & (y_true <= hi)).mean())
        rep["avg_width_ratio"] = float(np.mean((hi - lo) / y_pred))
    return rep
```

### 7.2 Phân tích lỗi bắt buộc

- MdAPE theo **quận**, theo **loại phòng**, theo **khoảng diện tích** và **khoảng giá**.
- Danh sách 20 dự đoán sai nhất → kiểm tra thủ công (thường do dữ liệu bẩn hoặc tin giá ảo).
- Đồ thị residual theo `area_sqm` để phát hiện sai lệch hệ thống.
- Kiểm tra độ tin cậy của khoảng: coverage theo từng quận (quận ít mẫu thường lệch).

### 7.3 Kiểm tra hợp lý (sanity / monotonic)

Một số bất biến nên kiểm bằng test tự động:
- Tăng diện tích (các yếu tố khác giữ nguyên) → giá dự đoán **không giảm** nhiều.
- Thêm điều hòa/nóng lạnh → giá **không giảm** đáng kể.
- Phòng cùng đặc điểm, gần trung tâm hơn → giá không thấp hơn đáng kể.

Có thể áp `monotone_constraints` trong LightGBM cho `area_sqm`, `n_amenities` nếu muốn ép tính đơn điệu (cân nhắc đánh đổi độ chính xác).

---

## 8. Giải thích dự đoán

- **Toàn cục:** SHAP summary / bar plot cho báo cáo (đặc trưng nào quan trọng nhất).
- **Cục bộ:** với mỗi yêu cầu, lấy top 3 đóng góp dương và top 3 đóng góp âm từ `TreeExplainer` của mô hình P50.

```python
import shap
explainer = shap.TreeExplainer(models[0.5])
sv = explainer.shap_values(X_one)          # thang log
contrib = sorted(zip(X_one.columns, sv[0]), key=lambda t: -abs(t[1]))[:6]
# đổi sang VND xấp xỉ: delta ≈ p50 * (exp(shap) - 1)
```

- Hiển thị cho người dùng bằng ngôn ngữ thường: *"Có điều hòa: +~600k", "Quận Cầu Giấy: +~1,1tr"*. Ghi chú đây là ước lượng xấp xỉ.

---

## 9. Phạm vi hợp lệ & cảnh báo

Mô hình không đáng tin ở ngoài vùng dữ liệu huấn luyện. Service phải trả `warnings` khi:

| Điều kiện | Cảnh báo |
|---|---|
| `area_sqm` ngoài [phân vị 1%, phân vị 99%] của train | "Diện tích ngoài phạm vi dữ liệu" |
| Quận có < 30 mẫu train | "Dữ liệu khu vực này ít, khoảng giá kém chắc chắn" |
| `province` ngoài Hà Nội / TP.HCM | Từ chối, trả lỗi 422 |
| `geo_precision = district` | "Chưa có vị trí chính xác, ước lượng theo quận" |
| Khoảng quá rộng (`(P90−P10)/P50 > 0.8`) | "Mức độ không chắc chắn cao" |

---

## 10. Artifact & hợp đồng đặc trưng

Tệp `feature_schema.json` mô tả đúng thứ tự và kiểu cột mà mô hình chờ đợi:

```json
{
  "model_version": "20261101-v1",
  "target": "log1p(price)",
  "features": [
    {"name": "district", "type": "category", "values": ["Cầu Giấy", "Đống Đa", "Quận 1"]},
    {"name": "area_sqm", "type": "float", "min": 8, "max": 120},
    {"name": "room_type", "type": "category", "values": ["STUDIO","1B1B","2B1B","DORMITORY","ROOM"]},
    {"name": "am_AIR_CONDITIONER", "type": "int", "values": [0,1]}
  ],
  "area_range": [8, 120],
  "district_counts": {"Cầu Giấy": 812, "Quận 1": 640},
  "conformal_offset": 0.04,
  "metrics": {"MdAPE": 0.13, "within20": 0.74, "coverage": 0.81}
}
```

> Các con số trong ví dụ chỉ minh họa định dạng, không phải kết quả thực tế.

---

## 11. Model card (đưa vào báo cáo)

| Mục | Nội dung |
|---|---|
| Phiên bản | `20261101-v1` (LightGBM Quantile Regression + Spatial KNN + Conformal Prediction) |
| Mục đích | Ước lượng khoảng giá chào thuê tham khảo (`[P10, P50, P90]`) |
| Không dùng để | Quyết định tài chính, thay thế thẩm định, xác định "giá đúng" |
| Dữ liệu | **26.041** tin đăng công khai đã làm sạch (`n_train = 18.804`, `n_val = 3.925`, `n_test = 3.312`) từ `phongtro123.com` và `thuephongtro.com` |
| Đặc trưng | **38** đặc trưng (`feature_schema.json`), `area_range = [10.0, 88.0]` m², mục tiêu `log1p(price)` |
| Phạm vi | Hà Nội, TP.HCM; các quận/phường có đủ mẫu |
| Hạn chế | Giá chào ≠ giá chốt; nhiễu giá ảo; lệch theo nguồn; cần huấn luyện lại định kỳ |
| Chỉ số Test | `MAE = 1.474.203 VNĐ`, `MdAPE = 16,60%`, `MAPE = 23,93%`, `Within ±10% = 33,36%`, `Within ±20% = 57,34%`, `Coverage [P10, P90] = 80,43%` (`conformal_offset = 0,0868`) |
| Đạo đức | Không thu thập dữ liệu cá nhân; ghi nguồn |

---

## 12. Phương án mở rộng (sau MVP)

- Thêm đặc trưng văn bản (TF-IDF/embedding của mô tả) cho tình huống chủ nhà nhập mô tả.
- Đặc trưng ảnh (số lượng ảnh, chất lượng) – cần cẩn trọng về quyền riêng tư.
- Học theo thời gian (xu hướng giá theo tháng).
- Huấn luyện lại bằng `listings.price` thực của HomeMatch và trọng số cao hơn cho dữ liệu nội bộ.
