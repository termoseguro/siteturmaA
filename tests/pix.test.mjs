// Testes do gerador de Pix copia e cola: `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";

import { buildPixPayload, crc16, normalizePixKey, pixText } from "../src/lib/pix.ts";

test("crc16 do BR Code (vetor conhecido 123456789 → 29B1)", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("payload estático com valor tem a estrutura EMV e CRC válido", () => {
  const p = buildPixPayload({ key: "123e4567-e12b-12d1-a456-426655440000", name: "Rafael Mendonça", city: "Foz do Iguaçu", amount: 25, txid: "CESTA01" });
  assert.ok(p.startsWith("000201"));
  assert.ok(p.includes("0014br.gov.bcb.pix"));
  assert.ok(p.includes("5303986"));
  assert.ok(p.includes("540525.00"));
  assert.ok(p.includes("5802BR"));
  assert.ok(p.includes("5915RAFAEL MENDONCA"));
  assert.ok(p.includes("6013FOZ DO IGUACU"));
  assert.ok(p.includes("0507CESTA01"));
  const body = p.slice(0, -4);
  assert.ok(body.endsWith("6304"));
  assert.equal(p.slice(-4), crc16(body));
});

test("sem valor não inclui o campo 54", () => {
  const p = buildPixPayload({ key: "a@b.com", name: "X", city: "Y" });
  assert.ok(!/54\d{2}\d/.test(p.slice(p.indexOf("5303986") + 7, p.indexOf("5802BR"))));
  assert.ok(p.includes("0503***"));
});

test("normalizePixKey", () => {
  assert.equal(normalizePixKey("Fulano@Mail.com"), "fulano@mail.com");
  assert.equal(normalizePixKey("+55 (45) 99999-8888"), "+5545999998888");
  assert.equal(normalizePixKey("123.456.789-09"), "12345678909");
  assert.equal(normalizePixKey("123E4567-E12B-12D1-A456-426655440000"), "123e4567-e12b-12d1-a456-426655440000");
  assert.equal(normalizePixKey("abc"), null);
});

test("pixText remove acentos e limita", () => {
  assert.equal(pixText("São José dos Pinhais", 15), "SAO JOSE DOS PI");
});
