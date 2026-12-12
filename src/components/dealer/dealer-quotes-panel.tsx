import { useEffect, useState } from "react";

import { InlineRowsSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { fetchUserQuotations, respondQuotation } from "@/lib/api.functions";
import { formatDate, formatPrice } from "@/lib/format";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import type { QuotationDto } from "@/types/api/quotations";

export function DealerQuotesPanel() {
  const { session } = useAuth();
  const [quotes, setQuotes] = useState<QuotationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const authOpts = useAuthServerFnOptions(session);

  useEffect(() => {
    if (!session?.access_token) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void fetchUserQuotations(authOpts)
      .then((data) => {
        if (!cancelled) setQuotes(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authOpts, session?.access_token]);

  if (loading) return <InlineRowsSkeleton rows={4} />;
  if (loadError) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {loadError}
      </div>
    );
  }

  if (!quotes.length) {
    return <p className="text-sm text-muted-foreground">ยังไม่มีใบเสนอราคา</p>;
  }

  return (
    <div className="space-y-3">
      {quotes.map((q) => (
        <Card key={q.id} className="border-border/60 shadow-sm">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="font-semibold">{q.quotationNumber}</p>
              <p className="text-xl font-bold">{formatPrice(q.grandTotal)}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(q.createdAt)}
              </p>
            </div>
            <Badge variant="secondary">{q.status}</Badge>
            {q.status === "sent" ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    void respondQuotation({
                      data: { quotationId: q.id, accept: true },
                      ...authOpts,
                    }).then(() => fetchUserQuotations(authOpts).then(setQuotes))
                  }
                >
                  ยอมรับ
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void respondQuotation({
                      data: { quotationId: q.id, accept: false },
                      ...authOpts,
                    }).then(() => fetchUserQuotations(authOpts).then(setQuotes))
                  }
                >
                  ปฏิเสธ
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
