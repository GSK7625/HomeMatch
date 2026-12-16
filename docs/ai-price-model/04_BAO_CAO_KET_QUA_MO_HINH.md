# BÁO CÁO KẾT QUẢ XÂY DỰNG MÔ HÌNH ĐỊNH KHOẢNG GIÁ THUÊ PHÒNG TRỌ & CĂN HỘ (HOMEMATCH)

**Phiên bản mô hình:** `20261101-v1`  
**Bài toán:** Dự đoán và ước lượng khoảng giá thuê phòng trọ, căn hộ (`[P10, P50, P90]`) tại Hà Nội và TP.HCM  
**Thuật toán cốt lõi:** LightGBM Quantile Regression + Spatial KNN + Conformal Prediction

---

## 1. Tổng quan bài toán & Mục tiêu

Thị trường cho thuê phòng trọ, căn hộ mini tại các đô thị lớn như Hà Nội và TP.HCM có độ phân tán giá rất cao theo vị trí, diện tích, loại hình phòng và tiện ích đi kèm. Việc dự đoán một con số đơn lẻ thường không phản ánh đủ biên độ dao động thực tế của thị trường.

Do đó, hệ thống **Trợ lý định giá HomeMatch** được thiết kế để:
1. Dự đoán **3 mức phân vị giá** (`P10` – cận dưới, `P50` – mức giá phổ biến/trung vị, `P90` – cận trên) thay vì dự đoán điểm đơn lẻ.
2. Đảm bảo **độ bao phủ thực nghiệm (Empirical Coverage) $\ge 80\%$** thông qua hiệu chỉnh **Conformal Prediction**.
3. Cung cấp **các yếu tố giải thích (Price Factors)** giúp người thuê hiểu vì sao mức giá được đề xuất cao hay thấp hơn mặt bằng khu vực.

---

## 2. Dữ liệu & Quy trình tiền xử lý

### 2.1. Nguồn dữ liệu
- **Nguồn thu thập:** Crawl dữ liệu tin đăng cho thuê thực tế tại Hà Nội và TP.HCM từ `phongtro123.com` và `thuephongtro.com` (`scraper/`).
- **Tập dữ liệu sạch (`master_clean_listings.csv`):** **26.041** bản ghi hợp lệ sau khi lọc trùng lặp, chuẩn hóa đơn vị giá, địa giới hành chính và tọa độ địa lý (`lat`, `lng`).

### 2.2. Làm sạch & Chống rò rỉ dữ liệu (Leakage-Safe)
- **Giới hạn giá & diện tích hợp lệ:** Giá thuê từ `500.000` – `50.000.000` VNĐ/tháng; diện tích trong khoảng `10.0` – `88.0` m² trên tập huấn luyện (`area_range: [10.0, 88.0]`).
- **Biến mục tiêu:** Chuyển đổi sang thang logarit `log1p(price)` nhằm giảm ảnh hưởng của phân phối lệch phải (right-skewed) và tối ưu sai số tương đối.
- **Tách tập theo nhóm (`building_key`):** Dữ liệu được chia thành 3 tập độc lập:
  - **Train:** `18.804` mẫu (~72,2%)
  - **Validation (Calibration):** `3.925` mẫu (~15,1%)
  - **Test:** `3.312` mẫu (~12,7%)

---

## 3. Kỹ thuật đặc trưng (Feature Engineering)

Mô hình sử dụng **38 đặc trưng đầu vào** (được cố định trong `models/artifacts/feature_schema.json`), chia thành 4 nhóm chính:

| Nhóm đặc trưng | Số lượng | Các đặc trưng tiêu biểu |
| :--- | :---: | :--- |
| **Thuộc tính cơ bản & Phân loại** | 11 | `area_sqm`, `floor`, `max_occupants`, `rooms`, `images_count`, `province`, `district`, `ward`, `room_type`, `property_type`, `geo_precision` |
| **Không gian & Khoảng cách địa lý** | 4 | `lat`, `lng`, `dist_to_cbd_km` (khoảng cách tới trung tâm), `dist_to_nearest_uni_km` (khoảng cách tới trường ĐH gần nhất) |
| **Đặc trưng tương tác & tổng hợp** | 5 | `log_area`, `area_per_room`, `dist_cbd_x_area`, `n_amenities`, `furnish_score` |
| **Tiện ích (nhị phân 0/1)** | 16 | `am_AIR_CONDITIONER`, `am_WATER_HEATER`, `am_WASHING_MACHINE`, `am_SMART_LOCK`, `am_PRIVATE_WC`, `am_BED`, `am_WARDROBE`, `am_KITCHEN`, `am_BALCONY`, `am_ELEVATOR`, `am_PARKING`, `am_LOFT`, `am_WINDOW`, `am_WIFI`, `am_FRIDGE`, `am_FURNISHED_FULL` |
| **Đặc trưng không gian KNN (Spatial KNN)** | 2 | `knn_median_ppm2` (giá/m² trung vị của $K$ phòng lân cận), `knn_count_1km` (mật độ phòng trong bán kính 1 km) |

