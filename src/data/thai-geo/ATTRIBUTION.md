# Thai Geography Dataset — Attribution

Vendored snapshot from [thailand-geography-json](https://github.com/thailand-geography-data/thailand-geography-json).

| File | Rows (snapshot) |
|------|-----------------|
| `provinces.json` | 77 |
| `districts.json` | 928 |
| `subdistricts.json` | 7,436 |

**Source branch:** `master` (raw GitHub URLs under `src/`)

**License:** MIT License — Copyright (c) 2023–Present Joe Takara

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
```

**Refresh vendored files:**

```bash
npm run ops:import-thai-geo-master -- --fetch
```

**Code mapping:** DOPA-style numeric codes map directly to `master.geo_*` columns:

- `provinceCode` → `geo_provinces.province_code` (text)
- `districtCode` → `geo_districts.district_code` (text)
- `subdistrictCode` → `geo_subdistricts.subdistrict_code` (text)
- `postalCode` → `geo_subdistricts.postal_code` (text)
