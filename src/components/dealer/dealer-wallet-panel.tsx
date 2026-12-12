import { useEffect, useState } from "react";

import { InlineRowsSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import {
  fetchWalletSummary,
  fetchWalletTransactions,
} from "@/lib/api.functions";
import { formatDate, formatPrice } from "@/lib/format";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import type { WalletTransactionDto } from "@/services/wallet.service";

export function DealerWalletPanel() {
  const { session } = useAuth();
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<WalletTransactionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const authOpts = useAuthServerFnOptions(session);

  useEffect(() => {
    if (!session?.access_token) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void Promise.all([
      fetchWalletSummary(authOpts),
      fetchWalletTransactions(authOpts),
    ])
      .then(([wallet, transactions]) => {
        if (!cancelled) {
          setBalance(wallet.availableBalance);
          setTxs(transactions);
        }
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

  return (
    <div className="space-y-4">
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-5">
          <p className="text-xs text-muted-foreground">ยอดใช้ได้</p>
          <p className="mt-1 text-3xl font-bold text-accent">
            {formatPrice(balance)}
          </p>
        </CardContent>
      </Card>
      {txs.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีธุรกรรม</p>
      ) : (
        <div className="space-y-2">
          {txs.map((tx) => (
            <Card key={tx.id} className="border-border/60 shadow-sm">
              <CardContent className="flex items-center justify-between p-3 text-sm">
                <div>
                  <p>{tx.description ?? tx.type}</p>
                  <p className="text-muted-foreground">
                    {formatDate(tx.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <Badge variant="outline">{tx.status}</Badge>
                  <p
                    className={
                      tx.direction === "debit"
                        ? "text-destructive"
                        : "text-green-600"
                    }
                  >
                    {tx.direction === "debit" ? "-" : "+"}
                    {formatPrice(tx.amount)}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
