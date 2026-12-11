import assert from "node:assert/strict";
import { test } from "node:test";

import {
  googleOAuthRedirectTo,
  isAllowedShopCallback,
  shopAuthCallbackUrl,
} from "./oauth-redirect.ts";

test("shopAuthCallbackUrl strips trailing slash", () => {
  assert.equal(
    shopAuthCallbackUrl("https://www.wpallin1.com/"),
    "https://www.wpallin1.com/auth/callback",
  );
});

test("isAllowedShopCallback accepts production shop hosts", () => {
  assert.equal(
    isAllowedShopCallback("https://www.wpallin1.com/auth/callback"),
    true,
  );
  assert.equal(
    isAllowedShopCallback("https://wpallin1-shop.vercel.app/auth/callback"),
    true,
  );
  assert.equal(
    isAllowedShopCallback("https://wpgroup-portal.vercel.app/auth/callback"),
    false,
  );
  assert.equal(isAllowedShopCallback("https://evil.example/auth/callback"), false);
});

test("googleOAuthRedirectTo uses portal handoff in production", () => {
  const url = googleOAuthRedirectTo("https://www.wpallin1.com");
  assert.match(url, /wpgroup-portal\.vercel\.app\/auth\/handoff/);
  assert.match(url, /www\.wpallin1\.com%2Fauth%2Fcallback/);
});

test("googleOAuthRedirectTo stays on localhost in dev", () => {
  assert.equal(
    googleOAuthRedirectTo("http://localhost:8080"),
    "http://localhost:8080/auth/callback",
  );
});
