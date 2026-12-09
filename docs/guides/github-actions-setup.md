# Hướng Dẫn CI/CD Với GitHub Actions & GitHub Container Registry (GHCR)

Tài liệu này hướng dẫn chi tiết quy trình tự động hóa **Continuous Integration (CI)** và **Continuous Delivery (CD)** cho dự án **HomeMatch** sử dụng **GitHub Actions** kết hợp **GitHub Container Registry (`ghcr.io`)**, thay thế hoàn toàn hệ thống Jenkins cục bộ.

---

## 1. Kiến Trúc CI/CD (Architecture)

```mermaid
flowchart TD
    subgraph GitRepository [GitHub Repository: HomeMatch]
        Feature["feature/* (Nhánh tính năng)"] -->|Pull Request| Dev["dev (Nhánh tích hợp / Staging)"]
        Dev -->|Pull Request| Main["main (Nhánh Production)"]
    end

    subgraph CI [GitHub Actions CI (.github/workflows/ci.yml)]
        TriggerCI["Trigger on push (main, dev, feature/**) & PR (main, dev)"]
        JobBackend["Job 1: Backend (.NET 10)\nRestore, Build, Unit & Integration Tests"]
        JobFrontend["Job 2: Frontend (Next.js 15)\nnpm ci, tsc --noEmit, npm audit, npm run build"]
        JobCompose["Job 3: Compose Validation\ncompose.yaml & compose.prod.yaml"]
        JobDocker["Job 4: Docker Images Build Check\nVerify Backend & Frontend Dockerfiles"]
        TriggerCI --> JobBackend
        TriggerCI --> JobFrontend
        TriggerCI --> JobCompose
        TriggerCI --> JobDocker
    end

    subgraph BranchProtection [GitHub Branch Protection Rules]
        GateCheck{"Tất cả 4 jobs CI Pass?"}
        JobBackend --> GateCheck
        JobFrontend --> GateCheck
        JobCompose --> GateCheck
        JobDocker --> GateCheck
        GateCheck -->|❌ FAIL| BlockMerge["Khóa nút Merge PR (Chặn code lỗi)"]
        GateCheck -->|✅ PASS| AllowMerge["Cho phép Merge PR"]
    end

    subgraph CD [GitHub Actions CD (.github/workflows/cd.yml)]
        TriggerCD["Trigger: push main / tag v*.*.* / manual"] --> BuildImages["Build, Push GHCR & Trivy Scan"]
        BuildImages --> PushGHCR["ghcr.io/<owner>/homematch/{backend,frontend}"]
    end

    subgraph ProductionDeployment [Môi Trường Triển Khai (VPS / Server)]
        PushGHCR --> PullDeploy["SSH: git pull main & ./infrastructure/scripts/deploy.sh\n(compose.yaml + compose.prod.yaml + auto-rollback)"]
    end

    Main --> TriggerCD
```

---

## 2. Chi Tiết Các Workflow Đã Thiết Lập

### 2.1. Continuous Integration Workflow (`.github/workflows/ci.yml`)
- **Kích hoạt (Triggers):**
  - Mọi `push` lên các nhánh: `main`, `dev`, `feature/**`.
  - Mọi `pull_request` mở vào: `main`, `dev`.
- **Concurrency:** Tự động hủy (cancel) các lượt build cũ nếu có commit mới được đẩy lên cùng một nhánh/PR để tiết kiệm tài nguyên.
- **Các Jobs thực thi đồng thời (Parallel Jobs):**
  1. **`backend-ci` (`Backend (.NET 10) Build & Tests`):**
     - Setup .NET 10 SDK (có cache NuGet `~/.nuget/packages` và fallback sang Docker image `mcr.microsoft.com/dotnet/sdk:10.0`).
     - Biên dịch toàn bộ Solution: `dotnet build backend/HomeMatch.sln --configuration Release`.
     - Chạy bộ kiểm thử tự động: `dotnet test backend/HomeMatch.sln` và upload `backend-test-results` (`test_results.trx`) lên GitHub Actions Artifacts.
     - Kiểm tra gói NuGet có lỗ hổng (`dotnet list package --vulnerable --include-transitive`, dạng cảnh báo tham khảo).
  2. **`frontend-ci` (`Frontend (Next.js 15) Build & Lint`):**
     - Setup môi trường Node.js 22 với npm cache.
     - Cài đặt dependencies nghiêm ngặt theo lockfile: `npm ci`.
     - Kiểm tra TypeScript: `npx tsc --noEmit`, kiểm tra `npm audit --audit-level=high` (`continue-on-error: true`, mang tính tham khảo), và build production Next.js 15: `npm run build` *(lưu ý: workflow hiện tại chưa gọi `npm run lint`)*.
  3. **`docker-compose-validate` (`Validate Docker Compose`):**
     - Kiểm tra cú pháp cho cả [`compose.yaml`](../../compose.yaml) (dev/local) và [`compose.prod.yaml`](../../compose.prod.yaml) (production override).
  4. **`docker-build-check` (`Docker Images Build Check`):**
     - Chạy build thử cả `backend/Dockerfile` và `frontend/Dockerfile` (`push: false`, có Buildx GHA cache tách riêng `scope=backend` / `scope=frontend`) để phát hiện lỗi Dockerfile ngay trên PR trước khi merge vào `main`.

