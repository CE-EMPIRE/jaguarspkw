import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SUPABASE_ROOT_CA_PEM, SUPABASE_ROOT_CA_SHA256 } from "./supabase-ca.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function sha256Fingerprint(pem) {
  const cert = new X509Certificate(pem);
  return createHash("sha256").update(cert.raw).digest("hex").toUpperCase();
}

test("bundled Supabase Root 2021 CA matches the official fingerprint", () => {
  const filePem = readFileSync(join(root, "certs/prod-ca-2021.crt"), "utf8");
  assert.equal(filePem.trim(), SUPABASE_ROOT_CA_PEM.trim());
  assert.equal(sha256Fingerprint(filePem), SUPABASE_ROOT_CA_SHA256);
  const cert = new X509Certificate(filePem);
  assert.match(cert.subject, /CN=Supabase Root 2021 CA/);
  assert.equal(cert.issuer, cert.subject);
});
