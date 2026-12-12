import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

export const PARTNER_SECTIONS = [
  { id: "overview", label: "ภาพรวม" },
  { id: "catalog", label: "แคตตาล็อก" },
  { id: "wallet", label: "กระเป๋า" },
  { id: "quotes", label: "ใบเสนอราคา" },
] as const;

export type PartnerSectionId = (typeof PARTNER_SECTIONS)[number]["id"];

type PartnerAccountNavProps = {
  activeSection: PartnerSectionId;
  className?: string;
};

export function PartnerAccountNav({
  activeSection,
  className,
}: PartnerAccountNavProps) {
  return (
    <nav
      className={cn(
        "flex gap-1 overflow-x-auto border-b [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {PARTNER_SECTIONS.map((section) => {
        const active = activeSection === section.id;
        return (
          <Link
            key={section.id}
            to="/account"
            search={{ tab: "partner", partner: section.id }}
            preload={false}
            className={cn(
              "relative shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors",
              active
                ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
