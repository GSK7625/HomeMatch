# HUẤN LUYỆN TRÊN KAGGLE & TÍCH HỢP VÀO HOMEMATCH

Tài liệu gồm hai phần:
- **Phần A:** Quy trình huấn luyện trên Kaggle (từ upload dữ liệu đến tải artifact).
- **Phần B:** Cách tích hợp mô hình vào dự án HomeMatch (service, API, DB, giao diện).

---

# PHẦN A – HUẤN LUYỆN TRÊN KAGGLE

## A1. Chuẩn bị dữ liệu để upload

1. Hoàn tất làm sạch và geocoding ở máy local → `data/processed/clean_listings.csv`.
2. Các cột bắt buộc:

| Cột | Mô tả |
|---|---|
| `source_id` | ID tin gốc (để dedupe) |
| `building_key` | Hash địa chỉ chuẩn hóa (để chia nhóm) |
| `price` | Nhãn, VND/tháng |
| `area_sqm`, `floor`, `max_occupants` | Số |
| `province`, `district`, `ward` | Chuỗi |
| `lat`, `lng`, `geo_precision` | Tọa độ |
| `room_type`, `property_type` | Theo giá trị CHECK của DB |
| `am_*` | Các cột tiện ích 0/1 |
| `allow_pets`, `deposit_months`, `min_lease_months` | Tùy chọn |
| `posted_at` | Nếu có, để chia theo thời gian |

3. **Loại bỏ** mọi cột nhạy cảm (SĐT, tên, ảnh) trước khi upload.
4. Tạo thêm `reference_points.csv` (trung tâm, trường, metro).

## A2. Tạo Dataset trên Kaggle

1. Đăng nhập Kaggle → **Datasets → New Dataset**.
2. Kéo thả `clean_listings.csv` và `reference_points.csv`.
3. Đặt tên: `homematch-rental-price`, **Visibility: Private**.
4. Bấm **Create**.

## A3. Tạo Notebook

1. **Code → New Notebook**.
2. **Add Input** → chọn dataset vừa tạo (đường dẫn: `/kaggle/input/homematch-rental-price/`).
3. **Accelerator: None** (CPU là đủ).
4. Settings → **Internet: On** nếu cần `pip install` (optuna, shap). Tắt lại khi đã cài xong nếu không cần.
5. Bật **Persistence → Files only** để giữ artifact giữa các phiên (tùy chọn).

## A4. Cấu trúc notebook (mỗi mục = một cell/nhóm cell)

| # | Mục | Nội dung |
|---|---|---|
| 0 | Cài đặt & seed | `pip install`, cố định seed |
| 1 | Nạp dữ liệu | Đọc CSV, kiểm tra kiểu và thiếu |
| 2 | EDA | Phân phối giá, giá/m² theo quận, tương quan, bản đồ điểm |
| 3 | Feature builder | Hàm dựng đặc trưng dùng chung train/serve |
| 4 | Chia tập | GroupShuffleSplit theo `building_key` |
| 5 | Baseline | Trung vị quận, Ridge, Random Forest |
| 6 | LightGBM/CatBoost | Huấn luyện, early stopping |
| 7 | Optuna | Tinh chỉnh siêu tham số (GroupKFold) |
| 8 | Quantile | P10/P50/P90 + hiệu chỉnh độ phủ |
| 9 | Đánh giá | Bảng chỉ số, lỗi theo quận/loại phòng |
| 10 | SHAP | Biểu đồ toàn cục, ví dụ cục bộ |
| 11 | Xuất artifact | Lưu model + schema + metrics |

### Cell 0 – Cài đặt

```python
!pip install -q optuna shap catboost
import os, json, random, joblib
import numpy as np, pandas as pd

SEED = 42
random.seed(SEED); np.random.seed(SEED)
DATA = "/kaggle/input/homematch-rental-price/"
OUT  = "/kaggle/working/"
```

### Cell 1 – Nạp dữ liệu

