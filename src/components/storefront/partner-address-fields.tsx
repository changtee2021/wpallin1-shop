import { useMemo, type ReactNode } from "react";

import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countriesForLocale, countryName } from "@/data/countries";
import { bi } from "@/lib/bi";
import { useThaiGeo } from "@/lib/thai-geo";
import type { Locale } from "@/i18n";
import { cn } from "@/lib/utils";

export type CatalogAddress = {
  country: string;
  provinceCode: string;
  districtCode: string;
  subdistrictCode: string;
  provinceName: string;
  districtName: string;
  subdistrictName: string;
  region: string;
  city: string;
  postalCode: string;
  line: string;
};

export const EMPTY_CATALOG_ADDRESS: CatalogAddress = {
  country: "TH",
  provinceCode: "",
  districtCode: "",
  subdistrictCode: "",
  provinceName: "",
  districtName: "",
  subdistrictName: "",
  region: "",
  city: "",
  postalCode: "",
  line: "",
};

const selectClass =
  "flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 md:text-sm";

export function formatCatalogAddress(
  address: CatalogAddress,
  locale: string,
): string {
  const country = countryName(address.country, locale);
  if (address.country === "TH") {
    const bangkok = address.provinceCode === "10";
    const subdistrict = address.subdistrictName
      ? bangkok
        ? `แขวง${address.subdistrictName}`
        : `ตำบล${address.subdistrictName}`
      : "";
    const district = address.districtName
      ? bangkok
        ? `เขต${address.districtName}`
        : `อำเภอ${address.districtName}`
      : "";
    return [
      address.line.trim(),
      subdistrict,
      district,
      address.provinceName,
      address.postalCode,
      country,
    ]
      .filter(Boolean)
      .join(" ");
  }
  return [
    address.line.trim(),
    address.city.trim(),
    address.region.trim(),
    address.postalCode.trim(),
    country,
  ]
    .filter(Boolean)
    .join(", ");
}

