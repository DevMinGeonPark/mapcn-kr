# mapcn-kr

**한국어** · [English](README.en.md)

[mapcn](https://mapcn.dev) 위에 얹는 **대한민국 행정구역 컴포넌트**입니다. 실제 지도 위에 행정 경계를 렌더링하고, hover · 선택 · **시도 → 시군구 → 행정동 → 리(里) 드릴다운**을 지원합니다. `npx shadcn add` 한 줄로 설치합니다.

▶ **[라이브 데모](https://devmingeonpark.github.io/mapcn-kr/)**

### 라이트 — 시도 → 시군구 → 행정동 → 리 드릴다운

![라이트 모드 데모: 경상북도 → 안동시 → 와룡면 → 리 드릴다운](docs/demo-light.gif)

### 다크 — 도시 지역(서울 → 중구 → 행정동)

![다크 모드 데모: 서울 → 중구 → 필동 선택](docs/demo-dark.gif)

영상 파일: [라이트 mp4](docs/demo-light.mp4) · [다크 mp4](docs/demo-dark.mp4)

## 설치

[shadcn/ui](https://ui.shadcn.com) 프로젝트가 필요합니다. mapcn의 `map` 컴포넌트는 의존성으로 자동 설치됩니다.

```bash
npx shadcn@latest add https://raw.githubusercontent.com/DevMinGeonPark/mapcn-kr/main/public/r/korea-map.json
```

`components/ui/korea-map.tsx`(와 mapcn의 `components/ui/map.tsx`)가 프로젝트에 복사됩니다 — 코드는 온전히 여러분 소유입니다.

## 사용법

```tsx
import { KoreaMap, KoreaAdminLayer, type KoreaRegion } from "@/components/ui/korea-map";

export function Page() {
  return (
    <KoreaMap className="h-[520px]">
      <KoreaAdminLayer
        onRegionClick={(region: KoreaRegion) => console.log(region)}
        onRegionHover={(region) => setHovered(region)}
      />
    </KoreaMap>
  );
}
```

`KoreaAdminLayer`는 아무 mapcn `<Map>` 안에서나 동작합니다 — `<KoreaMap>`은 한국에 프레이밍된 `<Map>` 래퍼일 뿐입니다. 경계는 베이스맵의 **라벨 레이어 아래**에 삽입되어 도로명·지명이 항상 위에 보입니다.

### `<KoreaAdminLayer>` props

| Prop | 타입 | 기본값 | 설명 |
|---|---|---|---|
| `level` | `"sido" \| "sgg" \| "emd"` | `"sido"` | 전국 단위로 렌더링할 행정 레벨 |
| `drillDown` | `boolean` | `true` | 클릭 시 다음 레벨로 분리 (시도 → 시군구 → 읍면동 → 리) |
| `interactive` | `boolean` | `true` | hover/클릭 인터랙션 |
| `accentColor` | `string` | `#3b82f6` | hover/선택 색상 |
| `boundaryColor` | `string` | 테마별 | 경계선 색 |
| `opacity` | `{ base, hover, selected }` | `0.03 / 0.16 / 0.3` | 채움 불투명도 |
| `fitBoundsOnDrill` | `boolean` | `true` | 드릴 시 해당 지역으로 줌 |
| `data` | `{ sido?, sgg?, emd?, ri? }` | – | GeoJSON 직접 주입 (fetch 생략) |
| `dataBaseUrl` | `string` | jsDelivr CDN | `sido/sgg/emd.json`, `ri/{시도}.json` fetch 위치 |
| `onRegionClick` | `(r: KoreaRegion) => void` | – | 지역 클릭 |
| `onRegionHover` | `(r: KoreaRegion \| null) => void` | – | hover 지역 변경 |
| `onDrillChange` | `(drill: KoreaDrill \| null) => void` | – | 드릴 상태 변경 |

### `KoreaRegion`

```ts
type KoreaRegion = {
  level: "sido" | "sgg" | "emd" | "ri";
  code: string;       // 통계청/행안부 코드 (시도 2 / 시군구 5 / 읍면동·리 10자리)
  name: string;       // "서울특별시", "종로구", "사직동", "동부리" …
  sidoCode: string;
  sidoName: string;
  dongCount: number;  // 행정동 수
  sggCount?: number;  // 시군구 수 (시도만)
};
```

통계 조인: `code` 기준으로 인구·매출 등 자체 데이터를 붙여 `accentColor`/opacity를 조절하거나, mapcn의 `useMap()`으로 레이어를 직접 다루면 choropleth가 됩니다.

## 데이터

- 시도·시군구·행정동: [vuski/admdongkor](https://github.com/vuski/admdongkor) `ver20260701` (원출처: 통계청 SGIS) — mapshaper로 시도 16 (115KB) / 시군구 256 (604KB) / 행정동 3,558 (1.6MB, lazy)
- 리(里): 행안부 법정리 15,088개 — 시도별 청크로 분할해 드릴한 시도만 lazy-fetch. 리↔행정 읍면동 연결은 각 리 중심점의 **공간 매칭**으로 계산 (코드 체계 불일치 흡수)
- 이 리포에서 jsDelivr CDN으로 서빙됩니다. `data/`를 복사하고 `dataBaseUrl`을 지정하면 자체 호스팅 가능
- 참고: 2026-07 데이터에는 광주+전남 통합(전남광주통합특별시)이 반영되어 시도가 16개입니다

## 개발

```bash
npm install
npm run build   # shadcn build → public/r/korea-map.json
```

admdongkor에서 데이터 재생성:

```bash
curl -LO https://raw.githubusercontent.com/vuski/admdongkor/master/ver20260701/HangJeongDong_ver20260701.geojson
npx mapshaper -i HangJeongDong_*.geojson -simplify 8% keep-shapes -clean \
  -dissolve sgg copy-fields=sido,sidonm,sggnm -o data/sgg.json format=geojson precision=0.0001
npx mapshaper -i HangJeongDong_*.geojson -simplify 3% keep-shapes -clean \
  -dissolve sido copy-fields=sidonm -o data/sido.json format=geojson precision=0.0001
# + dong_cnt/sgg_cnt 속성 부착 (리포 히스토리의 스크립트 참고)
```

## 로드맵

- [x] 읍면동 + 리(里) 드릴다운 (lazy-load)
- [ ] Choropleth helper (`value`/`colorScale` props)
- [ ] 집계구(통계 최소단위) 레이어 — SGIS 자료제공 신청 데이터 기반
- [ ] 시계열 경계 (admdongkor는 1975→현재 제공)

## 라이선스

- 코드: [MIT](./LICENSE)
- 경계 데이터: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — 통계청 SGIS · 행안부, 가공 [vuski/admdongkor](https://github.com/vuski/admdongkor). 재배포 시 출처 표기를 유지하세요.