```python
df = pd.read_csv(DATA + "clean_listings.csv")
print(df.shape)
print(df.isna().mean().sort_values(ascending=False).head(15))
df["ppm2"] = df.price / df.area_sqm
df.describe()
```

### Cell 4 – Chia tập theo nhóm

```python
from sklearn.model_selection import GroupShuffleSplit

gss1 = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=SEED)
trainval_idx, test_idx = next(gss1.split(df, groups=df.building_key))
trainval, test = df.iloc[trainval_idx], df.iloc[test_idx]

gss2 = GroupShuffleSplit(n_splits=1, test_size=0.1765, random_state=SEED)  # ≈15% tổng
tr_idx, va_idx = next(gss2.split(trainval, groups=trainval.building_key))
train, val = trainval.iloc[tr_idx], trainval.iloc[va_idx]
print(len(train), len(val), len(test))
```

### Cell 5 – Baseline trung vị quận

```python
med = (train.assign(ppm2=train.price/train.area_sqm)
       .groupby(["district","room_type"]).ppm2.median())
def baseline_pred(d):
    key = list(zip(d.district, d.room_type))
    return np.array([med.get(k, np.nan) for k in key]) * d.area_sqm.values

b = baseline_pred(val)
mask = ~np.isnan(b)
print("MdAPE baseline:", np.median(np.abs(b[mask]-val.price.values[mask]) / val.price.values[mask]))
```

### Cell 6 – LightGBM

```python
import lightgbm as lgb

CAT = ["province","district","ward","room_type","property_type","geo_precision"]
NUM_DROP = ["price","ppm2","source_id","building_key","posted_at"]
FEATS = [c for c in train.columns if c not in NUM_DROP]

def prep(d):
    X = d[FEATS].copy()
    for c in CAT:
        if c in X: X[c] = X[c].astype("category")
    return X

# Đồng bộ danh mục giữa các tập
for c in CAT:
    cats = pd.api.types.union_categoricals([train[c].astype("category")]).categories
    for d in (train, val, test):
        d[c] = pd.Categorical(d[c], categories=cats)

X_tr, X_va, X_te = prep(train), prep(val), prep(test)
y_tr, y_va, y_te = np.log1p(train.price), np.log1p(val.price), np.log1p(test.price)

m = lgb.LGBMRegressor(objective="regression_l1", n_estimators=3000, learning_rate=0.03,
                      num_leaves=31, subsample=0.8, subsample_freq=1,
                      colsample_bytree=0.8, random_state=SEED, verbose=-1)
m.fit(X_tr, y_tr, eval_set=[(X_va, y_va)],
      callbacks=[lgb.early_stopping(100), lgb.log_evaluation(0)])
pred = np.expm1(m.predict(X_va))
print("MdAPE LGBM:", np.median(np.abs(pred - val.price) / val.price))
```

### Cell 7 – Optuna (rút gọn)

```python
import optuna
from sklearn.model_selection import GroupKFold

def objective(trial):
    p = dict(
        objective="regression_l1", n_estimators=2000, random_state=SEED, verbose=-1,
        learning_rate=trial.suggest_float("lr", 0.01, 0.1, log=True),
        num_leaves=trial.suggest_int("leaves", 15, 127),
        min_child_samples=trial.suggest_int("mcs", 5, 60),
        subsample=trial.suggest_float("ss", 0.6, 1.0), subsample_freq=1,
        colsample_bytree=trial.suggest_float("cs", 0.5, 1.0),
        reg_lambda=trial.suggest_float("l2", 1e-3, 10, log=True),
    )
    scores = []
    gkf = GroupKFold(n_splits=5)
    for a, b in gkf.split(X_tr, y_tr, groups=train.building_key):
        mm = lgb.LGBMRegressor(**p)
        mm.fit(X_tr.iloc[a], y_tr.iloc[a], eval_set=[(X_tr.iloc[b], y_tr.iloc[b])],
               callbacks=[lgb.early_stopping(50), lgb.log_evaluation(0)])
        pr = np.expm1(mm.predict(X_tr.iloc[b]))
        scores.append(np.median(np.abs(pr - train.price.iloc[b]) / train.price.iloc[b]))
    return float(np.mean(scores))

study = optuna.create_study(direction="minimize", sampler=optuna.samplers.TPESampler(seed=SEED))
study.optimize(objective, n_trials=40)
best = study.best_params
```

