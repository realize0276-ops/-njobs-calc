# N잡 계산소 — 배포·운영 안내

프리랜서·부업러(N잡러)를 위한 **2026년 기준 실수령 계산기 6종** 정적 사이트입니다.
프레임워크·빌드 도구 없이 순수 HTML/CSS/JS로 만들어, 폴더를 그대로 올리면 바로 동작합니다.

---

## 1. 폴더 구조

```
webtools-site-01/
├── index.html                  허브(검색·분류 필터)
├── about.html                  사이트 소개 (애드센스 심사용 신뢰 페이지)
├── privacy.html                개인정보처리방침 (구글 애드센스 쿠키 안내 포함)
├── contact.html                문의
├── robots.txt
├── sitemap.xml                 도메인 치환 필요
├── assets/
│   ├── style.css               전체 디자인(반응형 375px 대응)
│   ├── calc.js                 모든 계산 로직(순수 함수 · 단일 출처)
│   ├── ui.js                   포맷·복사·공유·URL 상태 저장
│   └── og-cover.png            SNS 공유 카드(1200×630)
├── tools/
│   ├── net-pay-33.html         ① 3.3% 원천징수 실수령액
│   ├── income-tax-2026.html    ② 2026 종합소득세 (단순경비율 기본·초과율)
│   ├── vat-simple.html         ③ 간이과세 vs 일반과세 부가세
│   ├── side-job-insurance.html ④ 부업 건강보험료·국민연금
│   ├── tax-saving.html         ⑤ 절세 3종(노란우산·연금저축·실제 월세)
│   └── real-hourly.html        ⑥ 부업 실질 시급
├── tests/
│   ├── verify.py               자체 검증(계산·DOM·SEO·레이아웃·스크린샷)
│   ├── og-card.html            OG 이미지 원본
│   └── report.md               최근 검증 결과
└── preview-*.png               화면 캡처(PC/모바일)
```

`tests/`는 배포하지 않아도 됩니다(올려도 동작에는 영향 없음).

---

## 2. 로컬에서 확인

```bash
cd webtools-site-01
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

계산기는 `file://`로 직접 열어도 동작합니다(외부 요청이 없음).

---

## 3. 도메인·연락처 (배포 완료 상태)

현재 배포 주소는 **https://realize0276-ops.github.io/-njobs-calc/** 이고, 아래 값은 이미 반영되어 있습니다.

- `canonical`·`og:url`·`og:image`·JSON-LD `url`: `https://realize0276-ops.github.io/-njobs-calc/...`
- `sitemap.xml`의 모든 `<loc>`, `robots.txt`의 `Sitemap:` 줄
- 문의 이메일: `realize620@naver.com` (`contact.html`, `privacy.html`)

주소나 연락처를 바꿀 때는 위 파일들을 한 번에 치환하면 됩니다.

```bash
grep -rl "realize0276-ops.github.io/-njobs-calc" . | xargs sed -i 's#realize0276-ops.github.io/-njobs-calc#새주소#g'
```

**주의**: GitHub Pages 프로젝트 사이트는 `/<저장소>/` 하위 경로에서 열리므로, HTML 안의 링크는
모두 상대경로(`assets/...`, `../assets/...`, `tools/...`)를 써야 합니다. `/assets/...` 같은
루트 절대경로를 쓰면 404가 납니다.

---

## 4. 무료 배포

### 4-1. Cloudflare Pages (추천 · 무료 · HTTPS · CDN)

**방법 A — 폴더 업로드(가장 빠름)**
1. https://dash.cloudflare.com → Workers & Pages → Create → Pages → **Upload assets**
2. 프로젝트 이름 입력(예: `njobs-calc`) → `webtools-site-01` 폴더 전체를 드래그해 업로드
3. 배포되면 `https://<프로젝트>.pages.dev` 주소가 나옵니다.
4. Custom domain을 연결하면 `https://내도메인.com`으로도 서비스됩니다(도메인은 별도 구매).

**방법 B — GitHub 연동(수정 시 자동 재배포)**
1. GitHub에 저장소를 만들고 이 폴더를 push
2. Cloudflare Pages → Connect to Git → 저장소 선택
3. Build command: *(비움)*, Build output directory: `/` (또는 사이트 폴더 경로)
4. 이후 push할 때마다 자동 배포

### 4-2. GitHub Pages (현재 사용 중)

- 저장소: https://github.com/realize0276-ops/-njobs-calc (public)
- 라이브: **https://realize0276-ops.github.io/-njobs-calc/**
- 설정: Settings → Pages → Source **Deploy from a branch** / Branch **`gh-pages`** / 폴더 **`/ (root)`**
  (`build_type: legacy`, HTTPS 적용됨, `.nojekyll` 포함)
- 코드는 `main`이 원본, `gh-pages`가 배포본입니다. 이 저장소는 `git push` 한 번에 두 브랜치가
  같이 갱신되도록 push refspec을 걸어 두었습니다(다른 PC에서 clone하면 다시 설정 필요).

  ```bash
  git config --add remote.origin.push refs/heads/main:refs/heads/main
  git config --add remote.origin.push refs/heads/main:refs/heads/gh-pages
  ```

- 하위 경로(`/저장소명/`)에서 서빙되므로 모든 링크는 상대경로여야 하고,
  `sitemap.xml`·`robots.txt`·`canonical`·`og:*`의 주소에는 저장소 경로까지 포함됩니다.

### 4-3. 배포 후 할 일
- [ ] 모든 페이지가 열리는지 확인(특히 `tools/*.html`)
- [ ] 404가 나오면 대소문자·경로 확인(`Tools/` ≠ `tools/`)
- [ ] Google Search Console에 사이트 등록 → `sitemap.xml` 제출
- [ ] 네이버 서치어드바이저에도 사이트·사이트맵 등록(국내 검색 유입)
- [ ] `robots.txt`가 `https://도메인/robots.txt`에서 보이는지 확인

