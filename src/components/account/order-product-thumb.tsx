import { ImageIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

export function OrderProductThumb({
  imageUrl,
  alt,
  className,
}: {
  imageUrl: string | null | undefined;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const show = Boolean(imageUrl) && !failed;

  return (
    <span
      className={cn(
        "inline-flex size-16 shrink-0 overflow-hidden rounded-md border bg-muted",
        className,
      )}
    >
      {show ? (
        <img
          src={imageUrl ?? ""}
          alt={alt}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex size-full items-center justify-center text-muted-foreground">
          <ImageIcon className="size-5" aria-hidden />
        </span>
      )}
    </span>
  );
}