### Cell 8 – Quantile + hiệu chỉnh

```python
best_p = dict(n_estimators=3000, random_state=SEED, verbose=-1, subsample_freq=1,
              learning_rate=best["lr"], num_leaves=best["leaves"],
              min_child_samples=best["mcs"], subsample=best["ss"],
              colsample_bytree=best["cs"], reg_lambda=best["l2"])

qmodels = {}
for a in (0.1, 0.5, 0.9):
    qm = lgb.LGBMRegressor(objective="quantile", alpha=a, **best_p)
    qm.fit(X_tr, y_tr, eval_set=[(X_va, y_va)],
           callbacks=[lgb.early_stopping(100), lgb.log_evaluation(0)])
    qmodels[a] = qm

lo_va, hi_va = qmodels[0.1].predict(X_va), qmodels[0.9].predict(X_va)
s = np.maximum(lo_va - y_va.values, y_va.values - hi_va)
n = len(s); q_off = float(np.quantile(s, min(1.0, (n + 1) * 0.8 / n)))
```

### Cell 9 – Đánh giá trên test (chạy một lần)

```python
lo = np.expm1(qmodels[0.1].predict(X_te) - q_off)
md = np.expm1(qmodels[0.5].predict(X_te))
hi = np.expm1(qmodels[0.9].predict(X_te) + q_off)
yt = test.price.values
ape = np.abs(md - yt) / yt
metrics = {
    "n_train": len(train), "n_val": len(val), "n_test": len(test),
    "MAE": float(np.mean(np.abs(md - yt))),
    "MdAPE": float(np.median(ape)), "MAPE": float(np.mean(ape)),
    "within10": float((ape <= .10).mean()), "within20": float((ape <= .20).mean()),
    "coverage": float(((yt >= lo) & (yt <= hi)).mean()),
    "conformal_offset": q_off,
}
print(json.dumps(metrics, indent=2, ensure_ascii=False))

# Lỗi theo quận
(test.assign(ape=ape).groupby("district").ape.agg(["count","median"])
     .sort_values("median", ascending=False).head(15))
```

### Cell 10 – SHAP

```python
import shap
expl = shap.TreeExplainer(qmodels[0.5])
sv = expl.shap_values(X_va.sample(min(500, len(X_va)), random_state=SEED))
shap.summary_plot(sv, X_va.sample(min(500, len(X_va)), random_state=SEED))
```

### Cell 11 – Xuất artifact

```python
VERSION = "20261101-v1"      # đổi theo ngày huấn luyện
art = {
    "model_version": VERSION,
    "target": "log1p(price)",
    "features": FEATS,
    "categories": {c: list(train[c].cat.categories) for c in CAT},
    "area_range": [float(train.area_sqm.quantile(.01)), float(train.area_sqm.quantile(.99))],
    "district_counts": train.district.value_counts().to_dict(),
    "conformal_offset": q_off,
    "metrics": metrics,
}
for a, mdl in qmodels.items():
    joblib.dump(mdl, OUT + f"model_p{int(a*100)}.joblib")
json.dump(art, open(OUT + "feature_schema.json", "w"), ensure_ascii=False, indent=2)
json.dump(metrics, open(OUT + "metrics.json", "w"), ensure_ascii=False, indent=2)
# nếu dùng KNN: joblib.dump(knn, OUT + "knn_index.joblib")
```

## A5. Tải artifact về

