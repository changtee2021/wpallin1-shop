import { Link, useNavigate } from "@tanstack/react-router";
import {
  Download,
  FileText,
  RotateCcw,
  Store,
  Wallet,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { DealerIdentityCard } from "@/components/dealer/dealer-identity-card";
import { InlineRowsSkeleton } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import {
  fetchDealerDashboard,
  fetchPriceList,
  reorderFromOrder,
} from "@/lib/api.functions";
import { getOrCreateCartSessionId } from "@/lib/cart-session";
import { serializeItemIds, summaryItemIds } from "@/lib/cart-selection";
import { formatDate, formatPrice } from "@/lib/format";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";

export function DealerDashboardPanel() {
  const { session } = useAuth();
  const { refresh } = useCart();
  const navigate = useNavigate();
  const [stats, setStats] = useState<{
    tier: string;
    orderCount: number;
    totalSpent: number;
    recentOrder: {
      id: string;
      orderNumber: string;
      createdAt: string;
      grandTotal: number;
    } | null;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const authOpts = useAuthServerFnOptions(session);

  useEffect(() => {
    if (!session?.access_token) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void fetchDealerDashboard(authOpts)
      .then((data) => {
        if (!cancelled) setStats(data);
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

  async function handleReorder() {
    if (!stats?.recentOrder) return;
    setReordering(true);
    try {
      const reordered = await reorderFromOrder({
        data: {
          orderId: stats.recentOrder.id,
          sessionId: getOrCreateCartSessionId(),
        },
        ...authOpts,
      });
      await refresh();
      const ids = summaryItemIds(reordered.cart.items, {
        skus: reordered.skus,
      });
      if (!ids.length) {
        toast.error("ออเดอร์นี้ไม่มีสินค้าที่สั่งซ้ำได้");
        return;
      }
      toast.success("เพิ่มรายการลงตะกร้าแล้ว");
      void navigate({
        to: "/cart/summary",
        search: { items: serializeItemIds(ids) },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ไม่สำเร็จ");
    } finally {
      setReordering(false);
    }
  }

  async function handleDownloadPriceList() {
    setDownloading(true);
    try {
      const data = await fetchPriceList(authOpts);
      const header = ["SKU", "Name", "Category", "MOQ", "Price", "Retail"].join(
        ",",
      );
      const rows = data.rows.map((r) =>
        [
          r.sku,
          `"${r.name.replace(/"/g, '""')}"`,
          r.category ?? "",
          r.moq,
          r.price,
          r.retailPrice,
        ].join(","),
      );
      const csv = [header, ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `price-list-${data.tierName}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ดาวน์โหลดไม่สำเร็จ");
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return <InlineRowsSkeleton rows={4} />;
  }

  if (loadError || !stats) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {loadError ?? "โหลดข้อมูลไม่สำเร็จ"}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <DealerIdentityCard compact />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="ระดับ" value={stats.tier || "dealer"} />
        <StatCard label="ออเดอร์" value={String(stats.orderCount)} />
        <StatCard
          label="ยอดซื้อสะสม"
          value={formatPrice(stats.totalSpent)}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button asChild className="h-11">
          <Link to="/order">
            <Zap className="mr-1.5 size-4" />
            สั่งเลย
          </Link>
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={reordering || !stats.recentOrder}
          onClick={() => void handleReorder()}
        >
          <RotateCcw className="mr-1.5 size-4" />
          {reordering ? "กำลังเพิ่ม..." : "สั่งซ้ำล่าสุด"}
        </Button>
        <Button variant="outline" className="h-11" asChild>
          <Link to="/account" search={{ tab: "partner", partner: "catalog" }}>
            <Store className="mr-1.5 size-4" />
            แคตตาล็อก
          </Link>
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={downloading}
          onClick={() => void handleDownloadPriceList()}
        >
          <Download className="mr-1.5 size-4" />
          {downloading ? "กำลังสร้าง..." : "Price list"}
        </Button>
      </div>

      {stats.recentOrder ? (
        <Card className="border-border/60 shadow-sm">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs text-muted-foreground">ออเดอร์ล่าสุด</p>
              <p className="font-semibold">{stats.recentOrder.orderNumber}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(stats.recentOrder.createdAt)} ·{" "}
                {formatPrice(stats.recentOrder.grandTotal)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/account/orders/$orderId"
                  params={{ orderId: stats.recentOrder.id }}
                >
                  ดูรายละเอียด
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/account"
                  search={{ tab: "partner", partner: "quotes" }}
                >
                  <FileText className="mr-1 size-3.5" />
                  ใบเสนอ
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/account"
                  search={{ tab: "partner", partner: "wallet" }}
                >
                  <Wallet className="mr-1 size-3.5" />
                  กระเป๋า
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <Card className={`border-border/60 shadow-sm ${className ?? ""}`}>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 truncate text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
