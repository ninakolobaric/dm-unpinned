import test from "node:test";
import assert from "node:assert/strict";
import {
  usernameError,
  passwordError,
  safeNext,
  scanToken,
} from "./validation.js";
test("usernames accept the agreed alphabet and reject ambiguous identifiers", () => {
  for (const value of ["sasha_123", "Maca", "a".repeat(30)])
    assert.equal(usernameError(value), "");
  for (const value of [
    "ab",
    "a".repeat(31),
    "name@email.com",
    "<script>",
    "user name",
    "маца",
  ])
    assert.ok(usernameError(value));
});
test("password boundary counts UTF-8 bytes consistently with BCrypt backend", () => {
  assert.equal(passwordError("x".repeat(72)), "");
  assert.ok(passwordError("x".repeat(73)));
  assert.ok(passwordError("x".repeat(9)));
  assert.ok(passwordError("🐈".repeat(20)));
});
test("post-login destination stays in the QR flow", () => {
  assert.equal(safeNext("/scan/abc-123"), "/scan/abc-123");
  for (const value of [
    "https://other.example",
    "//other.example",
    "/settings",
    null,
  ])
    assert.equal(safeNext(value), "/");
});
test("QR content is reduced to a scan token and never to a foreign address", () => {
  for (const value of [
    "https://unpinned.example/scan/abc-123",
    "http://localhost:5173/scan/abc-123",
    " /scan/abc-123 ",
  ])
    assert.equal(scanToken(value), "abc-123");
  for (const value of [
    "https://other.example/login",
    "WIFI:T:WPA;S:kafic;;",
    "/scan/<script>",
    "",
  ])
    assert.equal(scanToken(value), null);
});
