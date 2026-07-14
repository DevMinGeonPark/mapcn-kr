"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import type MapLibreGL from "maplibre-gl";
import { LngLatBounds } from "maplibre-gl";

import { Map, useMap } from "@/components/ui/map";

/**
 * Korean administrative boundaries for mapcn.
 *
 * Data: 통계청 SGIS via vuski/admdongkor (CC BY 4.0) — simplified to
 * 시도(provinces) / 시군구(municipalities) GeoJSON, served from this
 * project's repository. Override `dataBaseUrl` or `data` to self-host.
 */

/** Where the default boundary GeoJSON is fetched from (sido.json / sgg.json). */
const DEFAULT_DATA_BASE_URL =
  "https://cdn.jsdelivr.net/gh/DevMinGeonPark/mapcn-kr@main/data";

/** Rough bounding box of South Korea, ready for `fitBounds`. */
export const KOREA_BOUNDS: [[number, number], [number, number]] = [
  [124.6, 33.0],
  [131.0, 38.65],
];

type AdminLevel = "sido" | "sgg";

export type KoreaRegion = {
  /** Which admin level this feature belongs to. */
  level: AdminLevel;
  /** 통계청 admin code — 2 digits for 시도, 5 digits for 시군구. */
  code: string;
  /** Region name (e.g. "서울특별시", "종로구"). */
  name: string;
  /** Parent 시도 code. Equals `code` when `level` is "sido". */
  sidoCode: string;
  /** Parent 시도 name. */
  sidoName: string;
  /** Number of 행정동 inside this region. */
  dongCount: number;
  /** Number of 시군구 inside this region (시도 only). */
  sggCount?: number;
};

type FeatureCollection = GeoJSON.FeatureCollection<
  GeoJSON.MultiPolygon | GeoJSON.Polygon,
  {
    sido: string;
    sidonm: string;
    sgg?: string;
    sggnm?: string;
    dong_cnt: number;
    sgg_cnt?: number;
  }
>;

type KoreaAdminLayerProps = {
  /**
   * Which level to render: 시도 or 시군구 across the whole country.
   * With `drillDown` (default), clicking a 시도 splits just that province
   * into its 시군구.
   */
  level?: AdminLevel;
  /** Click a 시도 to split it into 시군구 (default: true). */
  drillDown?: boolean;
  /** Whether regions respond to hover/click (default: true). */
  interactive?: boolean;
  /** Accent color for hover/selected states (default: #3b82f6). */
  accentColor?: string;
  /** Boundary line color. Defaults per theme (#94a3b8 light / #52525b dark). */
  boundaryColor?: string;
  /** Fill opacity at rest / on hover / when selected. */
  opacity?: { base?: number; hover?: number; selected?: number };
  /** Fit the map to a 시도 when drilling into it (default: true). */
  fitBoundsOnDrill?: boolean;
  /** Provide boundary data directly instead of fetching. */
  data?: { sido?: FeatureCollection; sgg?: FeatureCollection };
  /** Base URL to fetch `sido.json` / `sgg.json` from. */
  dataBaseUrl?: string;
  /** Fired when a region is clicked. */
  onRegionClick?: (region: KoreaRegion) => void;
  /** Fired when the hovered region changes; `null` when the cursor leaves. */
  onRegionHover?: (region: KoreaRegion | null) => void;
  /** Fired when drill-down enters (시도) or leaves (`null`) a province. */
  onDrillChange?: (sido: KoreaRegion | null) => void;
};

const dataCache: Record<string, Promise<FeatureCollection>> = {};

function fetchData(url: string): Promise<FeatureCollection> {
  dataCache[url] ??= fetch(url).then((r) => {
    if (!r.ok) throw new Error(`mapcn-kr: failed to fetch ${url} (${r.status})`);
    return r.json();
  });
  return dataCache[url];
}

function toRegion(level: AdminLevel, p: FeatureCollection["features"][number]["properties"]): KoreaRegion {
  return level === "sido"
    ? {
        level,
        code: p.sido,
        name: p.sidonm,
        sidoCode: p.sido,
        sidoName: p.sidonm,
        dongCount: p.dong_cnt,
        sggCount: p.sgg_cnt,
      }
    : {
        level,
        code: p.sgg!,
        name: p.sggnm!,
        sidoCode: p.sido,
        sidoName: p.sidonm,
        dongCount: p.dong_cnt,
      };
}

function featureBounds(geom: GeoJSON.Geometry): LngLatBounds {
  const bounds = new LngLatBounds();
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === "number") {
      bounds.extend(c as [number, number]);
    } else {
      (c as unknown[]).forEach(walk);
    }
  };
  walk((geom as GeoJSON.MultiPolygon).coordinates);
  return bounds;
}

const NONE: MapLibreGL.FilterSpecification = ["==", ["get", "sido"], ""];