export function PartnerAddressFields({
  locale,
  value,
  errors,
  onChange,
}: {
  locale: Locale;
  value: CatalogAddress;
  errors: Partial<Record<string, string>>;
  onChange: (next: CatalogAddress) => void;
}) {
  const isThai = value.country === "TH";
  const bangkok = value.provinceCode === "10";
  const { geo, failed } = useThaiGeo(isThai);
  const countries = useMemo(() => countriesForLocale(locale), [locale]);
  const provinceCode = Number(value.provinceCode);
  const districtCode = Number(value.districtCode);
  const districts =
    geo && provinceCode
      ? (geo.districtsByProvince.get(provinceCode) ?? [])
      : [];
  const subdistricts =
    geo && districtCode
      ? (geo.subdistrictsByDistrict.get(districtCode) ?? [])
      : [];

  function patch(partial: Partial<CatalogAddress>) {
    onChange({ ...value, ...partial });
  }

  return (
    <div className="space-y-4">
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <SelectField
          id="addressCountry"
          label={bi(locale, { th: "ประเทศ", en: "Country" })}
          value={value.country}
          allowEmpty={false}
          error={errors.addressCountry}
          onChange={(country) =>
            onChange({
              ...EMPTY_CATALOG_ADDRESS,
              country,
              line: value.line,
            })
          }
        >
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {locale === "th" ? country.th : country.en}
            </option>
          ))}
        </SelectField>

        {isThai ? (
          <SelectField
            id="addressProvince"
            label={bi(locale, { th: "จังหวัด", en: "Province" })}
            value={value.provinceCode}
            disabled={!geo}
            placeholder={
              failed
                ? bi(locale, {
                    th: "โหลดจังหวัดไม่สำเร็จ",
                    en: "Could not load provinces",
                  })
                : geo
                  ? bi(locale, { th: "เลือกจังหวัด", en: "Select a province" })
                  : bi(locale, {
                      th: "กำลังโหลดจังหวัด...",
                      en: "Loading provinces...",
                    })
            }
            error={errors.addressProvince}
            onChange={(code) => {
              const province = geo?.provinces.find(
                (item) => String(item.provinceCode) === code,
              );
              const name =
                locale === "th"
                  ? province?.provinceNameTh
                  : province?.provinceNameEn;
              patch({
                provinceCode: code,
                provinceName: name ?? "",
                districtCode: "",
                districtName: "",
                subdistrictCode: "",
                subdistrictName: "",
                postalCode: "",
              });
            }}
          >
            {geo?.provinces.map((province) => (
              <option key={province.provinceCode} value={province.provinceCode}>
                {locale === "th"
                  ? province.provinceNameTh
                  : province.provinceNameEn}
              </option>
            ))}
          </SelectField>
        ) : (
          <TextField
            id="addressRegion"
            label={bi(locale, { th: "รัฐ / จังหวัด", en: "State / province" })}
            value={value.region}
            error={errors.addressRegion}
            onChange={(region) => patch({ region })}
          />
        )}
      </div>

      {isThai ? (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <SelectField
            id="addressDistrict"
            label={bi(locale, {
              th: bangkok ? "เขต" : "อำเภอ / เขต",
              en: "District",
            })}
            value={value.districtCode}
            disabled={!value.provinceCode}
            placeholder={bi(locale, {
              th: "เลือกอำเภอ / เขต",
              en: "Select a district",
            })}
            error={errors.addressDistrict}
            onChange={(code) => {
              const district = districts.find(
                (item) => String(item.districtCode) === code,
              );
              const name =
                locale === "th"
                  ? district?.districtNameTh
                  : district?.districtNameEn;
              patch({
                districtCode: code,
                districtName: name ?? "",
                subdistrictCode: "",
                subdistrictName: "",
                postalCode: "",
              });
            }}
          >
            {districts.map((district) => (
              <option key={district.districtCode} value={district.districtCode}>
                {locale === "th"
                  ? district.districtNameTh
                  : district.districtNameEn}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="addressSubdistrict"
            label={bi(locale, {
              th: bangkok ? "แขวง" : "ตำบล / แขวง",
              en: "Subdistrict",
            })}
            value={value.subdistrictCode}
            disabled={!value.districtCode}
            placeholder={bi(locale, {
              th: "เลือกตำบล / แขวง",
              en: "Select a subdistrict",
            })}
            error={errors.addressSubdistrict}
            onChange={(code) => {
              const subdistrict = subdistricts.find(
                (item) => String(item.subdistrictCode) === code,
              );
              const name =
                locale === "th"
                  ? subdistrict?.subdistrictNameTh
                  : subdistrict?.subdistrictNameEn;
              patch({
                subdistrictCode: code,
                subdistrictName: name ?? "",
                postalCode: subdistrict ? String(subdistrict.postalCode) : "",
              });
            }}
          >
            {subdistricts.map((subdistrict) => (
              <option
                key={subdistrict.subdistrictCode}
                value={subdistrict.subdistrictCode}
              >
                {locale === "th"
                  ? subdistrict.subdistrictNameTh
                  : subdistrict.subdistrictNameEn}
              </option>
            ))}
          </SelectField>
        </div>
      ) : (
        <TextField
          id="addressCity"
          label={bi(locale, { th: "เมือง", en: "City" })}
          value={value.city}
          required
          error={errors.addressCity}
          onChange={(city) => patch({ city })}
        />
      )}

      <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(7.5rem,9rem)_minmax(0,1fr)] [&>*]:min-w-0">
        <TextField
          id="addressPostal"
          label={bi(locale, { th: "รหัสไปรษณีย์", en: "Postal code" })}
          value={value.postalCode}
          required
          readOnly={isThai}
          inputMode="numeric"
          error={errors.addressPostal}
          onChange={(postalCode) => patch({ postalCode })}
        />
        <TextField
          id="addressLine"
          label={bi(locale, {
            th: "บ้านเลขที่ ถนน อาคาร",
            en: "Street address",
          })}
          value={value.line}
          required
          autoComplete="street-address"
          error={errors.addressLine}
          onChange={(line) => patch({ line })}
        />
      </div>
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  placeholder,
  disabled,
  error,
  allowEmpty = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  allowEmpty?: boolean;
}) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        <span className="ml-1 text-destructive">*</span>
      </Label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onChange(event.target.value)}
        className={cn(selectClass, !value && "text-muted-foreground")}
      >
        {allowEmpty ? <option value="">{placeholder}</option> : null}
        {children}
      </select>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  required,
  readOnly,
  inputMode,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  readOnly?: boolean;
  inputMode?: "numeric" | "text";
  autoComplete?: string;
}) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ml-1 text-destructive">*</span> : null}
      </Label>
      <Input
        id={id}
        value={value}
        readOnly={readOnly}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