1. Bấm **Save Version → Save & Run All (Commit)**.
2. Mở tab **Output** của notebook → tải `model_p10.joblib`, `model_p50.joblib`, `model_p90.joblib`, `feature_schema.json`, `metrics.json` (và `knn_index.joblib`, `reference_points.csv` nếu dùng).
3. Đặt vào `homematch-price-model/models/<model_version>/`.

## A6. Mẹo và lỗi thường gặp trên Kaggle

| Vấn đề | Cách xử lý |
|---|---|
| Phiên hết hạn / mất file | Dùng **Save & Run All** để lưu output; không dựa vào phiên tương tác |
| `joblib` không nạp được ở máy khác | Ghi lại phiên bản `lightgbm`, `scikit-learn`, `pandas` vào `requirements.txt` và dùng đúng phiên bản |
| Danh mục phân loại lệch giữa train và serve | Dùng `categories` trong `feature_schema.json` để ép kiểu `Categorical` |
| Kết quả không tái lập | Cố định seed, ghi phiên bản thư viện |
| Điểm quá đẹp (MdAPE < 5%) | Nghi rò rỉ: kiểm tra chia nhóm, đặc trưng KNN, cột lọt vào `FEATS` |
| `AttributeError: ... module 'cupy' has no attribute '_util'` (Kaggle Python 3.13) | Tắt `cupy` ở đầu Cell 0 (`sys.modules["cupy"] = None`) và không nâng cấp đè `scikit-learn`/`numpy` cài sẵn trên Kaggle |
| `TypeError: unsupported operand type(s) for +: 'Categorical' and 'str'` ở Cell 3 | Ép `df["district"]`, `df["ward"]` về `object`/`str` trước khi chuẩn hóa và ghép chuỗi để Cell 3 có thể chạy lại nhiều lần (idempotent) |

---

# PHẦN B – TÍCH HỢP VÀO HOMEMATCH

## B1. Kiến trúc triển khai

HomeMatch là Modular Monolith với PostgreSQL (nhiều schema). Mô hình chạy ở **service riêng** để tách phụ thuộc Python khỏi backend chính.

```
┌─────────────┐   HTTPS    ┌──────────────────┐   HTTP nội bộ   ┌────────────────────┐
│  Web (React │ ─────────▶ │ Backend HomeMatch│ ──────────────▶ │ Price Service      │
│  /Vue…)     │ ◀───────── │ (xác thực, quyền)│ ◀────────────── │ FastAPI + model    │
└─────────────┘            └────────┬─────────┘                 └────────────────────┘
                                    │
                              PostgreSQL (log ước lượng)
```

- Trình duyệt **không** gọi trực tiếp Price Service; luôn đi qua backend để kiểm tra đăng nhập và phân quyền (đúng yêu cầu bảo mật của đặc tả).
- Backend gọi service qua mạng nội bộ, kèm timeout ngắn (≈ 3 giây) và hiển thị thông báo + cho thử lại khi lỗi.

## B2. Cấu trúc service

```
service/
├── app/
│   ├── main.py
│   ├── schemas.py
│   ├── predictor.py
│   └── features.py        # dùng cùng logic với notebook
├── models/20261101-v1/    # artifact từ Kaggle
├── requirements.txt
└── Dockerfile
```

### `schemas.py`

```python
from pydantic import BaseModel, Field
from typing import Optional, List

class EstimateRequest(BaseModel):
    province: str
    district: str
    ward: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    area_sqm: float = Field(gt=0, le=500)
    room_type: str                       # STUDIO | 1B1B | 2B1B | DORMITORY | ROOM
    property_type: str = "BOARDING_HOUSE"
    floor: Optional[int] = None
    max_occupants: Optional[int] = None
    amenity_codes: List[str] = []        # ví dụ ["AIR_CONDITIONER","WATER_HEATER"]
    allow_pets: Optional[bool] = None
    explain: bool = True

class Factor(BaseModel):
    label: str
    impact_vnd: int                      # dương = tăng giá, âm = giảm giá

class EstimateResponse(BaseModel):
    p10: int
    p50: int
    p90: int
    currency: str = "VND"
    unit: str = "per_month"
    factors: List[Factor] = []
    warnings: List[str] = []
    model_version: str
```