> **Lưu ý chống rò rỉ dữ liệu:** Chỉ mục không gian `knn_index.joblib` được fit **chỉ trên tập Train** khi đánh giá trên Validation/Test, tránh hoàn toàn hiện tượng rò rỉ thông tin giá từ tập kiểm thử.

---

## 4. Kiến trúc mô hình & Hiệu chỉnh khoảng tin cậy

1. **Huấn luyện 3 mô hình LightGBM Quantile Regression:**
   - `model_p10.joblib`: dự đoán phân vị thấp (`P10`)
   - `model_p50.joblib`: dự đoán phân vị trung vị (`P50` – mức giá đề xuất)
   - `model_p90.joblib`: dự đoán phân vị cao (`P90`)
   - Thời gian huấn luyện trên Kaggle Notebook: **~5 phút 57 giây**.
2. **Hiệu chỉnh Conformal Prediction:**
   - Sử dụng tập Validation (`3.925` mẫu) để tính độ lệch hiệu chỉnh `conformal_offset = 0.086794` trên thang `log1p(price)`.
   - Khi suy luận, khoảng `[P10, P90]` được nới rộng đối xứng theo `conformal_offset` giúp đảm bảo xác suất giá thực tế rơi vào khoảng dự đoán đạt mục tiêu $\ge 80\%$.
3. **Hậu xử lý suy luận (`models/predict.py`):**
   - Đảm bảo tính đơn điệu `P10 <= P50 <= P90` và làm tròn giá về bội số `50.000` VNĐ để thân thiện với người dùng.
   - Trích xuất các yếu tố tác động giá (`factors`) và cảnh báo ngoại lai (`warnings`).

---

## 5. Kết quả đánh giá trên tập Test (`n_test = 3.312`)

Các chỉ số được trích xuất trực tiếp từ `models/artifacts/metrics.json`:

| Chỉ số đánh giá | Giá trị đạt được | Ý nghĩa |
| :--- | :---: | :--- |
| **MAE** (Mean Absolute Error) | **1.474.203 VNĐ** | Sai số tuyệt đối trung bình giữa giá `P50` và giá thực tế |
| **MdAPE** (Median Absolute Percentage Error) | **16,60%** | Sai số phần trăm trung vị (một nửa số phòng dự đoán lệch dưới 16,60%) |
| **MAPE** (Mean Absolute Percentage Error) | **23,93%** | Sai số phần trăm trung bình toàn tập Test |
| **Within ±10%** | **33,36%** | Tỷ lệ mẫu có giá dự đoán `P50` lệch không quá ±10% so với giá thực |
| **Within ±20%** | **57,34%** | Tỷ lệ mẫu có giá dự đoán `P50` lệch không quá ±20% so với giá thực |
| **Empirical Coverage `[P10, P90]`** | **80,43%** | Tỷ lệ giá thực tế nằm trong khoảng `[P10, P90]` (đạt mục tiêu $\ge 80\%$) |
| **Conformal Offset** | **0,0868** | Hệ số hiệu chỉnh khoảng trên thang logarit từ tập Validation |

---

## 6. Triển khai & Tích hợp vào hệ thống HomeMatch

Mô hình đã được đóng gói và tích hợp hoàn chỉnh vào hệ thống HomeMatch theo kiến trúc Microservice:
- **AI Service (`homematch-price-model`):** FastAPI + Docker container chạy tại cổng `8000` (`service/app/main.py`).
- **Backend (.NET):** Giao tiếp nội bộ với AI Service qua `HttpPriceEstimationService` và cung cấp endpoint `GET /api/v1/listings/{id}/price-benchmark`.
- **Frontend (Next.js):** Tính năng **"Định khoảng giá thuê cùng trợ lý HomeMatch"** hiển thị trên trang chi tiết phòng (`/listings/[id]`) cho người thuê/khách, gồm:
  - Nút bật/tắt (mặc định tắt) kèm hiệu ứng animation phân tích dữ liệu.
  - Hộp thông tin giải thích phương pháp & dữ liệu huấn luyện.
  - Khoảng giá thị trường (`P10` – `P90`), mức giá phổ biến đề xuất (`P50`), nhãn đánh giá (*Rẻ hơn / Hợp lý / Cao hơn mặt bằng khu vực*) và các yếu tố ảnh hưởng đến giá.

---

## 7. Hạn chế & Hướng phát triển

1. **Hạn chế hiện tại:**
   - Giá thu thập từ tin đăng là **giá chào thuê** (asking price), chưa phải giá giao dịch chốt cuối cùng.
   - Các căn hộ siêu sang hoặc diện tích lớn vượt ngoài phân bố phổ biến (`> 88 m²`, `> 30 triệu/tháng`) có xu hướng bị dự đoán thấp hơn giá chào do số lượng mẫu ít hơn.
2. **Hướng phát triển:**
   - Bổ sung dữ liệu hình ảnh (Computer Vision đánh giá độ mới/nội thất phòng) và trích xuất đặc trưng từ mô tả văn bản (NLP).
   - Thu thập thêm dữ liệu phản hồi thực tế từ các hợp đồng thuê thành công trên HomeMatch để tái huấn luyện định kỳ.
