# HomeMatch - Rental Price Estimation Model (Mô hình Ước lượng Khoảng Giá Thuê)

Dự án Machine Learning tích hợp vào nền tảng **HomeMatch** nhằm ước lượng khoảng giá chào thuê phòng (`[P10, P50, P90]`) từ vị trí địa lý (`lat`, `lng`, quận/phường), diện tích, loại phòng, loại hình BĐS và 16 đặc điểm tiện ích tại **Hà Nội** và **TP. Hồ Chí Minh**.

- **Phiên bản mô hình hiện tại:** `20261101-v1`
- **Thuật toán:** LightGBM Quantile Regression + Spatial KNN (`BallTree`) + Conformal Prediction
- **Báo cáo chi tiết:** Xem [MODEL_REPORT.md](./MODEL_REPORT.md) và bộ tài liệu kiến trúc tại `docs/ai-price-model/`.

---

## 1. Cấu trúc thư mục dự án

```
homematch-price-model/
├── config.yaml               # Cấu hình nguồn cào, ngưỡng lọc, bounding box HN/HCM
├── requirements.txt          # Thư viện phụ thuộc (LightGBM, FastAPI, Scikit-learn,...)
├── MODEL_REPORT.md           # Báo cáo kết quả mô hình (26.041 mẫu, chỉ số Test)
├── data/
│   ├── raw/                  # File HTML thô đã tải (cache offline)
│   ├── interim/              # Dữ liệu trung gian (raw_listings.jsonl, geocode_cache.json)
│   ├── processed/            # Dữ liệu sạch (clean_listings.csv, master_clean_listings.csv)
│   └── reports/              # Biểu đồ EDA và báo cáo thống kê thị trường
├── scraper/
│   ├── base.py               # BaseScraper xử lý rate limit, retry, checkpoint
│   ├── phongtro123.py        # Adapter cào nguồn phongtro123.com
│   ├── thuephongtro.py       # Adapter cào nguồn thuephongtro.com
│   └── bulk_crawler.py       # Crawler hàng loạt đa nguồn
├── pipeline/
│   ├── clean.py              # Làm sạch giá, diện tích, ánh xạ DB, trích xuất am_*
│   ├── geocode.py            # Geocoding nhanh offline & bounding box
│   ├── features.py           # Feature engineering, khoảng cách, Spatial KNN BallTree
│   ├── eda.py                # Phân tích khám phá dữ liệu & tạo biểu đồ tự động
│   └── harmonize.py          # Chuẩn hóa & tích hợp đa nguồn (26.041 tin sạch)
├── notebooks/
│   ├── generate_kaggle_notebook.py        # Script sinh notebook Kaggle chuẩn hóa
│   └── homematch_rental_price_model.ipynb # Notebook huấn luyện & xuất artifact trên Kaggle
├── kaggle_package/           # Gói dữ liệu & notebook sẵn sàng upload lên Kaggle
├── models/
│   ├── train.py              # Huấn luyện Quantile Regression (GroupKFold theo building_key)
│   ├── predict.py            # Inference engine dự đoán [P10, P50, P90] + factors giải thích
│   └── artifacts/            # Artifacts chuẩn production (phiên bản 20261101-v1)
│       ├── model_p10.joblib
│       ├── model_p50.joblib
│       ├── model_p90.joblib
│       ├── knn_index.joblib
│       ├── feature_schema.json
│       └── metrics.json
├── service/                  # FastAPI Microservice (Dockerized)
│   ├── app/
│   │   ├── main.py           # FastAPI endpoints (/health, /api/v1/estimate-price)
│   │   └── schemas.py        # Pydantic schemas chuẩn V2
│   └── Dockerfile            # Container hóa microservice
└── tests/
    ├── test_clean.py         # Kiểm thử bộ tiền xử lý và bóc tách dữ liệu
    ├── test_predict.py       # Kiểm thử mô hình suy luận P10 - P50 - P90
    └── test_api.py           # Kiểm thử các endpoint của FastAPI Microservice
```

---

## 2. Quy trình dữ liệu & Huấn luyện

### 2.1 Cào dữ liệu & Chuẩn hóa Đa nguồn
```bash
# Cào dữ liệu hàng loạt:
python -m scraper.bulk_crawler --target 15000

# Tiền xử lý dữ liệu thô:
python -m pipeline.run_clean_and_export

# Chuẩn hóa và gộp thành tập dữ liệu 26.041 tin sạch:
python -m pipeline.harmonize
```

### 2.2 Huấn luyện & Kết quả thực nghiệm (`20261101-v1`)
Mô hình sử dụng **38 đặc trưng đầu vào** (`models/artifacts/feature_schema.json`), biến mục tiêu `log1p(price)`, chia tập theo `building_key` (`n_train = 18.804`, `n_val = 3.925`, `n_test = 3.312`) và hiệu chỉnh khoảng bằng **Conformal Prediction** (`conformal_offset = 0.0868`).

**Chỉ số đánh giá trên tập Test (`models/artifacts/metrics.json`):**
* **MAE:** `1,474,203 VNĐ`
* **MdAPE (Sai số phần trăm trung vị):** `16.60%`
* **MAPE (Sai số phần trăm trung bình):** `23.93%`
* **Within ±10% / ±20%:** `33.36%` / `57.34%`
* **Độ phủ khoảng `[P10, P90]` (Coverage):** `80.43%` (đạt mục tiêu $\ge 80\%$)

Có thể huấn luyện trực tiếp trên Kaggle bằng notebook `kaggle_package/notebook/homematch_rental_price_model.ipynb` hoặc chạy local:
```bash
python -m models.train
```

### 2.3 Chạy kiểm thử tự động (Unit Tests)
```bash
python -m pytest
```

---

## 3. Triển khai & Tích hợp vào HomeMatch

### 3.1 Chạy trong hệ thống HomeMatch (Docker Compose)
Service `homematch-price-model` được tích hợp sẵn trong `HomeMatch/compose.yaml` (cổng `8000`):
```bash
docker compose up -d price-model
```
Hoặc chạy standalone bằng Uvicorn:
```bash
uvicorn service.app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3.2 Giao tiếp API
* **Health check:** `GET http://localhost:8000/health`
* **AI Service endpoint:** `POST http://localhost:8000/api/v1/estimate-price`
* **Backend .NET endpoint:** `GET /api/v1/listings/{id}/price-benchmark` (qua `HttpPriceEstimationService`)
* **Frontend (Next.js):** Tính năng **"Định khoảng giá thuê cùng trợ lý HomeMatch"** hiển thị trên trang chi tiết phòng (`/listings/[id]`) cho **Người thuê / Khách** (mặc định tắt, kích hoạt kèm animation phân tích 3 bước, nút `(i)` giới thiệu mô hình và nhãn so sánh mặt bằng khu vực).

**Payload mẫu (`POST /api/v1/estimate-price`):**
```json
{
  "area_sqm": 25.0,
  "province": "Hồ Chí Minh",
  "district": "Quận 10",
  "lat": 10.7721,
  "lng": 106.6632,
  "am_AIR_CONDITIONER": 1,
  "am_PRIVATE_WC": 1,
  "am_WIFI": 1
}
```