/**
 * Renders Korean administrative boundaries on top of any mapcn `<Map>`.
 * Composes like `MapGeoJSON` — drop it inside `<Map>`; boundaries are drawn
 * beneath the basemap's labels so streets and place names stay readable.
 *
 * ```tsx
 * <Map>
 *   <KoreaAdminLayer onRegionClick={(r) => console.log(r.name)} />
 * </Map>
 * ```
 */
export function KoreaAdminLayer({
  level = "sido",
  drillDown = true,
  interactive = true,
  accentColor = "#3b82f6",
  boundaryColor,
  opacity,
  fitBoundsOnDrill = true,
  data,
  dataBaseUrl = DEFAULT_DATA_BASE_URL,
  onRegionClick,
  onRegionHover,
  onDrillChange,
}: KoreaAdminLayerProps) {
  const { map, isLoaded, resolvedTheme } = useMap();
  const [geo, setGeo] = useState<{ sido: FeatureCollection; sgg: FeatureCollection } | null>(null);
  const [drillSido, setDrillSido] = useState<string | null>(null);

  const opacities = { base: 0.03, hover: 0.16, selected: 0.3, ...opacity };
  const lineColor = boundaryColor ?? (resolvedTheme === "dark" ? "#52525b" : "#94a3b8");

  // Latest callbacks without re-binding map events.
  const latest = useRef({ onRegionClick, onRegionHover, onDrillChange, drillDown, interactive, fitBoundsOnDrill });
  latest.current = { onRegionClick, onRegionHover, onDrillChange, drillDown, interactive, fitBoundsOnDrill };

  const hovered = useRef<{ source: string; id: string } | null>(null);
  const selected = useRef<{ source: string; id: string } | null>(null);

  // ---- load boundary data ----
  useEffect(() => {
    let cancelled = false;
    const sido = data?.sido
      ? Promise.resolve(data.sido)
      : fetchData(`${dataBaseUrl}/sido.json`);
    const sgg = data?.sgg
      ? Promise.resolve(data.sgg)
      : fetchData(`${dataBaseUrl}/sgg.json`);
    Promise.all([sido, sgg]).then(([s, g]) => {
      if (!cancelled) setGeo({ sido: s, sgg: g });
    });
    return () => {
      cancelled = true;
    };
  }, [data, dataBaseUrl]);

  // ---- level/drill filters ----
  const filters = useMemo(() => {
    const drill = drillSido;
    const sido: MapLibreGL.FilterSpecification | null =
      level === "sgg" ? NONE : drill ? ["!=", ["get", "sido"], drill] : null;
    const sgg: MapLibreGL.FilterSpecification | null =
      level === "sgg" ? null : drill ? ["==", ["get", "sido"], drill] : NONE;
    return { sido, sgg };
  }, [level, drillSido]);

  // ---- sources + layers (re-added whenever the style reloads) ----
  useEffect(() => {
    if (!isLoaded || !map || !geo) return;

    const beforeId = map.getStyle().layers?.find((l) => l.type === "symbol")?.id;
    const fillPaint: MapLibreGL.FillLayerSpecification["paint"] = {
      "fill-color": accentColor,
      "fill-opacity": [
        "case",
        ["boolean", ["feature-state", "selected"], false],
        opacities.selected,
        ["boolean", ["feature-state", "hover"], false],
        opacities.hover,
        opacities.base,
      ],
    };

    map.addSource("korea-sido", { type: "geojson", data: geo.sido, promoteId: "sido" });
    map.addSource("korea-sgg", { type: "geojson", data: geo.sgg, promoteId: "sgg" });

    for (const [src, width] of [
      ["korea-sido", 1.4],
      ["korea-sgg", 0.9],
    ] as const) {
      map.addLayer(
        { id: `${src}-fill`, type: "fill", source: src, filter: NONE, paint: fillPaint },
        beforeId,
      );
      map.addLayer(
        {
          id: `${src}-line`,
          type: "line",
          source: src,
          filter: NONE,
          paint: { "line-color": lineColor, "line-width": width },
        },
        beforeId,
      );
      map.addLayer(
        {
          id: `${src}-ring`,
          type: "line",
          source: src,
          filter: NONE,
          paint: { "line-color": accentColor, "line-width": 1.8 },
        },
        beforeId,
      );
    }

    return () => {
      hovered.current = null;
      for (const src of ["korea-sido", "korea-sgg"]) {
        try {
          for (const suffix of ["fill", "line", "ring"]) {
            if (map.getLayer(`${src}-${suffix}`)) map.removeLayer(`${src}-${suffix}`);
          }
          if (map.getSource(src)) map.removeSource(src);
        } catch {
          // style may be mid-reload
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, map, geo]);

  // ---- keep paint in sync with theme/props ----
  useEffect(() => {
    if (!isLoaded || !map || !map.getLayer("korea-sido-fill")) return;
    for (const src of ["korea-sido", "korea-sgg"]) {
      map.setPaintProperty(`${src}-line`, "line-color", lineColor);
      map.setPaintProperty(`${src}-ring`, "line-color", accentColor);
      map.setPaintProperty(`${src}-fill`, "fill-color", accentColor);
    }
  }, [isLoaded, map, geo, lineColor, accentColor]);

  // ---- keep filters in sync with level/drill ----
  useEffect(() => {
    if (!isLoaded || !map || !map.getLayer("korea-sido-fill")) return;
    map.setFilter("korea-sido-fill", filters.sido);
    map.setFilter("korea-sido-line", filters.sido);
    map.setFilter("korea-sgg-fill", filters.sgg);
    map.setFilter("korea-sgg-line", filters.sgg);
  }, [isLoaded, map, geo, filters]);

  const clearHover = useCallback(() => {
    if (!map) return;
    if (hovered.current) {
      map.setFeatureState(hovered.current, { hover: false });
      hovered.current = null;
      latest.current.onRegionHover?.(null);
    }
    if (map.getLayer("korea-sido-ring")) {
      map.setFilter("korea-sido-ring", NONE);
      map.setFilter("korea-sgg-ring", NONE);
    }
    map.getCanvas().style.cursor = "";
  }, [map]);

  // ---- pointer events ----
  useEffect(() => {
    if (!isLoaded || !map || !geo || !interactive) return;

    const layersFor = (): string[] => {
      if (level === "sgg") return ["korea-sgg-fill"];
      if (drillSido) return ["korea-sgg-fill", "korea-sido-fill"];
      return ["korea-sido-fill"];
    };

    const queryAt = (point: MapLibreGL.Point) => {
      const available = layersFor().filter((l) => map.getLayer(l));
      return available.length
        ? map.queryRenderedFeatures(point, { layers: available })[0]
        : undefined;
    };

    const onMove = (e: MapLibreGL.MapMouseEvent) => {
      const f = queryAt(e.point);
      if (!f) {
        clearHover();
        return;
      }
      const p = f.properties as FeatureCollection["features"][number]["properties"];
      const isSgg = f.source === "korea-sgg";
      const key = { source: f.source, id: isSgg ? p.sgg! : p.sido };
      if (hovered.current?.source === key.source && hovered.current?.id === key.id) return;
      if (hovered.current) map.setFeatureState(hovered.current, { hover: false });
      hovered.current = key;
      map.setFeatureState(key, { hover: true });
      map.getCanvas().style.cursor = "pointer";
      map.setFilter("korea-sido-ring", isSgg ? NONE : ["==", ["get", "sido"], p.sido]);
      map.setFilter("korea-sgg-ring", isSgg ? ["==", ["get", "sgg"], p.sgg!] : NONE);
      latest.current.onRegionHover?.(toRegion(isSgg ? "sgg" : "sido", p));
    };

    const onClick = (e: MapLibreGL.MapMouseEvent) => {
      const f = queryAt(e.point);
      if (!f) return;
      const p = f.properties as FeatureCollection["features"][number]["properties"];
      const isSgg = f.source === "korea-sgg";
      const region = toRegion(isSgg ? "sgg" : "sido", p);

      if (!isSgg && latest.current.drillDown) {
        setDrillSido(p.sido);
        latest.current.onDrillChange?.(region);
        if (latest.current.fitBoundsOnDrill) {
          map.fitBounds(featureBounds(f.geometry), { padding: 80, duration: 700 });
        }
      } else {
        if (selected.current) map.setFeatureState(selected.current, { selected: false });
        selected.current = { source: f.source, id: isSgg ? p.sgg! : p.sido };
        map.setFeatureState(selected.current, { selected: true });
      }
      latest.current.onRegionClick?.(region);
    };

    const onLeave = () => clearHover();

    map.on("mousemove", onMove);
    map.on("click", onClick);
    map.getCanvas().addEventListener("mouseleave", onLeave);
    return () => {
      map.off("mousemove", onMove);
      map.off("click", onClick);
      map.getCanvas().removeEventListener("mouseleave", onLeave);
    };
  }, [isLoaded, map, geo, level, drillSido, interactive, clearHover]);

  // ---- reset drill when the level prop changes ----
  useEffect(() => {
    setDrillSido(null);
    latest.current.onDrillChange?.(null);
    if (selected.current && map) {
      map.setFeatureState(selected.current, { selected: false });
      selected.current = null;
    }
  }, [level, map]);

  return null;
}

type KoreaMapProps = Omit<ComponentProps<typeof Map>, "bounds"> & {
  /** Padding around Korea when fitting the initial view (default: 40). */
  boundsPadding?: number;
};

/**
 * A mapcn `<Map>` pre-framed on South Korea. Compose `<KoreaAdminLayer>`
 * (or any mapcn component) as children.
 *
 * ```tsx
 * <KoreaMap className="h-[480px]">
 *   <KoreaAdminLayer level="sgg" />
 * </KoreaMap>
 * ```
 */
export function KoreaMap({ boundsPadding = 40, children, ...props }: KoreaMapProps) {
  return (
    <Map
      bounds={KOREA_BOUNDS}
      fitBoundsOptions={{ padding: boundsPadding }}
      {...props}
    >
      {children}
    </Map>
  );
}