---

## 5. 구글 애드센스 승인 절차

1. **사이트가 실제로 열린 상태**에서 https://adsense.google.com → 시작하기 → 사이트 URL 입력
2. 소유권 확인(광고 코드 삽입 또는 사이트의 `ads.txt` 방식) → 코드 심사 요청
3. 심사는 보통 며칠~2주. 아래 요건을 먼저 갖춰 두면 통과 가능성이 높습니다.
   - 고유 콘텐츠: 각 계산기 페이지에 계산 방법·근거 법령·FAQ를 1,200자 이상 수록(이미 반영)
   - 신뢰 페이지: 소개·개인정보처리방침·문의(이미 반영)
   - 탐색 가능한 구조: 허브 + 6개 도구 + 내부 링크(이미 반영)
   - **실제 도메인**과 **연락 가능한 이메일** (반드시 실제 주소로 교체)
4. 승인 후 광고 코드 삽입: 각 페이지의 `<!-- ▼ 애드센스 자리 ... -->` 주석을 지우고, 그 자리에 발급받은
   `<ins class="adsbygoogle" ...>` 코드를 붙여넣습니다. 자리 표시 `div.ad-slot`은 삭제하거나 그대로 두고
   코드로 교체하면 됩니다.
5. `ads.txt` 발급: 애드센스가 알려 주는 한 줄
   `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`을 사이트 루트의 `ads.txt`로 저장합니다.
   **pub-번호는 본인 것으로** 바꿔야 합니다.

> 애드센스 정책상 **계산기만 있고 설명이 없는 페이지**, **복사한 콘텐츠**, **문의 창구가 없는 사이트**는 반려됩니다.
> 이 사이트는 그 세 가지를 피하도록 만들어졌지만, 승인은 구글의 판단이므로 최종 결과는 보장되지 않습니다.

---

## 6. 요율 갱신 일정 (매년)

| 시기 | 바뀌는 값 | 고칠 파일 |
|---|---|---|
| 1월 | 건강보험료율·장기요양보험료율(전년 8월 결정), 국민연금 보험료율, 최저임금 | `assets/calc.js`의 `RATE`, 각 페이지 출처·본문 |
| 3월 말 | 국세청 「전년 귀속 경비율 고시」(단순경비율 기본·초과율) | `assets/calc.js`의 `INDUSTRIES`, 종합소득세 페이지 표 |
| 7월 | 국민연금 기준소득월액 상·하한 | `RATE.pensionMinBase`·`pensionMaxBase` |
| 12월 | 다음 해 세법 개정(소득세율·공제 한도) | `RATE`, `CONST`, `BRACKETS` |

값을 고친 뒤에는 반드시 검증을 다시 돌리세요.

```bash
python3 tests/verify.py     # 계산 대조 + DOM + SEO + 375px 레이아웃 + 스크린샷
```

`tests/verify.py`는 계산 코어와 **독립 구현(Decimal)** 을 대조합니다.
기준을 바꾸면 `verify.py`의 참조 구현도 함께 고쳐야 합니다(같은 파일 상단 `ref_*` 함수).

검증 스크립트를 돌리려면 Python 3 + Playwright(Chromium)가 필요합니다.

```bash
pip install playwright && playwright install chromium
python3 tests/verify.py
```

결과는 `tests/report.md`에 표로 떨어지고, 스크린샷 4장이 사이트 폴더에 새로 씌워집니다.

---

## 7. 계산 기준 (2026)

| 항목 | 값 | 근거 |
|---|---|---|
| 사업소득 원천징수 | 3.3% (3% + 0.3%) | 소득세법 §129①3, 지방세법 §103의13 |
| 세액 끝수 처리 | 10원 미만 절사 | 국고금 관리법 §47① |
| 기타소득 원천징수 | 8.8% (필요경비 60%, 세율 20%) | 소득세법 §129①6, 시행령 §87 |
| 종합소득세율 | 6~45%, 8단계 | 소득세법 §55① |
| 기본공제 | 1인당 150만원 | 소득세법 §50 |
| 연금계좌 세액공제 | 900만원 한도, 16.5%/13.2% | 소득세법 §59의3 |
| 노란우산공제 | 600·500·400·200만원 | 조세특례제한법 §86의3 |
| 월세 세액공제 | 1,000만원 한도, 17%/15% | 조세특례제한법 §95의2 |
| 건강보험료율 | 7.19% | 보건복지부 2025.8.28 결정 |
| 장기요양보험료 | 건보료의 13.14% | 0.9448% ÷ 7.19% |
| 국민연금 | 9.5% (2026년 1년차) | 국민연금법 |
| 최저임금 | 10,320원/시간 | 고용노동부고시 제2025-47호 |

---

## 8. 확장 계획 (2호 도구)

현재 6종은 하나의 테마(원천징수 → 소득세 → 보험료 → 절세 → 시급)로 연결되어 있습니다.
같은 구조를 복제해 다음을 추가할 수 있습니다.

- 4대보험 취업자용 실수령액(연봉 → 월 실수령)
- 프리랜서 노란우산 해지 손익 계산
- 부가세 신고 예정세액(예정고지·확정신고)
- 유튜브·블로그 수익의 실효 세율 계산
- 경비율 자동 조회(업종코드 선택형)

새 도구는 `tools/`에 파일을 추가하고 `index.html` 카드, `sitemap.xml`, 각 페이지 상단 내비게이션에
링크를 넣으면 됩니다. 계산 로직은 `calc.js`에 함수로 추가하고 `verify.py`에 케이스를 넣어 대조하세요.
