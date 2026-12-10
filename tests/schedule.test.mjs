// Testes leves de horários e faltômetro (sem dependências): `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  absenceStatus,
  classUnits,
  estimateTotalClasses,
  matchGroup,
  maxAbsences,
  nowAndNext,
  parseScheduleImport,
  parseScheduleLine,
  parseTimeRange,
  parseWeekday,
  resolveSchedule,
} from "../src/lib/schedule/rules.ts";

test("parseWeekday", () => {
  assert.equal(parseWeekday("seg"), 1);
  assert.equal(parseWeekday("Segunda-feira"), 1);
  assert.equal(parseWeekday("TER"), 2);
  assert.equal(parseWeekday("sáb"), 6);
  assert.equal(parseWeekday("Sábado"), 6);
  assert.equal(parseWeekday("2ª"), 1);
  assert.equal(parseWeekday("dom"), 0);
  assert.equal(parseWeekday("xyz"), null);
});

test("parseTimeRange", () => {
  assert.deepEqual(parseTimeRange("08:00-10:00"), { start: "08:00", end: "10:00" });
  assert.deepEqual(parseTimeRange("8h-10h"), { start: "08:00", end: "10:00" });
  assert.deepEqual(parseTimeRange("8:00 às 9:40"), { start: "08:00", end: "09:40" });
  assert.deepEqual(parseTimeRange("14:00 – 17:30"), { start: "14:00", end: "17:30" });
  assert.equal(parseTimeRange("10:00-08:00"), null);
  assert.equal(parseTimeRange("25:00-26:00"), null);
  assert.equal(parseTimeRange("manhã"), null);
});

test("classUnits conta horas-aula", () => {
  assert.equal(classUnits("08:00", "10:00"), 2);
  assert.equal(classUnits("08:00", "09:40"), 2);
  assert.equal(classUnits("08:00", "08:50"), 1);
  assert.equal(classUnits("14:00", "17:00"), 3);
});

test("parseScheduleLine", () => {
  const ok = parseScheduleLine("seg; 08:00-10:00; Anatomia; Sala 3; G1", 1);
  assert.equal(ok.ok, true);
  assert.equal(ok.weekday, 1);
  assert.equal(ok.subject, "Anatomia");
  assert.equal(ok.room, "Sala 3");
  assert.equal(ok.group, "G1");

  const tab = parseScheduleLine("qua\t14:00-16:00\tFisiologia", 2);
  assert.equal(tab.ok, true);
  assert.equal(tab.room, null);
  assert.equal(tab.group, "");

  assert.equal(parseScheduleLine("# comentário", 3), null);
  assert.equal(parseScheduleLine("   ", 4), null);
  assert.equal(parseScheduleLine("seg; 08:00-10:00", 5).ok, false);
  assert.equal(parseScheduleLine("xyz; 08:00-10:00; Anatomia", 6).ok, false);
  assert.equal(parseScheduleLine("seg; 10-08; Anatomia", 7).ok, false);
});

test("matchGroup", () => {
  const groups = [
    { id: "a", name: "Grupo 1" },
    { id: "b", name: "Grupo 2" },
    { id: "c", name: "Turma B" },
  ];
  assert.equal(matchGroup("G1", groups)?.id, "a");
  assert.equal(matchGroup("grupo 2", groups)?.id, "b");
  assert.equal(matchGroup("2", groups)?.id, "b");
  assert.equal(matchGroup("turma b", groups)?.id, "c");
  assert.equal(matchGroup("G9", groups), null);
});

test("resolveSchedule liga matérias e grupos", () => {
  const lines = parseScheduleImport(
    ["seg; 08:00-10:00; anatomia; Sala 3", "ter; 14:00-17:00; Histologia; Lab; G2", "qua; 08:00-10:00; Fisio; ; G7"].join("\n"),
  );
  const out = resolveSchedule(lines, [{ id: "s1", name: "Anatomia" }], [{ id: "g2", name: "Grupo 2" }]);
  assert.equal(out[0].ok && out[0].subjectId, "s1");
  assert.equal(out[0].ok && out[0].subjectName, "Anatomia");
  assert.equal(out[0].ok && out[0].groupId, null);
  assert.equal(out[1].ok && out[1].subjectId, null); // matéria nova
  assert.equal(out[1].ok && out[1].groupId, "g2");
  assert.equal(out[2].ok, false); // grupo inexistente
});

test("faltômetro: limite e estados", () => {
  assert.equal(maxAbsences(60, 25), 15);
  assert.equal(maxAbsences(30, 25), 7);
  assert.equal(absenceStatus(0, 15).state, "ok");
  assert.equal(absenceStatus(11, 15).state, "ok");
  assert.equal(absenceStatus(12, 15).state, "atencao"); // 80%
  assert.equal(absenceStatus(15, 15).state, "atencao"); // no limite
  assert.equal(absenceStatus(15, 15).remaining, 0);
  assert.equal(absenceStatus(16, 15).state, "estourou");
  assert.equal(absenceStatus(16, 15).remaining, -1);
  assert.equal(absenceStatus(0, 0).state, "ok");
  assert.equal(absenceStatus(1, 0).state, "estourou");
});

test("nowAndNext", () => {
  const slots = [
    { id: "a", weekday: 1, start: "08:00", end: "10:00" },
    { id: "b", weekday: 1, start: "14:00", end: "16:00" },
    { id: "c", weekday: 3, start: "08:00", end: "10:00" },
  ];
  let r = nowAndNext(slots, 1, "09:00");
  assert.equal(r.current?.id, "a");
  assert.equal(r.next?.slot.id, "b");
  assert.equal(r.next?.dayOffset, 0);

  r = nowAndNext(slots, 1, "16:30");
  assert.equal(r.current, null);
  assert.equal(r.next?.slot.id, "c");
  assert.equal(r.next?.dayOffset, 2);

  r = nowAndNext(slots, 4, "07:00"); // quinta → próxima é segunda
  assert.equal(r.next?.slot.id, "a");
  assert.equal(r.next?.dayOffset, 4);

  r = nowAndNext([{ id: "x", weekday: 2, start: "08:00", end: "10:00" }], 2, "11:00");
  assert.equal(r.next?.slot.id, "x");
  assert.equal(r.next?.dayOffset, 7);

  assert.deepEqual(nowAndNext([], 1, "08:00"), { current: null, next: null });
});

test("estimateTotalClasses", () => {
  assert.equal(estimateTotalClasses(4, 140), 80);
  assert.equal(estimateTotalClasses(2, 3), 2);
});