### `predictor.py`

```python
import json, joblib, numpy as np, pandas as pd
from pathlib import Path

class Predictor:
    def __init__(self, model_dir: str):
        d = Path(model_dir)
        self.schema = json.loads((d / "feature_schema.json").read_text(encoding="utf-8"))
        self.m10 = joblib.load(d / "model_p10.joblib")
        self.m50 = joblib.load(d / "model_p50.joblib")
        self.m90 = joblib.load(d / "model_p90.joblib")
        self.off = self.schema["conformal_offset"]
        self.version = self.schema["model_version"]
        self.feats = self.schema["features"]
        self.cats = self.schema["categories"]

    def build_row(self, req) -> pd.DataFrame:
        row = {f: np.nan for f in self.feats}
        row.update(dict(province=req.province, district=req.district, ward=req.ward or "UNKNOWN",
                        room_type=req.room_type, property_type=req.property_type,
                        area_sqm=req.area_sqm, floor=req.floor, max_occupants=req.max_occupants,
                        lat=req.lat, lng=req.lng))
        for f in self.feats:
            if f.startswith("am_"):
                row[f] = int(f[3:] in req.amenity_codes)
        if "log_area" in row: row["log_area"] = float(np.log(req.area_sqm))
        # TODO: thêm n_amenities, khoảng cách tới điểm tham chiếu, KNN (dùng chung module features.py)
        X = pd.DataFrame([row])[self.feats]
        for c, cats in self.cats.items():
            if c in X: X[c] = pd.Categorical(X[c], categories=cats)
        return X

    def warnings(self, req) -> list[str]:
        w, (lo, hi) = [], self.schema["area_range"]
        if not (lo <= req.area_sqm <= hi):
            w.append("Diện tích nằm ngoài phạm vi dữ liệu huấn luyện.")
        if self.schema["district_counts"].get(req.district, 0) < 30:
            w.append("Dữ liệu khu vực này còn ít, khoảng giá kém chắc chắn.")
        if req.lat is None or req.lng is None:
            w.append("Chưa có vị trí chính xác, ước lượng theo khu vực.")
        return w

    def predict(self, req):
        X = self.build_row(req)
        lo = float(np.expm1(self.m10.predict(X)[0] - self.off))
        md = float(np.expm1(self.m50.predict(X)[0]))
        hi = float(np.expm1(self.m90.predict(X)[0] + self.off))
        lo, md, hi = np.sort([lo, md, hi])
        r = lambda v: int(round(v / 50_000) * 50_000)
        w = self.warnings(req)
        if (hi - lo) / max(md, 1) > 0.8:
            w.append("Mức độ không chắc chắn cao.")
        return r(lo), r(md), r(hi), w
```

### `main.py`

```python
import os
from fastapi import FastAPI, HTTPException, Header
from .schemas import EstimateRequest, EstimateResponse
from .predictor import Predictor

app = FastAPI(title="HomeMatch Price Service")
predictor = Predictor(os.getenv("MODEL_DIR", "models/20261101-v1"))
INTERNAL_KEY = os.getenv("INTERNAL_API_KEY", "")

@app.get("/health")
def health():
    return {"status": "ok", "model_version": predictor.version}

@app.post("/v1/price-estimate", response_model=EstimateResponse)
def estimate(req: EstimateRequest, x_internal_key: str = Header(default="")):
    if INTERNAL_KEY and x_internal_key != INTERNAL_KEY:
        raise HTTPException(status_code=401, detail="unauthorized")
    if req.province not in predictor.cats.get("province", []):
        raise HTTPException(status_code=422, detail="Khu vực chưa được hỗ trợ")
    p10, p50, p90, warns = predictor.predict(req)
    return EstimateResponse(p10=p10, p50=p50, p90=p90, warnings=warns,
                            model_version=predictor.version)
```

