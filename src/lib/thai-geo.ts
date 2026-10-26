import { useEffect, useState } from "react";

export type ThaiProvince = {
  provinceCode: number;
  provinceNameTh: string;
  provinceNameEn: string;
};

export type ThaiDistrict = {
  provinceCode: number;
  districtCode: number;
  districtNameTh: string;
  districtNameEn: string;
};

export type ThaiSubdistrict = {
  provinceCode: number;
  districtCode: number;
  subdistrictCode: number;
  subdistrictNameTh: string;
  subdistrictNameEn: string;
  postalCode: number;
};

export type ThaiGeo = {
  provinces: ThaiProvince[];
  districtsByProvince: Map<number, ThaiDistrict[]>;
  subdistrictsByDistrict: Map<number, ThaiSubdistrict[]>;
};

let loading: Promise<ThaiGeo> | null = null;

function byThaiName<T extends { [key: string]: string | number }>(
  key: keyof T,
): (a: T, b: T) => number {
  return (a, b) => String(a[key]).localeCompare(String(b[key]), "th");
}

export function loadThaiGeo(): Promise<ThaiGeo> {
  if (!loading) {
    loading = Promise.all([
      import("@/data/thai-geo/provinces.json"),
      import("@/data/thai-geo/districts.json"),
      import("@/data/thai-geo/subdistricts.json"),
    ]).then(([provincesMod, districtsMod, subdistrictsMod]) => {
      const provinces = [...(provincesMod.default as ThaiProvince[])].sort(
        byThaiName("provinceNameTh"),
      );
      const districtsByProvince = new Map<number, ThaiDistrict[]>();
      for (const row of districtsMod.default as ThaiDistrict[]) {
        const list = districtsByProvince.get(row.provinceCode) ?? [];
        list.push(row);
        districtsByProvince.set(row.provinceCode, list);
      }
      for (const list of districtsByProvince.values()) {
        list.sort(byThaiName("districtNameTh"));
      }
      const subdistrictsByDistrict = new Map<number, ThaiSubdistrict[]>();
      for (const row of subdistrictsMod.default as ThaiSubdistrict[]) {
        const list = subdistrictsByDistrict.get(row.districtCode) ?? [];
        list.push(row);
        subdistrictsByDistrict.set(row.districtCode, list);
      }
      for (const list of subdistrictsByDistrict.values()) {
        list.sort(byThaiName("subdistrictNameTh"));
      }
      return { provinces, districtsByProvince, subdistrictsByDistrict };
    });
  }
  return loading;
}

export function useThaiGeo(enabled: boolean): {
  geo: ThaiGeo | null;
  failed: boolean;
} {
  const [geo, setGeo] = useState<ThaiGeo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadThaiGeo()
      .then((data) => {
        if (!cancelled) setGeo(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { geo, failed };
}
