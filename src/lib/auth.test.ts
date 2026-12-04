import { test } from "node:test";
import assert from "node:assert/strict";
import { assertCanEditList, shouldRefreshToken, validateEditInput, validateOAuthState, generateOAuthState, safeReturnTo } from "./auth-core";

test("post-sign-in return path only allows same-origin relative paths", () => {
  assert.equal(safeReturnTo("/list"), "/list");
  assert.equal(safeReturnTo("/list?status=watching&sort=score"), "/list?status=watching&sort=score");
  assert.equal(safeReturnTo(null), null);
  assert.equal(safeReturnTo(""), null);
  assert.equal(safeReturnTo("list"), null);
  assert.equal(safeReturnTo("//evil.example"), null);
  assert.equal(safeReturnTo("/\\evil.example"), null);
  assert.equal(safeReturnTo("https://evil.example/list"), null);
  assert.equal(safeReturnTo("/list\n"), null);
});

test("OAuth state and plain PKCE verifier are generated safely", () => {
  const oauth = generateOAuthState();
  assert.match(oauth.state, /^[A-Za-z0-9_-]+$/);
  assert.match(oauth.verifier, /^[A-Za-z0-9_-]+$/);
  assert.ok(oauth.verifier.length >= 43 && oauth.verifier.length <= 128);
  assert.equal(validateOAuthState(oauth.state, oauth.state), true);
  assert.equal(validateOAuthState(oauth.state, "wrong"), false);
});

test("token refresh decision includes a near-expiry margin", () => {
  const now = new Date("2026-11-17T00:00:00Z");
  assert.equal(shouldRefreshToken(new Date(now.getTime() + 4 * 60 * 1000), now), true);
  assert.equal(shouldRefreshToken(new Date(now.getTime() + 10 * 60 * 1000), now), false);
});

test("edit input validates score and episodes", () => {
  assert.equal(validateEditInput(8, 12, 12), null);
  assert.ok(validateEditInput(-1, 12, 12));
  assert.ok(validateEditInput(11, 12, 12));
  assert.ok(validateEditInput(8, 13, 12));
  assert.equal(validateEditInput(8, 500, null), null);
});

test("write actions reject signed-out users", () => {
  assert.equal(assertCanEditList(null, "alice"), "Sign in with MyAnimeList to edit this list.");
});

test("write actions reject users editing someone else's list", () => {
  const result = assertCanEditList({ id: "session", username: "alice", displayName: "Alice" }, "bob");
  assert.equal(result, "You can only edit your own MyAnimeList list.");
});
