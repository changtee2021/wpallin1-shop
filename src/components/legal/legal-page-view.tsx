import { Link } from "@tanstack/react-router";
import { Cookie, Mail, ShieldCheck } from "lucide-react";

import { SectionHeading } from "@/components/brand/section-heading";
import { openCookieSettings } from "@/components/cookie-consent";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getLegalPage } from "@/lib/legal-content";
import { siteConfig } from "@/lib/site-config";
import { useT } from "@/i18n";
import type { Locale } from "@/i18n/types";

type LegalPageProps = {
  page: "terms" | "privacy" | "cookies";
};

const LEGAL_TABS: Array<{
  id: "terms" | "privacy" | "cookies";
  to: "/terms" | "/privacy" | "/cookies";
  labelTh: string;
  labelEn: string;
}> = [
  {
    id: "terms",
    to: "/terms",
    labelTh: "เงื่อนไขการใช้บริการ",
    labelEn: "Terms of Service",
  },
  {
    id: "privacy",
    to: "/privacy",
    labelTh: "นโยบายความเป็นส่วนตัว (PDPA)",
    labelEn: "Privacy Policy (PDPA)",
  },
  {
    id: "cookies",
    to: "/cookies",
    labelTh: "นโยบายคุกกี้",
    labelEn: "Cookie Policy",
  },
];

export function LegalPageView({ page }: LegalPageProps) {
  const { locale, t } = useT();
  const isTh = locale === "th";
  const content = getLegalPage(page, locale as Locale);

  return (
    <>
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 pt-14 pb-10 sm:px-6 lg:px-8 lg:pt-20">
          <SectionHeading
            as="h1"
            kicker="Legal"
            title={content.title}
            description={content.lastUpdated}
          />
          <div className="mt-6 flex flex-wrap gap-2">
            {LEGAL_TABS.map((tab) => (
              <Link
                key={tab.id}
                to={tab.to}
                className={
                  tab.id === page
                    ? "rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                    : "rounded-full border bg-background px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {isTh ? tab.labelTh : tab.labelEn}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-20 lg:px-8 lg:py-16">
        <nav aria-label={content.title} className="hidden lg:block">
          <ol className="sticky top-28 space-y-1">
            {content.sections.map((section, index) => (
              <li key={section.title}>
                <a
                  href={`#legal-${index + 1}`}
                  className="flex min-h-11 items-center gap-3 text-sm text-muted-foreground hover:text-primary"
                >
                  <span className="brand-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="line-clamp-1">{section.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="max-w-3xl space-y-10">
          {content.sections.map((section, index) => (
            <section
              key={section.title}
              id={`legal-${index + 1}`}
              className="scroll-mt-28"
            >
              <h2 className="text-xl font-semibold">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 40)}
                  className="mt-3 text-base leading-7 text-muted-foreground"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}

          {page === "cookies" && (
            <Card className="border-border/60 bg-muted/20">
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <Cookie className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div className="text-sm">
                    <p className="font-medium text-foreground">
                      {isTh
                        ? "จัดการการตั้งค่าคุกกี้ของคุณ"
                        : "Manage your cookie preferences"}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {isTh
                        ? "เปลี่ยนการยินยอมระหว่างคุกกี้ที่จำเป็นเท่านั้น หรือยอมรับทั้งหมดได้ทุกเมื่อ"
                        : "Switch between essential-only or accept-all cookies at any time."}
                    </p>
                  </div>
                </div>
                <Button variant="outline" onClick={openCookieSettings}>
                  {isTh ? "ตั้งค่าคุกกี้" : "Cookie settings"}
                </Button>
              </CardContent>
            </Card>
          )}

          {page === "privacy" && (
            <Card className="border-border/60 bg-muted/20">
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div className="text-sm">
                    <p className="font-medium text-foreground">
                      {isTh
                        ? "ยื่นคำร้องขอใช้สิทธิเจ้าของข้อมูล (PDPA)"
                        : "Exercise your PDPA data rights"}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {isTh
                        ? "ขอเข้าถึง แก้ไข โอนย้าย ถอนความยินยอม หรือขอลบบัญชีและข้อมูลส่วนบุคคล"
                        : "Request access, correction, portability, consent withdrawal, or account deletion."}
                    </p>
                  </div>
                </div>
                <Button variant="outline" asChild>
                  <a
                    href={`mailto:${siteConfig.emailTo}?subject=${encodeURIComponent(
                      "คำร้องขอใช้สิทธิ PDPA - WP ALL",
                    )}`}
                  >
                    <Mail className="mr-2 size-4" />
                    {isTh ? "ติดต่อ DPO ทางอีเมล" : "Email DPO"}
                  </a>
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-8 text-sm text-muted-foreground">
            <Link
              to="/contact"
              className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("nav.contact")}
            </Link>
            <div className="flex flex-wrap gap-4">
              {LEGAL_TABS.filter((tab) => tab.id !== page).map((tab) => (
                <Link
                  key={tab.id}
                  to={tab.to}
                  className="hover:text-foreground hover:underline"
                >
                  {isTh ? tab.labelTh : tab.labelEn}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
