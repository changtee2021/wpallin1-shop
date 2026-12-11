import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/use-auth";
import { quoteCustomProduct } from "@/lib/api.functions";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import type { SelectedProductOptions } from "@/domain/product-options";

export function useWscCustomQuote(input: {
  enabled: boolean;
  productId: string;
  qty: number;
  selected: SelectedProductOptions;
}) {
  const { session, user } = useAuth();
  const authOpts = useAuthServerFnOptions(session);
  const [state, setState] = useState({
    lineTotal: null as number | null,
    billableQty: null as number | null,
    loading: false,
    error: null as string | null,
  });
  const selectedKey = JSON.stringify(input.selected);

  useEffect(() => {
    if (!input.enabled || !user) {
      setState({ lineTotal: null, billableQty: null, loading: false, error: null });
      return;
    }
    const width = Number(input.selected.width_mm || input.selected.order_width_cm);
    const height = Number(input.selected.height_mm || input.selected.order_height_cm);
    if (!(width > 0) || !(height > 0)) {
      setState({ lineTotal: null, billableQty: null, loading: false, error: null });
      return;
    }
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    const timer = window.setTimeout(() => {
      void quoteCustomProduct({
        data: {
          productId: input.productId,
          qty: input.qty,
          selected: input.selected,
        },
        ...authOpts,
      })
        .then((quote) => {
          if (cancelled) return;
          setState({
            lineTotal: quote.lineTotal,
            billableQty: quote.billableQty,
            loading: false,
            error: null,
          });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setState({
            lineTotal: null,
            billableQty: null,
            loading: false,
            error: err instanceof Error ? err.message : "คิดราคาไม่สำเร็จ",
          });
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authOpts, input.enabled, input.productId, input.qty, input.selected, selectedKey, user]);

  return state;
}
