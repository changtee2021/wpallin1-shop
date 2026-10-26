export type Country = { code: string; th: string; en: string };

/** Countries a partner is likely to come from. Thailand and nearby countries stay first. */
export const COUNTRIES: Country[] = [
  { code: "TH", th: "ไทย", en: "Thailand" },
  { code: "MM", th: "เมียนม่า", en: "Myanmar" },
  { code: "LA", th: "ลาว", en: "Laos" },
  { code: "KH", th: "กัมพูชา", en: "Cambodia" },
  { code: "VN", th: "เวียดนาม", en: "Vietnam" },
  { code: "MY", th: "มาเลเซีย", en: "Malaysia" },
  { code: "SG", th: "สิงคโปร์", en: "Singapore" },
  { code: "ID", th: "อินโดนีเซีย", en: "Indonesia" },
  { code: "PH", th: "ฟิลิปปินส์", en: "Philippines" },
  { code: "BN", th: "บรูไน", en: "Brunei" },
  { code: "CN", th: "จีน", en: "China" },
  { code: "HK", th: "ฮ่องกง", en: "Hong Kong" },
  { code: "TW", th: "ไต้หวัน", en: "Taiwan" },
  { code: "JP", th: "ญี่ปุ่น", en: "Japan" },
  { code: "KR", th: "เกาหลีใต้", en: "South Korea" },
  { code: "IN", th: "อินเดีย", en: "India" },
  { code: "BD", th: "บังกลาเทศ", en: "Bangladesh" },
  { code: "NP", th: "เนปาล", en: "Nepal" },
  { code: "LK", th: "ศรีลังกา", en: "Sri Lanka" },
  { code: "PK", th: "ปากีสถาน", en: "Pakistan" },
  { code: "AU", th: "ออสเตรเลีย", en: "Australia" },
  { code: "NZ", th: "นิวซีแลนด์", en: "New Zealand" },
  { code: "US", th: "สหรัฐอเมริกา", en: "United States" },
  { code: "CA", th: "แคนาดา", en: "Canada" },
  { code: "GB", th: "สหราชอาณาจักร", en: "United Kingdom" },
  { code: "DE", th: "เยอรมนี", en: "Germany" },
  { code: "FR", th: "ฝรั่งเศส", en: "France" },
  { code: "IT", th: "อิตาลี", en: "Italy" },
  { code: "ES", th: "สเปน", en: "Spain" },
  { code: "NL", th: "เนเธอร์แลนด์", en: "Netherlands" },
  { code: "CH", th: "สวิตเซอร์แลนด์", en: "Switzerland" },
  { code: "SE", th: "สวีเดน", en: "Sweden" },
  { code: "RU", th: "รัสเซีย", en: "Russia" },
  { code: "AE", th: "สหรัฐอาหรับเอมิเรตส์", en: "United Arab Emirates" },
  { code: "SA", th: "ซาอุดีอาระเบีย", en: "Saudi Arabia" },
  { code: "QA", th: "กาตาร์", en: "Qatar" },
  { code: "TR", th: "ตุรกี", en: "Turkey" },
  { code: "ZA", th: "แอฟริกาใต้", en: "South Africa" },
  { code: "BR", th: "บราซิล", en: "Brazil" },
  { code: "MX", th: "เม็กซิโก", en: "Mexico" },
];

export function countryName(code: string, locale: string): string {
  const found = COUNTRIES.find((item) => item.code === code);
  if (!found) return code;
  return locale === "th" ? found.th : found.en;
}

/** Shown first in nationality and address pickers, in this order. */
const PINNED_COUNTRY_CODES = ["TH", "LA", "VN", "CN", "MM"] as const;

export function countriesForLocale(locale: string): Country[] {
  const pinned = PINNED_COUNTRY_CODES.flatMap((code) => {
    const found = COUNTRIES.find((item) => item.code === code);
    return found ? [found] : [];
  });
  const pinnedCodes = new Set<string>(PINNED_COUNTRY_CODES);
  const rest = COUNTRIES.filter((item) => !pinnedCodes.has(item.code));
  rest.sort((a, b) =>
    (locale === "th" ? a.th : a.en).localeCompare(
      locale === "th" ? b.th : b.en,
      locale === "th" ? "th" : "en",
    ),
  );
  return [...pinned, ...rest];
}
