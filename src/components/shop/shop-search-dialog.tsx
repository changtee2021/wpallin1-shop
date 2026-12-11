import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { searchOrderProducts } from "@/lib/api.functions";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

type Hit = {
  id: string;
  slug?: string;
  sku: string;
  name: string;
  price: number;
  imageUrl: string | null;
};

function priceLabel(price: number) {
  if (price <= 0) return "สอบถามราคา";
  return `฿${price.toLocaleString()}`;
}

export function ShopSearchDialog({ className }: { className?: string }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { session } = useAuth();
  const authOpts = useAuthServerFnOptions(session);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const requestId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    setQuery("");
    setHits([]);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  const pathRef = useRef(pathname);
  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    setOpen(false);
    setQuery("");
    setHits([]);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        setQuery("");
        setHits([]);
        window.setTimeout(() => triggerRef.current?.focus(), 0);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const term = query.trim();
    const id = requestId.current + 1;
    requestId.current = id;
    if (term.length < 1) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(() => {
      void searchOrderProducts({ data: { q: term, limit: 8 }, ...authOpts })
        .then((rows) => {
          if (requestId.current === id) setHits(rows);
        })
        .catch(() => {
          if (requestId.current === id) setHits([]);
        })
        .finally(() => {
          if (requestId.current === id) setSearching(false);
        });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, authOpts]);

  function openAll() {
    const term = query.trim();
    close();
    void navigate({
      to: "/shop",
      search: term ? { search: term } : {},
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const first = hits.find((hit) => hit.slug);
    if (first?.slug) {
      close();
      void navigate({ to: "/shop/$slug", params: { slug: first.slug } });
      return;
    }
    openAll();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="ค้นหาสินค้า"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/10 active:bg-white/15",
          className,
        )}
      >
        <Search className="size-5" aria-hidden />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/45 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] backdrop-blur-sm"
          onClick={close}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="ค้นหาสินค้า"
            className="w-full max-w-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={close}
                aria-label="ปิดการค้นหา"
                className="inline-flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl bg-white text-foreground shadow-2xl">
              <form onSubmit={onSubmit} className="flex items-center gap-1 border-b px-2">
                <Search className="ml-2 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="ค้นหาสินค้า ชื่อ หรือ SKU"
                  aria-label="คำค้นหา"
                  enterKeyHint="search"
                  className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
                />
                {query.trim() ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                    aria-label="ล้างคำค้นหา"
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                ) : null}
              </form>
              <div className="max-h-[60vh] overflow-y-auto p-2">
                {query.trim() === "" ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    พิมพ์ชื่อสินค้าหรือ SKU
                  </p>
                ) : searching && hits.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">กำลังค้นหา</p>
                ) : hits.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    ไม่พบ “{query.trim()}”
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {hits.map((hit) => {
                      const body = (
                        <>
                          <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                            {hit.imageUrl ? (
                              <img src={hit.imageUrl} alt="" className="size-full object-cover" />
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{hit.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {hit.sku} · {priceLabel(hit.price)}
                            </span>
                          </span>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        </>
                      );
                      return (
                        <li key={hit.id}>
                          {hit.slug ? (
                            <Link
                              to="/shop/$slug"
                              params={{ slug: hit.slug }}
                              onClick={close}
                              className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 hover:bg-muted"
                            >
                              {body}
                            </Link>
                          ) : (
                            <div className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2">
                              {body}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {query.trim() && hits.length > 0 ? (
                  <button
                    type="button"
                    onClick={openAll}
                    className="mt-1 flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-primary"
                  >
                    ดูผลทั้งหมด
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
