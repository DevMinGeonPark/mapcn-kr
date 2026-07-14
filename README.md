# mapcn-kr

Korean administrative boundaries for [mapcn](https://mapcn.dev) — install with one command, compose like any mapcn component.

**mapcn 위에 얹는 대한민국 행정구역 컴포넌트.** 시도/시군구 경계를 실제 지도 위에 렌더링하고, hover · 선택 · **시도 → 시군구 → 행정동 → 리(里) 드릴다운**을 지원합니다.

![mapcn-kr demo](docs/demo.gif)

▶ **[라이브 데모](https://devmingeonpark.github.io/mapcn-kr/)** · [데모 영상 (mp4)](docs/demo.mp4)

## Installation

Requires a [shadcn/ui](https://ui.shadcn.com) project (mapcn's `map` component is installed automatically as a dependency).

```bash
npx shadcn@latest add https://raw.githubusercontent.com/DevMinGeonPark/mapcn-kr/main/public/r/korea-map.json
```

This copies `components/ui/korea-map.tsx` (and mapcn's `components/ui/map.tsx`) into your project — you own the code.

## Usage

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

`KoreaAdminLayer` works inside any mapcn `<Map>` — `<KoreaMap>` is just a `<Map>` pre-framed on South Korea. Boundaries are inserted **below the basemap's labels**, so streets and place names stay readable.

### `<KoreaAdminLayer>` props

| Prop | Type | Default | Description |
|---|---|---|---|
| `level` | `"sido" \| "sgg" \| "emd"` | `"sido"` | Which admin level to render nationwide |
| `drillDown` | `boolean` | `true` | Click a region to split it into the next level (시도 → 시군구 → 읍면동 → 리) |
| `interactive` | `boolean` | `true` | Hover/click interactions |
| `accentColor` | `string` | `#3b82f6` | Hover/selected fill & ring color |
| `boundaryColor` | `string` | per theme | Boundary line color |
| `opacity` | `{ base, hover, selected }` | `0.03 / 0.16 / 0.3` | Fill opacities |
| `fitBoundsOnDrill` | `boolean` | `true` | Zoom to a 시도 when drilling in |
| `data` | `{ sido?, sgg?, emd?, ri? }` | – | Provide GeoJSON directly (skip fetching) |
| `dataBaseUrl` | `string` | jsDelivr CDN | Where to fetch `sido.json` / `sgg.json` / `emd.json` |
| `onRegionClick` | `(r: KoreaRegion) => void` | – | Region clicked |
| `onRegionHover` | `(r: KoreaRegion \| null) => void` | – | Hovered region changed |
| `onDrillChange` | `(drill: KoreaDrill \| null) => void` | – | Drill-down entered/left a province |

### `KoreaRegion`

```ts
type KoreaRegion = {
  level: "sido" | "sgg" | "emd" | "ri";
  code: string;       // 통계청 코드 (시도 2자리 / 시군구 5자리)
  name: string;       // "서울특별시", "종로구", …
  sidoCode: string;
  sidoName: string;
  dongCount: number;  // 행정동 수
  sggCount?: number;  // 시군구 수 (시도만)
};
```

Statistics join: use `code` to join your own data (population, sales, …) and drive `accentColor`/opacity, or manage layers directly via mapcn's `useMap()`.

## Data

- Boundaries: [vuski/admdongkor](https://github.com/vuski/admdongkor) `ver20260701` (원출처: 통계청 SGIS), simplified with mapshaper to 시도 16 (115KB) / 시군구 256 (604KB) / 읍면동 3,558 (1.6MB, lazy) / 리 15,088 (행안부 법정리, 시도별 청크 lazy — 리는 각 리 중심점의 공간 매칭으로 행정 읍면동에 연결).
- Served from this repo via jsDelivr; self-host by copying `data/` and setting `dataBaseUrl`.
- Note: the 2026-07 dataset reflects the 광주+전남 merger (전남광주통합특별시), so there are 16 시도.

## Development

```bash
npm install
npm run build   # shadcn build → public/r/korea-map.json
```

Regenerating data from admdongkor:

```bash
curl -LO https://raw.githubusercontent.com/vuski/admdongkor/master/ver20260701/HangJeongDong_ver20260701.geojson
npx mapshaper -i HangJeongDong_*.geojson -simplify 8% keep-shapes -clean \
  -dissolve sgg copy-fields=sido,sidonm,sggnm -o data/sgg.json format=geojson precision=0.0001
npx mapshaper -i HangJeongDong_*.geojson -simplify 3% keep-shapes -clean \
  -dissolve sido copy-fields=sidonm -o data/sido.json format=geojson precision=0.0001
# + attach dong_cnt/sgg_cnt properties (see scripts in repo history)
```

## Roadmap

- [x] 읍면동 level (GeoJSON, lazy-loaded) — PMTiles migration for lighter payloads
- [ ] Choropleth helper (`value`/`colorScale` props)
- [ ] Historical boundaries (admdongkor ships 1975→present)

## License

- Code: [MIT](./LICENSE)
- Boundary data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — 통계청 SGIS, processed by [vuski/admdongkor](https://github.com/vuski/admdongkor). Keep the attribution when redistributing.