### `requirements.txt` (ghim đúng phiên bản dùng trên Kaggle)

```
fastapi
uvicorn[standard]
pydantic>=2
pandas
numpy
scikit-learn
lightgbm
joblib
# shap   (chỉ thêm nếu bật giải thích)
```

### `Dockerfile`

```dockerfile
FROM python:3.11-slim
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY models ./models
ENV MODEL_DIR=models/20261101-v1
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
```

## B3. Hợp đồng API (backend HomeMatch ↔ Price Service)

**Backend HomeMatch cung cấp cho frontend**

```
POST /api/price-estimate        (cần đăng nhập; vai trò LANDLORD hoặc TENANT)
```

Body ví dụ:

```json
{
  "province": "Hà Nội",
  "district": "Cầu Giấy",
  "ward": "Dịch Vọng Hậu",
  "lat": 21.0371,
  "lng": 105.7826,
  "area_sqm": 25,
  "room_type": "STUDIO",
  "property_type": "BOARDING_HOUSE",
  "floor": 3,
  "amenity_codes": ["AIR_CONDITIONER", "WATER_HEATER", "BED"]
}
```

Phản hồi ví dụ (định dạng minh họa, số liệu không phải kết quả thật):

```json
{
  "p10": 3800000,
  "p50": 4500000,
  "p90": 5400000,
  "currency": "VND",
  "unit": "per_month",
  "warnings": [],
  "model_version": "20261101-v1"
}
```

**Mã lỗi**

| Mã | Ý nghĩa | Hiển thị cho người dùng |
|---|---|---|
| 401/403 | Chưa đăng nhập / sai vai trò | Yêu cầu đăng nhập |
| 422 | Dữ liệu không hợp lệ / khu vực chưa hỗ trợ | Thông báo trường lỗi |
| 503/timeout | Price Service không sẵn sàng | "Chưa ước lượng được, vui lòng thử lại" + nút Thử lại |

## B4. Ánh xạ từ DB HomeMatch sang yêu cầu ước lượng

Dùng khi chủ nhà bấm "Gợi ý giá" trên một phòng đã tồn tại:

```sql
SELECT
  pv.name            AS province,
  w.district_name    AS district,
  w.name             AS ward,
  p.latitude  AS lat, p.longitude AS lng,
  r.area_sqm, r.room_type, p.property_type, r.floor, r.max_occupants,
  COALESCE(array_agg(a.code) FILTER (WHERE a.code IS NOT NULL), '{}') AS amenity_codes
FROM properties.rooms r
JOIN properties.properties p            ON p.id = r.property_id
JOIN properties.administrative_wards w  ON w.code = p.ward_code
JOIN properties.administrative_provinces pv ON pv.code = p.province_code
LEFT JOIN properties.room_amenities ra  ON ra.room_id = r.id
LEFT JOIN properties.amenities a        ON a.id = ra.amenity_id
WHERE r.id = :roomId
  AND p.landlord_id = :currentUserId        -- kiểm tra quyền sở hữu
GROUP BY pv.name, w.district_name, w.name, p.latitude, p.longitude,
         r.area_sqm, r.room_type, p.property_type, r.floor, r.max_occupants;
```

> `p.landlord_id = :currentUserId` là bắt buộc: chủ nhà chỉ được lấy dữ liệu phòng của mình.
> Tên tỉnh/quận trong DB phải trùng danh mục (`categories`) trong `feature_schema.json`; nếu không, cần bảng ánh xạ chuẩn hóa tên.

## B5. Bảng log ước lượng (tùy chọn, khuyến nghị)

Tạo schema mới để giữ module hóa, không đụng schema hiện có:

