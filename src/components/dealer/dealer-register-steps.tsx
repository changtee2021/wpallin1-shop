import { cn } from "@/lib/utils";

type Step = "account" | "form" | "review";

const steps: { id: Step; label: string }[] = [
  { id: "form", label: "กรอกใบสมัคร" },
  { id: "review", label: "แอดมินเปิดบัญชี" },
  { id: "account", label: "รับรหัสแล้วเข้าสู่ระบบ" },
];

export function DealerRegisterSteps({ current }: { current: Step }) {
  const currentIndex = steps.findIndex((s) => s.id === current);

  return (
    <>
      {/* Mobile: single-row horizontal circle stepper */}
      <ol className="mb-6 flex items-start justify-between px-2 sm:hidden">
        {steps.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step.id}
              className="relative flex flex-1 flex-col items-center text-center"
            >
              {index > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-4 right-1/2 -z-10 h-0.5 w-full",
                    index <= currentIndex ? "bg-primary" : "bg-border",
                  )}
                />
              ) : null}
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                  done && "border-primary bg-primary text-primary-foreground",
                  active &&
                    "border-primary bg-background text-primary shadow-xs",
                  !done &&
                    !active &&
                    "border-border bg-background text-muted-foreground",
                )}
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  "mt-1.5 px-1 text-[11px] leading-tight",
                  active
                    ? "font-semibold text-primary"
                    : done
                      ? "font-medium text-primary/80"
                      : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Desktop: original 3-column step cards */}
      <ol className="mb-8 hidden gap-3 sm:grid sm:grid-cols-3">
        {steps.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step.id}
              className={cn(
                "rounded-xl border px-3 py-3 text-center text-xs transition-colors",
                done && "border-primary/30 bg-primary/5 text-primary",
                active &&
                  "border-primary bg-primary/10 font-semibold text-primary",
                !done && !active && "bg-muted/30 text-muted-foreground",
              )}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wide opacity-70">
                ขั้นที่ {index + 1}
              </span>
              <span className="mt-0.5 block">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
