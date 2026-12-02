<div align="center">

# ✝️ 부활교회 웹사이트

**AWS S3 + CloudFront 정적 호스팅 · Terraform IaC · GitHub Actions CI/CD**

기독교대한감리회 의정부 부활교회 공식 홈페이지

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-IaC-844FBA?logo=terraform&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-S3_%7C_CloudFront_%7C_ACM-FF9900?logo=amazonaws&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white)

[🔗 Repository](https://github.com/saheuLL/BuhwalChurch) · [🌐 www.buhwalch.kr](https://www.buhwalch.kr)

</div>

---

## 📌 프로젝트 개요

기존에는 **크리에이터링크**라는 호스팅 서비스로 교회 홈페이지를 운영하고 있었습니다.
**월 비용을 줄이고**, **IaC와 AWS를 직접 학습**하기 위해 AWS 정적 호스팅으로 이전했습니다.

| 목표 | 방법 |
|---|---|
| 💰 비용 절감 | 서버리스 정적 호스팅 (S3 + CloudFront)으로 고정 운영비 최소화 |
| 🏗️ 재현 가능한 인프라 | Terraform으로 모든 AWS 리소스를 코드로 관리 |
| 🚀 배포 자동화 | `git push` 한 번으로 빌드 → 배포 → 캐시 무효화까지 자동 실행 |
| 🔒 보안 | S3 퍼블릭 차단 + OAC, HTTPS 강제, TLS 1.2 이상 |
| 📈 확장성 | 트래픽이 늘어도 CloudFront CDN이 흡수 |

---

## 🏛️ 시스템 아키텍처

```mermaid
flowchart LR
    U["👤 사용자<br/>www.buhwalch.kr"] -->|HTTPS| CF

    subgraph AWS["☁️ AWS"]
        CF["CloudFront<br/>CDN · HTTPS · TLS 1.2+"]
        FN["CloudFront Function<br/>URL Rewrite (.html)"]
        ACM["ACM 인증서<br/>us-east-1"]
        S3[("S3 Bucket<br/>퍼블릭 차단")]
        CF --> FN
        FN -->|"OAC (SigV4)"| S3
        ACM -.->|TLS 인증서| CF
    end

    DNS["Gabia 도메인"] -.->|"www / apex alias"| CF
```

### 요청 흐름
1. 사용자가 `www.buhwalch.kr`에 접속하면 **CloudFront**가 엣지에서 HTTPS로 응답합니다.
2. **CloudFront Function**이 `/location` → `/location.html`처럼 경로를 변환합니다. (Next.js 정적 export 대응)
3. 캐시에 없으면 **OAC(Origin Access Control)** 로 서명된 요청을 보내 **S3**에서 가져옵니다.
4. S3는 외부에 공개되어 있지 않으며, 이 CloudFront 배포에서 온 요청만 허용합니다.

---

## ☁️ Infra (Terraform)

모든 인프라는 [`infra/`](./infra) 아래 Terraform 코드로 정의되어 있습니다.

| 리소스 | 설명 |
|---|---|
| `aws_s3_bucket` | 정적 파일 저장소. 정적 웹호스팅 모드 대신 **비공개 버킷 + CloudFront 오리진** 방식 사용 |
| `aws_s3_bucket_public_access_block` | 퍼블릭 ACL·정책을 4가지 옵션 모두 차단 |
| `aws_s3_bucket_policy` | `cloudfront.amazonaws.com` 서비스 주체에게만 `s3:GetObject` 허용. 조건으로 **특정 배포의 ARN**만 허용(`AWS:SourceArn`) |
| `aws_cloudfront_origin_access_control` | OAC, SigV4 서명 (`signing_behavior = always`) |
| `aws_cloudfront_distribution` | HTTP → HTTPS 리다이렉트, `www.buhwalch.kr` / `buhwalch.kr` 별칭, 404·403 커스텀 에러 페이지 |
| `aws_cloudfront_function` | 확장자 없는 경로에 `.html` / `index.html` 붙이는 URL Rewrite |
| `aws_acm_certificate` | `www`와 apex 도메인을 포함한 TLS 인증서 (CloudFront용이므로 **us-east-1** 리전, DNS 검증) |

### 🔑 설계 포인트

- **OAC + 비공개 S3**
  과거 방식인 OAI나 퍼블릭 버킷 대신 최신 방식인 OAC를 사용했습니다. S3 주소로 직접 접근하면 403이 반환되고, CloudFront를 통해서만 콘텐츠를 볼 수 있습니다.
- **멀티 리전 Provider**
  CloudFront에 연결하는 ACM 인증서는 반드시 `us-east-1`에 있어야 해서, `provider alias`로 리전을 분리했습니다.
- **CloudFront Function으로 정적 라우팅 해결**
  Next.js `output: 'export'` 결과물은 `location.html` 형태인데, 사용자는 `/location`으로 접속합니다. S3 정적 웹호스팅 없이도 동작하도록 엣지에서 URL을 변환합니다.
- **보안 기본값**
  `redirect-to-https`, `TLSv1.2_2021`, SNI 전용 인증서를 사용합니다.

```bash
cd infra
terraform init
terraform plan
terraform apply
```

---

## 🔁 CI/CD (GitHub Actions)

[`.github/workflows/s3Automation.yml`](./.github/workflows/s3Automation.yml)

`main` 브랜치에 push 하면 자동으로 빌드 → S3 배포 → CloudFront 캐시 무효화가 실행됩니다.

```mermaid
flowchart LR
    A["💻 git push<br/>main"] --> B["📦 npm install<br/>Node 24 · npm 캐시"]
    B --> C["🔨 next build<br/>정적 export"]
    C --> D["🔐 AWS 인증<br/>configure-aws-credentials"]
    D --> E["⬆️ S3 sync<br/>HTML·이미지<br/>no-cache"]
    E --> F["⬆️ S3 sync<br/>_next/static<br/>immutable 1년"]
    F --> G["♻️ CloudFront<br/>Invalidation /*"]
    G --> H["✅ 배포 완료"]
```

### 파이프라인 단계

| 단계 | 내용 |
|---|---|
| **Build** | `next build`로 정적 파일(`out/`) 생성. 지도 키(`NEXT_PUBLIC_NAVER_MAP_CLIENT_ID`), AWS 자격증명, CloudFront 도메인은 **GitHub Secrets**로 주입 |
| **Deploy** | `aws s3 sync --delete`로 변경분만 업로드하고 삭제된 파일은 제거. 별도로 업로드·관리하는 주보·찬양 이미지 폴더는 동기화에서 **제외** |
| **Cache** | 파일 성격에 따라 `Cache-Control`을 다르게 부여 (아래 참고) |
| **Invalidate** | `aws cloudfront create-invalidation --paths "/*"`로 CDN 캐시 즉시 갱신 |

### ⚡ 캐시 전략

| 대상 | `Cache-Control` | 이유 |
|---|---|---|
| `index.html`, 각 페이지 HTML, 이미지 등 | `no-cache` | 파일명이 같아도 내용이 바뀔 수 있으므로 **매번 변경 여부 확인**(변경 없으면 304) |
| `_next/static/*` | `public, max-age=31536000, immutable` | 파일명에 해시가 포함되어 **내용이 바뀌면 이름도 바뀜** → 1년 캐시 안전 |

### 🔐 Secrets

| 이름 | 용도 |
|---|---|
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | S3 배포·CloudFront 무효화용 IAM 키 |
| `CLOUDFRONT_DISTRIBUTION_ID` | 캐시 무효화 대상 배포 |
| `CLOUDFRONT_DOMAIN` | 빌드 시 이미지 URL 생성 |
| `NEXT_PUBLIC_NAVER_MAP_CLIENT_ID` | 네이버 지도 Client ID (빌드 시 코드에 포함) |

> 💡 `NEXT_PUBLIC_*` 값은 **빌드 시점에 코드에 포함**되므로, Secret을 바꾼 후에는 워크플로를 다시 실행해야 반영됩니다.

---

## ✨ 주요 기능

- **🏠 메인** — 히어로 캐러셀, 예정된 행사, SNS 링크
- **⛪ 교회 안내** — 부활교회는 / 오시는 길 (네이버 지도 + 길찾기) / 섬기는 분들
- **🕊️ 예배 안내** — 예배 시간·장소
- **📖 온라인 주보** — S3의 날짜 폴더(`YYYY-MM-DD`)를 빌드 시점에 읽어 목록·상세 페이지를 자동 생성 ([운영 가이드](./web/README_JUBO.md))
- **🎵 부활교회 찬양** — S3의 찬양 이미지를 목록·상세로 제공
- **🌗 다크 모드** — 전체 페이지 지원, 헤더 토글 버튼
- **❄️ 눈 내리는 애니메이션** — Canvas 기반, `prefers-reduced-motion` 설정 존중
- **📱 반응형** — 모바일·데스크톱 대응

---

## 🧰 기술 스택

| 구분 | 기술 |
|---|---|
| **Frontend** | Next.js 16 (Static Export), React 19, TypeScript, Tailwind CSS 4, next-themes, lucide-react |
| **Infra** | AWS S3, CloudFront (+ Function), ACM, Terraform |
| **CI/CD** | GitHub Actions, AWS CLI |
| **외부 서비스** | Naver Cloud Maps (Dynamic Map), Naver Analytics |
| **기타** | Gabia Domain, Vercel v0 · Cursor · AI 코딩 도구를 활용한 페이지 제작 |

---

## 🗂️ 프로젝트 구조

```
BuhwalChurch
├─ .github/workflows/   # CI/CD 파이프라인 (s3Automation.yml)
├─ infra/               # Terraform (S3, CloudFront, OAC, ACM)
└─ web/                 # Next.js 애플리케이션
   ├─ app/              # 라우트 (jubo, praise, location, worship, ...)
   ├─ components/       # UI 컴포넌트
   └─ public/           # 정적 이미지
```

## 💻 로컬 실행

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

`web/.env.local`에 아래 값이 필요합니다.

```env
NEXT_PUBLIC_NAVER_MAP_CLIENT_ID=네이버_지도_Client_ID
NEXT_PUBLIC_CLOUDFRONT_DOMAIN=배포_도메인.cloudfront.net
AWS_REGION=ap-northeast-2
AWS_S3_BUCKET=buhwalch-bucket
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

---

## 🛠️ 트러블슈팅

### 1. S3 직접 접근은 막고 CloudFront로만 열기 (OAC 권한 이슈)
- **문제**: 퍼블릭 액세스를 차단한 뒤 CloudFront로 접속하면 403 발생
- **원인**: 버킷 정책에 CloudFront 서비스 주체와 배포 ARN 조건이 없어 OAC 요청이 거부됨
- **해결**: 버킷 정책에 `cloudfront.amazonaws.com` + `AWS:SourceArn`(배포 ARN) 조건을 Terraform으로 정의

### 2. `/location` 같은 경로가 404
- **문제**: Next.js 정적 export는 `location.html`로 생성되는데 S3 오리진은 확장자 없는 경로를 찾지 못함
- **해결**: CloudFront Function(viewer-request)에서 `/` → `index.html`, 확장자가 없는 경로 → `.html`을 붙이도록 URL Rewrite

### 3. 이미지를 교체했는데 반영되지 않음 (캐시)
- **문제**: 같은 파일명(`Logo.png` 등)으로 교체했지만 일부 브라우저에서 옛 이미지가 표시
- **원인**: CloudFront 무효화로는 **브라우저 캐시**를 지울 수 없음
- **해결**: 파일 성격별로 `Cache-Control`을 분리 — HTML·이미지는 `no-cache`, 해시가 붙은 `_next/static`은 `immutable` 1년

### 4. 지도 인증 오류 / 이동 시 지도가 안 뜸
- **문제 ①**: 네이버 지도 스크립트 인증 실패
  → 신규 콘솔 키는 `ncpClientId`가 아닌 **`ncpKeyId`** 파라미터를 사용해야 하며, 콘솔에는 경로 없이 **도메인만** 등록
- **문제 ②**: 다른 페이지에서 이동해 들어오면 지도 미표시
  → `next/script`의 `onLoad`는 이미 로드된 스크립트에서 재호출되지 않으므로 `onReady`로 변경
- **참고**: `NEXT_PUBLIC_*` 값은 빌드 시점에 고정되므로 Secret 변경 후 재배포 필요

### 5. 주보 이미지 403 (로컬 개발)
- **원인**: `NEXT_PUBLIC_CLOUDFRONT_DOMAIN` 누락 시 S3 직접 주소로 접근
- **해결**: `.env.local`에 CloudFront 도메인 등록 ([상세](./web/README_JUBO.md))

---

## 🔒 보안

| 항목 | 적용 |
|---|---|
| 전송 구간 | HTTPS 강제 리다이렉트, TLS 1.2 이상 |
| 오리진 보호 | S3 퍼블릭 차단 + OAC (특정 CloudFront 배포만 허용) |
| 공격 면 | 서버·DB·API가 없는 정적 사이트 → SQL Injection 해당 없음, DDoS는 CloudFront/Shield Standard 흡수 |
| XSS | React 자동 이스케이프, `dangerouslySetInnerHTML` 미사용 |
| 키 관리 | 서버용 비밀키는 GitHub Secrets, 공개용 지도 Client ID는 도메인 제한 |

---

## 🗺️ 향후 계획

- [ ] Terraform **원격 state**(S3 + 잠금) 적용
- [ ] CloudFront **Response Headers Policy** (CSP, HSTS 등 보안 헤더)
- [ ] 모니터링·알림 (CloudWatch, AWS Budgets 비용 알림)
- [ ] GitHub Actions **OIDC** 기반 인증으로 전환 (장기 액세스 키 제거)
- [ ] 갤러리 페이지 추가