```sql
CREATE SCHEMA IF NOT EXISTS pricing;

CREATE TABLE pricing.price_estimates (
    id             BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES identity.users(id),
    room_id        BIGINT NULL REFERENCES properties.rooms(id),
    listing_id     BIGINT NULL REFERENCES listings.listings(id),
    input_json     JSONB NOT NULL,
    p10            BIGINT NOT NULL CHECK (p10 > 0),
    p50            BIGINT NOT NULL CHECK (p50 > 0),
    p90            BIGINT NOT NULL CHECK (p90 > 0),
    model_version  VARCHAR(50) NOT NULL,
    warnings       JSONB NOT NULL DEFAULT '[]',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_price_est_order CHECK (p10 <= p50 AND p50 <= p90)
);
CREATE INDEX ix_price_est_user ON pricing.price_estimates(user_id, created_at DESC);
```

Dùng bảng này để đo hiệu quả sau triển khai:

```sql
-- Tỷ lệ giá đăng thực tế nằm trong khoảng đã gợi ý
SELECT AVG((l.price BETWEEN e.p10 AND e.p90)::int) AS coverage
FROM pricing.price_estimates e
JOIN listings.listings l ON l.id = e.listing_id;
```

## B6. Tích hợp phía giao diện (Trạng thái thực tế đã triển khai)

### Phân quyền hiển thị
- **Chủ nhà (Landlord) & Quản trị viên (Admin):** Đã gỡ bỏ hoàn toàn khối ước lượng giá khỏi form đăng tin của chủ nhà (`/landlord/listings`) và ẩn khỏi giao diện khi đăng nhập bằng tài khoản `Landlord` hoặc `Admin` trên trang chi tiết phòng.
- **Người thuê (Tenant) & Khách xem phòng:** Tính năng hiển thị trực tiếp trên trang chi tiết bài đăng (`/listings/[id]`) qua endpoint `GET /api/v1/listings/{id}/price-benchmark`.

### Trải nghiệm người dùng – "Định khoảng giá thuê cùng trợ lý HomeMatch"
1. **Ngôn ngữ thân thiện:** Loại bỏ hoàn toàn thuật ngữ kỹ thuật (`P10`, `P50`, `P90`, `LightGBM`) khỏi giao diện người dùng cuối; thay bằng *"Khoảng giá thị trường"*, *"Mức giá phổ biến đề xuất"* và các yếu tố ảnh hưởng dễ hiểu.
2. **Mặc định tắt & Animation phân tích:**
   - Công tắc bật/tắt mặc định ở trạng thái **Đã tắt** (`showPriceAssistant = false`).
   - Khi người dùng bấm bật, giao diện chạy **animation xử lý dữ liệu & phân tích 3 bước** (`1300ms`: thu thập dữ liệu -> đối chiếu khu vực lân cận -> tổng hợp khoảng giá đề xuất).
3. **Nhãn so sánh đồng bộ:** Khi animation kết thúc (`!analyzingPrice`), nhãn đánh giá và bảng khoảng giá xuất hiện đồng thời:

| Vị trí giá đăng | Nhãn hiển thị |
|---|---|
| `< P10` | **Rẻ hơn mặt bằng khu vực** |
| `P10 – P90` | **Hợp lý với thị trường** |
| `> P90` | **Cao hơn mặt bằng khu vực** |

4. **Nút giải thích mô hình `(i)`:** Khi người dùng bấm vào biểu tượng `(i)`, hộp thông tin giải thích mô hình AI của HomeMatch được huấn luyện từ hơn **26.000 tin cho thuê thực tế** tại Hà Nội và TP.HCM.

### Trạng thái giao diện
- Đang tải: animation 3 bước kèm thanh tiến trình (`32%` -> `68%` -> `95%`) và khung skeleton.
- Không có dữ liệu khu vực: hiển thị thông báo trung tính *"Chưa có dữ liệu ước lượng khoảng giá cho khu vực của phòng này."*

## B7. Bảo mật

- Price Service chỉ mở trong mạng nội bộ; thêm header `X-Internal-Key` giữa backend và service.
- Backend kiểm tra phiên đăng nhập và vai trò trước khi gọi.
- Không ghi log dữ liệu cá nhân; `input_json` chỉ gồm đặc trưng phòng.
- Giới hạn tần suất (ví dụ 30 yêu cầu/phút/người dùng) để tránh lạm dụng.
- Model được nạp từ file cục bộ, không tải từ nguồn bên ngoài lúc chạy.

