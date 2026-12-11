const ORDERING_PREFIXES = [
  "/shop",
  "/order",
  "/cart",
  "/checkout",
  "/compare",
  "/dealer",
  "/account",
  "/chat",
];

/** Shop, cart, account and chat. Brand/portfolio pages stay on the other header. */
export function isOrderingSite(pathname: string) {
  return ORDERING_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
