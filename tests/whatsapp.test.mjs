// Testes leves do bot (sem dependências): `npm test` ou `node --test tests/`.
// O Node 22.18+ executa os .ts direto (remove os tipos), por isso os módulos testados
// não têm imports nem sintaxe exclusiva do TypeScript.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  backoffSeconds,
  isGroupId,
  isQuietHour,
  maskPhone,
  parseQuietHours,
  phoneCandidates,
  randomDelaySeconds,
  remainingQuota,
  typingSeconds,
} from "../src/lib/whatsapp/rules.ts";
import { parseGroupCommand, parseGroupTrigger, parseMenuChoice } from "../src/lib/whatsapp/menu.ts";

const TZ = "America/Sao_Paulo"; // UTC-3, sem horário de verão
const at = (isoUtc) => new Date(isoUtc);

test("parseQuietHours", () => {
  assert.deepEqual(parseQuietHours("22-7"), { start: 22, end: 7 });
  assert.deepEqual(parseQuietHours(" 1 - 6 "), { start: 1, end: 6 });
  assert.equal(parseQuietHours(""), null);
  assert.equal(parseQuietHours("off"), null);
  assert.equal(parseQuietHours("25-7"), null);
  assert.equal(parseQuietHours("7-7"), null);
});

test("janela de silêncio que atravessa a meia-noite (22-7, fuso da turma)", () => {
  const w = parseQuietHours("22-7");
  assert.equal(isQuietHour(at("2027-03-10T00:59:00Z"), TZ, w), false); // 21:59 local
  assert.equal(isQuietHour(at("2027-03-10T01:00:00Z"), TZ, w), true); // 22:00 local
  assert.equal(isQuietHour(at("2027-03-10T06:00:00Z"), TZ, w), true); // 03:00 local
  assert.equal(isQuietHour(at("2027-03-10T09:59:00Z"), TZ, w), true); // 06:59 local
  assert.equal(isQuietHour(at("2027-03-10T10:00:00Z"), TZ, w), false); // 07:00 local
  assert.equal(isQuietHour(at("2027-03-10T15:00:00Z"), TZ, w), false); // 12:00 local
});

test("janela no mesmo dia e sem janela", () => {
  const w = parseQuietHours("1-6");
  assert.equal(isQuietHour(at("2027-03-10T05:00:00Z"), TZ, w), true); // 02:00 local
  assert.equal(isQuietHour(at("2027-03-10T09:00:00Z"), TZ, w), false); // 06:00 local
  assert.equal(isQuietHour(at("2027-03-10T05:00:00Z"), TZ, null), false);
});

test("tetos por hora/dia", () => {
  assert.equal(remainingQuota(0, 0, 30, 150), 30);
  assert.equal(remainingQuota(29, 100, 30, 150), 1);
  assert.equal(remainingQuota(30, 100, 30, 150), 0);
  assert.equal(remainingQuota(5, 148, 30, 150), 2);
  assert.equal(remainingQuota(40, 200, 30, 150), 0); // nunca negativo
});

test("backoff, intervalo e digitando", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(backoffSeconds), [60, 300, 900, 3600, 3600, 3600]);
  assert.equal(randomDelaySeconds(3, 8, () => 0), 3);
  assert.equal(randomDelaySeconds(3, 8, () => 0.9999), 8);
  assert.equal(randomDelaySeconds(8, 3, () => 0), 3); // min/max invertidos
  for (let i = 0; i < 200; i++) {
    const d = randomDelaySeconds(3, 8);
    assert.ok(d >= 3 && d <= 8 && Number.isInteger(d));
  }
  assert.equal(typingSeconds("oi"), 1);
  assert.equal(typingSeconds("x".repeat(2000)), 5);
});

test("telefone: candidatos, máscara e grupo", () => {
  assert.deepEqual(phoneCandidates("554599998888"), ["+554599998888", "+5545999998888"]);
  assert.deepEqual(phoneCandidates("5545999998888"), ["+5545999998888", "+554599998888"]);
  assert.deepEqual(phoneCandidates("595981123456"), ["+595981123456"]);
  assert.deepEqual(phoneCandidates("123"), []);
  assert.equal(maskPhone("5545999998888"), "5545•••••••88");
  assert.ok(!maskPhone("595981123456").includes("1123"));
  assert.equal(maskPhone("120363019502650977-group"), "120363019502650977-group");
  assert.ok(isGroupId("120363019502650977-group"));
  assert.ok(isGroupId("5511999999999-1623281429-group"));
  assert.ok(!isGroupId("5511999999999"));
});

test("menu do privado", () => {
  assert.equal(parseMenuChoice("1"), "exams");
  assert.equal(parseMenuChoice(" 1. "), "exams");
  assert.equal(parseMenuChoice("Provas"), "exams");
  assert.equal(parseMenuChoice("próximas provas"), "exams");
  assert.equal(parseMenuChoice("2"), "links");
  assert.equal(parseMenuChoice("Links úteis"), "links");
  assert.equal(parseMenuChoice("3"), "delegate");
  assert.equal(parseMenuChoice("falar com o delegado"), "delegate");
  assert.equal(parseMenuChoice("0"), "menu");
  assert.equal(parseMenuChoice("Oi!"), "menu");
  assert.equal(parseMenuChoice("Bom dia"), "menu");
  assert.equal(parseMenuChoice("cancelar"), "cancel");
  assert.equal(parseMenuChoice("quando é a prova de anatomia?"), null);
  assert.equal(parseMenuChoice("10"), null);
  assert.equal(parseMenuChoice(""), null);
});

test("gatilho em grupo: só responde quando chamado", () => {
  const BOT = "595981000111";
  assert.deepEqual(parseGroupTrigger("!provas", BOT), { called: true, command: "provas" });
  assert.deepEqual(parseGroupTrigger("! 2", BOT), { called: true, command: "2" });
  assert.deepEqual(parseGroupTrigger("bot", BOT), { called: true, command: "" });
  assert.deepEqual(parseGroupTrigger("Bot, links", BOT), { called: true, command: "links" });
  assert.deepEqual(parseGroupTrigger("@595981000111 provas", BOT), { called: true, command: "provas" });
  assert.deepEqual(parseGroupTrigger("oi gente", BOT, [BOT]), { called: true, command: "oi gente" });
  assert.equal(parseGroupTrigger("!!!", BOT).called, false);
  assert.equal(parseGroupTrigger("que bot chato", BOT).called, false);
  assert.equal(parseGroupTrigger("bota o slide aí", BOT).called, false);
  assert.equal(parseGroupTrigger("botão quebrou", BOT).called, false);
  assert.equal(parseGroupTrigger("alguém sabe da prova?", BOT).called, false);
  assert.equal(parseGroupTrigger("@5511999999999 oi", BOT).called, false);
  assert.equal(parseGroupTrigger("", BOT).called, false);
});

test("comando de grupo vira opção (desconhecido → menu)", () => {
  assert.equal(parseGroupCommand("provas"), "exams");
  assert.equal(parseGroupCommand("1"), "exams");
  assert.equal(parseGroupCommand("links"), "links");
  assert.equal(parseGroupCommand("delegado"), "delegate");
  assert.equal(parseGroupCommand(""), "menu");
  assert.equal(parseGroupCommand("cancelar"), "menu");
  assert.equal(parseGroupCommand("qual a sala?"), "menu");
});