## B8. Kiểm thử

| Loại | Nội dung |
|---|---|
| Unit | `build_row` cho phép thiếu trường tùy chọn; `finalize` luôn có `p10 ≤ p50 ≤ p90` |
| Hợp đồng | Phản hồi đúng schema; quận lạ → cảnh báo; tỉnh lạ → 422 |
| Nhất quán train–serve | Lấy 50 dòng từ tập test, so dự đoán notebook với service: chênh lệch ≈ 0 |
| Tích hợp | Chủ nhà A không lấy được ước lượng theo `roomId` của chủ nhà B |
| Hiệu năng | 95% yêu cầu < 500 ms (đo ở service), tổng < 3 giây |
| Lỗi | Tắt service → UI hiển thị thông báo và nút Thử lại |

Bài kiểm tra **nhất quán train–serve** rất quan trọng: nếu phần dựng đặc trưng ở service khác notebook, kết quả sẽ sai âm thầm.

## B9. Huấn luyện lại bằng dữ liệu HomeMatch

Khi hệ thống có đủ tin đăng thật, xuất dữ liệu theo cùng schema với `clean_listings.csv`:

```sql
SELECT
  l.id AS source_id, p.id::text AS building_key, l.price,
  r.area_sqm, r.floor, r.max_occupants, r.room_type, p.property_type,
  pv.name AS province, w.district_name AS district, w.name AS ward,
  p.latitude AS lat, p.longitude AS lng, l.allow_pets::int,
  l.deposit_months, l.min_lease_months, l.published_at AS posted_at
FROM listings.listings l
JOIN properties.rooms r       ON r.id = l.room_id
JOIN properties.properties p  ON p.id = r.property_id
JOIN properties.administrative_wards w ON w.code = p.ward_code
JOIN properties.administrative_provinces pv ON pv.code = p.province_code
WHERE l.status IN ('PUBLISHED','EXPIRED');
```

- Ghép thêm các cột `am_*` từ `room_amenities`.
- Trộn với dữ liệu cào, thêm cột `source` để theo dõi; có thể gán trọng số cao hơn cho dữ liệu nội bộ.
- Lưu ý: giá trên HomeMatch có thể bị ảnh hưởng bởi chính gợi ý của mô hình (vòng phản hồi). Nên giữ cột `used_suggestion` hoặc so sánh riêng nhóm tin có/không dùng gợi ý để tránh mô hình tự củng cố.

## B10. Danh sách việc cần làm (tích hợp)

- [x] Mở rộng danh mục `properties.amenities` cho khớp mã tiện ích dùng khi huấn luyện
- [x] Nạp đầy đủ phường/xã Hà Nội và TP.HCM vào `administrative_wards`
- [x] Hoàn thiện `features.py` dùng chung train/serve (khoảng cách, KNN)
- [x] Đóng gói Docker (`homematch-price-model`), tích hợp `compose.yaml`
- [x] Endpoint backend (`GET /api/v1/listings/{id}/price-benchmark` và `HttpPriceEstimationService`)
- [x] Giao diện người thuê **"Định khoảng giá thuê cùng trợ lý HomeMatch"** (mặc định tắt, animation 3 bước, nút `(i)` giới thiệu mô hình)
- [x] Ghi `model_version` (`20261101-v1`) và chỉ số Test (`metrics.json`) vào báo cáo ([04_BAO_CAO_KET_QUA_MO_HINH.md](./04_BAO_CAO_KET_QUA_MO_HINH.md))
- [ ] Tạo bảng `pricing.price_estimates` để theo dõi log ước lượng dài hạn (tùy chọn mở rộng)
- [x] Viết unit test (`tests/test_clean.py`, `tests/test_predict.py`, `tests/test_api.py`)
