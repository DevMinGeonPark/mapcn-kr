# mapcn-kr

[한국어](README.md) · **English**

**Korean administrative boundaries for [mapcn](https://mapcn.dev).** Renders admin borders on a real basemap with hover, selection, and **drill-down: province (시도) → municipality (시군구) → neighborhood (행정동) → village (리)**. Installs with a single `npx shadcn add`.

▶ **[Live demo](https://devmingeonpark.github.io/mapcn-kr/)**

### Light — drill down to villages (리)

![Light mode demo: Gyeongsangbuk-do → Andong → Waryong-myeon → villages](docs/demo-light.gif)

### Dark — urban areas (Seoul → Jung-gu → neighborhoods)

![Dark mode demo: Seoul → Jung-gu → Pil-dong selection](docs/demo-dark.gif)

Video files: [light mp4](docs/demo-light.mp4) · [dark mp4](docs/demo-dark.mp4)

## Installation

Requires a [shadcn/ui](https://ui.shadcn.com) project. mapcn's `map` component is installed automatically as a registry dependency.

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
| `fitBoundsOnDrill` | `boolean` | `true` | Zoom to a region when drilling in |
| `data` | `{ sido?, sgg?, emd?, ri? }` | – | Provide GeoJSON directly (skip fetching) |
| `dataBaseUrl` | `string` | jsDelivr CDN | Where to fetch `sido/sgg/emd.json`, `ri/{sido}.json` from |
| `onRegionClick` | `(r: KoreaRegion) => void` | – | Region clicked |
| `onRegionHover` | `(r: KoreaRegion \| null) => void` | – | Hovered region changed |
| `onDrillChange` | `(drill: KoreaDrill \| null) => void` | – | Drill state changed |

### `KoreaRegion`

```ts
type KoreaRegion = {
  level: "sido" | "sgg" | "emd" | "ri";
  code: string;       // KOSTAT/MOIS code (sido 2 / sgg 5 / emd & ri 10 digits)
  name: string;       // "서울특별시", "종로구", "사직동", "동부리", …
  sidoCode: string;
  sidoName: string;
  dongCount: number;  // number of 행정동
  sggCount?: number;  // number of 시군구 (sido only)
};
```

Statistics join: use `code` to join your own data (population, sales, …) and drive `accentColor`/opacity, or manage layers directly via mapcn's `useMap()` for full choropleths.

## Data

- 시도/시군구/행정동: [vuski/admdongkor](https://github.com/vuski/admdongkor) `ver20260701` (source: Statistics Korea SGIS) — simplified with mapshaper to 16 provinces (115KB) / 256 municipalities (604KB) / 3,558 neighborhoods (1.6MB, lazy)
- 리 (villages): 15,088 legal-status villages (MOIS) — chunked per province, lazy-fetched only for the drilled province. Village↔neighborhood mapping is computed by **spatial matching** of village centroids (absorbs code-system drift)
- Served from this repo via jsDelivr; self-host by copying `data/` and setting `dataBaseUrl`
- Note: the 2026-07 dataset reflects the Gwangju+Jeonnam merger, so there are 16 provinces

## Development

```bash
npm install
npm run build   # shadcn build → public/r/korea-map.json
```

See [README.md](README.md#개발) for the data regeneration pipeline.

## Roadmap

- [x] 읍면동 + 리 drill-down (lazy-loaded)
- [ ] Choropleth helper (`value`/`colorScale` props)
- [ ] Census output areas (집계구) layer
- [ ] Historical boundaries (admdongkor ships 1975→present)

## License

- Code: [MIT](./LICENSE)
- Boundary data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — Statistics Korea SGIS · MOIS, processed by [vuski/admdongkor](https://github.com/vuski/admdongkor). Keep the attribution when redistributing.
