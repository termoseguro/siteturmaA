// Testes do leitor de extrato (CSV/OFX) e do casamento de pagamentos: `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";

import { candidatesFor, expectedAmount, parseAmount, parseDate, parseStatement } from "../src/lib/statement.ts";

test("valores em formato brasileiro, americano e com C/D", () => {
  assert.equal(parseAmount("1.234,56"), 1234.56);
  assert.equal(parseAmount("-1,234.56"), -1234.56);
  assert.equal(parseAmount("R$ 50,37"), 50.37);
  assert.equal(parseAmount("(50,00)"), -50);
  assert.equal(parseAmount("50,00 D"), -50);
  assert.equal(parseAmount("150.000"), 150000);
  assert.equal(parseAmount(""), null);
});

test("datas comuns de extrato", () => {
  assert.equal(parseDate("14/12/2026"), "2026-12-14");
  assert.equal(parseDate("14-12-26"), "2026-12-14");
  assert.equal(parseDate("2026-12-14T10:00"), "2026-12-14");
  assert.equal(parseDate("20261214120000[-3:BRT]"), "2026-12-14");
  assert.equal(parseDate("ontem"), null);
});

test("CSV com cabeçalho, ponto e vírgula e linhas de saldo", () => {
  const csv = [
    "Extrato conta corrente",
    "Data;Histórico;Valor;Saldo",
    "10/12/2026;PIX RECEBIDO - ANA SOUZA;50,37;1.050,37",
    "10/12/2026;SALDO DO DIA;;1.050,37",
    "11/12/2026;PIX ENVIADO - FLORICULTURA;-120,00;930,37",
  ].join("\n");
  const r = parseStatement(csv);
  assert.equal(r.format, "csv");
  assert.equal(r.lines.length, 2);
  assert.deepEqual(r.lines[0].amount, 50.37);
  assert.equal(r.lines[0].description, "PIX RECEBIDO - ANA SOUZA");
  assert.equal(r.lines[1].amount, -120);
  assert.equal(r.skipped, 1);
});

test("CSV com colunas de crédito e débito separadas", () => {
  const csv = 'date,description,credit,debit\n2026-12-10,"Pix Bia, turma",25.02,\n2026-12-11,Bolo,,80.00';
  const r = parseStatement(csv);
  assert.deepEqual(r.lines.map((l) => l.amount), [25.02, -80]);
  assert.equal(r.lines[0].description, "Pix Bia, turma");
});

test("linhas idênticas no mesmo dia viram chaves diferentes (e estáveis)", () => {
  const csv = "Data;Descrição;Valor\n10/12/2026;PIX;50,00\n10/12/2026;PIX;50,00";
  const a = parseStatement(csv).lines.map((l) => l.key);
  const b = parseStatement(csv).lines.map((l) => l.key);
  assert.notEqual(a[0], a[1]);
  assert.deepEqual(a, b);
});

test("OFX usa FITID, NAME e MEMO", () => {
  const ofx = `OFXHEADER:100\n<OFX><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261210120000[-3:BRT]<TRNAMT>50.37<FITID>abc1<NAME>ANA SOUZA<MEMO>Pix recebido</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261211<TRNAMT>-120.00<FITID>abc2<MEMO>Floricultura</STMTTRN>
</BANKTRANLIST></OFX>`;
  const r = parseStatement(ofx);
  assert.equal(r.format, "ofx");
  assert.equal(r.lines.length, 2);
  assert.equal(r.lines[0].postedOn, "2026-12-10");
  assert.equal(r.lines[0].description, "ANA SOUZA · Pix recebido");
  assert.ok(r.lines[0].key.includes("abc1"));
});

test("centavo único identifica quem pagou", () => {
  const fund = { amount_per_person: 50, unique_cents: true, currency: "BRL" };
  assert.equal(expectedAmount(fund, 37), 50.37);
  assert.equal(expectedAmount({ ...fund, unique_cents: false }, 37), 50);
  assert.equal(expectedAmount({ ...fund, currency: "PYG" }, 37), 50);
  const all = [
    { fundId: "f", fundTitle: "Cesta", studentId: "a", studentName: "Ana Souza", expected: 50.37, fundCreatedAt: "2026-12-01T00:00:00Z" },
    { fundId: "f", fundTitle: "Cesta", studentId: "b", studentName: "Bia Lima", expected: 50.02, fundCreatedAt: "2026-12-01T00:00:00Z" },
  ];
  const line = { amount: 50.37, postedOn: "2026-12-10", description: "PIX RECEBIDO ANA SOUZA" };
  assert.deepEqual(candidatesFor(line, all).map((c) => c.studentId), ["a"]);
  assert.equal(candidatesFor({ ...line, postedOn: "2026-11-30" }, all).length, 0);
  assert.equal(candidatesFor({ ...line, amount: -50.37 }, all).length, 0);
});