---

### 2.2. Continuous Delivery & Deployment Workflow (`.github/workflows/cd.yml`)
- **Kích hoạt (Triggers):**
  - Khi có commit mới / Pull Request merge vào nhánh **`main`**, hoặc đẩy tag phát hành **`v*.*.*`**.
  - Hoặc kích hoạt thủ công qua nút **Run workflow** (có tùy chọn bật/tắt bước `deploy`).
- **Job 1 — `build-and-push` (Đóng gói, Quét bảo mật & Push lên GHCR):**
  - Đóng gói 2 images và gắn tag `latest`, `sha-<7 ký tự>` và semver (`v*.*.*`):
    - `ghcr.io/<tên-tài-khoản>/homematch/backend`
    - `ghcr.io/<tên-tài-khoản>/homematch/frontend`
  - Quét lỗ hổng container image bằng **Trivy** (`CRITICAL,HIGH`, bỏ qua lỗ hổng chưa có bản vá, chạy với `--exit-code 0` nên chỉ báo cáo kết quả, không chặn bước deploy).
- **Job 2 — `deploy` (Tự động triển khai lên VPS + Healthcheck + Auto-Rollback):**
  - Tự động SSH vào VPS khi đã cấu hình đủ GitHub Secrets (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`). Nếu chưa cấu hình secrets, job sẽ tự bỏ qua an toàn kèm hướng dẫn chạy tay.
  - Tự đăng nhập GHCR nếu có `GHCR_TOKEN` (dùng `secrets.GHCR_READ_TOKEN` hoặc fallback sang `secrets.GITHUB_TOKEN`) và đồng bộ nhánh `main` (`git fetch/checkout/pull --ff-only origin main`) nếu thư mục có `.git`.
  - Chạy [`infrastructure/scripts/deploy.sh`](../../infrastructure/scripts/deploy.sh) với đúng `IMAGE_TAG=sha-...`:
    1. Lưu lại Image ID đang chạy trước đó để phục vụ rollback.
    2. Tự động sao lưu database qua [`infrastructure/scripts/backup.sh`](../../infrastructure/scripts/backup.sh).
    3. Kéo image đã build sẵn từ GHCR và khởi động lại bằng `compose.yaml` + `compose.prod.yaml` với `--no-build` (không build lại trên VPS).
    4. Kiểm tra `/health` của backend; nếu thất bại sẽ tự động **rollback** về Image ID trước đó.

---

## 3. So Sánh Các Lựa Chọn Container Registry

Theo yêu cầu môn học/dự án về Container Registry:

| Tiêu chí | GitHub Container Registry (`ghcr.io`) | Docker Hub | Tự dựng Private Registry trên VPS |
| :--- | :--- | :--- | :--- |
| **Chi phí** | **Miễn phí hoàn toàn** (nếu repo Public). | Bị giới hạn chỉ **1 private repo** miễn phí. | Tốn tài nguyên CPU/RAM và dung lượng ổ cứng của VPS. |
| **Tích hợp GitHub Actions** | **Tự động 100%** qua `GITHUB_TOKEN`, không cần cấu hình thêm. | Phải tạo tài khoản, tạo Personal Access Token và gắn vào GitHub Secrets. | Phải cấu hình chứng chỉ SSL, domain và SSH key để push từ runner vào VPS. |
| **Tốc độ & Ổn định** | Hạ tầng mạng CDN toàn cầu của GitHub/Microsoft. | Tốc độ cao nhưng bị giới hạn lượt pull (Rate Limit) với tài khoản miễn phí. | Phụ thuộc vào băng thông và cấu hình của VPS. |
| **Đánh giá** | ⭐️ **Khuyên dùng tối ưu nhất cho dự án.** | Phù hợp nếu đã có tài khoản Pro trả phí. | Phù hợp cho doanh nghiệp muốn tự bảo mật on-premises hoàn toàn. |

---

## 4. Thiết Lập Branch Protection Rules (Bắt Buộc CI Xanh Mới Được Merge)

Để biến CI thành "chốt chặn bắt buộc 100%" (ngăn chặn mọi người merge code lỗi vào nhánh chính):

### Bước 1: Mở cài đặt Branches trên GitHub
1. Mở trang repository GitHub của dự án: `https://github.com/<username>/HomeMatch`.
2. Chọn tab **Settings** -> Mục bên trái chọn **Branches**.
3. Tại phần **Branch protection rules**, nhấn **Add branch protection rule** (hoặc **Add rule**).

### Bước 2: Cấu hình quy tắc cho nhánh `main`
- **Branch name pattern:** Nhập `main`.
- Đánh dấu các mục sau:
  - ✅ **Require a pull request before merging:**
    - Tích chọn *Require approvals* (đặt số lượng: 1).
  - ✅ **Require status checks to pass before merging:**
    - Tích chọn *Require branches to be up to date before merging*.
    - Tại ô tìm kiếm status checks, tìm và tích chọn đủ 4 checks:
      - `Backend (.NET 10) Build & Tests`
      - `Frontend (Next.js 15) Build & Lint`
      - `Validate Docker Compose`
      - `Docker Images Build Check`
  - ✅ **Do not allow bypassing the above settings:** Áp dụng luật này cho toàn bộ thành viên (kể cả Admin / Repo Owner).
- Nhấn **Create** (hoặc **Save changes**).

### Bước 3: Cấu hình tương tự cho nhánh `dev`
- Lặp lại Bước 2 với **Branch name pattern** là `dev`.

> 🎯 **Kết quả:** Bất cứ ai tạo Pull Request vào `dev` hoặc `main`, nếu 1 trong các bài test hoặc build Next.js bị lỗi, nút **Merge pull request** sẽ lập tức bị khóa màu xám.

---

## 5. Hướng Dẫn Kéo & Triển Khai Container Trên VPS Production

Sau khi workflow CD hoàn tất việc build và push images lên `ghcr.io`, bạn có thể triển khai lên VPS cực kỳ đơn giản:

### Bước 1: Đăng nhập vào GHCR trên VPS (Một lần duy nhất)
Tạo một GitHub Personal Access Token (PAT) có quyền `read:packages` và chạy lệnh trên VPS:
```bash
echo "<YOUR_GITHUB_PAT>" | docker login ghcr.io -u <YOUR_GITHUB_USERNAME> --password-stdin
```

### Bước 2: Cấu hình GitHub Secrets để bật Auto-Deploy (Khuyên dùng)
Vào **Settings -> Secrets and variables -> Actions -> New repository secret** và thêm:
- `VPS_HOST`: IP hoặc domain của VPS.
- `VPS_USER`: Tài khoản SSH trên VPS (có quyền chạy `docker`).
- `VPS_SSH_KEY`: Private SSH key dùng để đăng nhập VPS.
- `VPS_APP_DIR` *(tùy chọn, mặc định `~/HomeMatch`)*: Thư mục chứa repo trên VPS.
- `VPS_PORT` *(tùy chọn, mặc định `22`)*: Cổng SSH của VPS.
- `GHCR_READ_TOKEN` *(tùy chọn nếu repo private)*: PAT có quyền `read:packages`.

### Bước 3: Triển khai thủ công trên VPS (nếu không dùng Auto-Deploy)
Tại thư mục chứa `compose.yaml` và `compose.prod.yaml` trên VPS (đảm bảo đã có file `.env` chứa đầy đủ `POSTGRES_PASSWORD` và `Jwt__Secret`):
```bash
# Chạy script triển khai production (tự backup DB, pull image GHCR, kiểm tra /health và auto-rollback)
IMAGE_TAG=latest ./infrastructure/scripts/deploy.sh
```
