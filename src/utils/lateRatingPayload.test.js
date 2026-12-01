// Casos LR-01 a LR-10 (plano de testes, casos-front.md). Nível: unitário.
import { describe, expect, it } from "vitest";
import { buildLateRatingPayload, getLateReportError } from "./lateRatingPayload";

const LINE = { code: "875A-10", direction: 1 };
const S = (sequence) => ({ sequence });
const VALID = { date: new Date(2026, 10, 30), line: LINE, start: S(2), end: S(3), travelTime: "" };

describe("getLateReportError", () => {
  it("LR-01 (CB+CP) sem data -> mensagem da data [L1-V]", () => {
    expect(getLateReportError({ ...VALID, date: null })).toMatch(/data/);
  });

  it("LR-02 (CB) com data e sem linha -> mensagem da linha [L1-F, L2-V]", () => {
    expect(getLateReportError({ ...VALID, line: null })).toMatch(/linha/);
  });

  it("LR-03 (CB) sem parada inicial -> mensagem das paradas [L3a-V]", () => {
    expect(getLateReportError({ ...VALID, start: null })).toMatch(/paradas/);
  });

  it("LR-04 (CB) com parada inicial e sem final -> mensagem das paradas [L3a-F, L3b-V]", () => {
    expect(getLateReportError({ ...VALID, end: null })).toMatch(/paradas/);
  });

  it.each([
    [2, 2],
    [2, 1],
  ])("LR-05 (CB+CP) fim %i/%i: igual ou antes do início -> erro [L4-V, limite fim = início]", (start, end) => {
    expect(getLateReportError({ ...VALID, start: S(start), end: S(end) })).toMatch(/parada final/);
  });

  it("LR-06 (CB+CP) fim = início + 1 e tempo vazio -> sem erro [L4-F, L5a-F, limite]", () => {
    expect(getLateReportError({ ...VALID, start: S(0), end: S(1) })).toBeNull();
  });

  it.each(["0", "-1", "abc", " "])("LR-07 (CB+CP) tempo %j inválido -> erro [L5a-V, L5b-V]", (travelTime) => {
    expect(getLateReportError({ ...VALID, travelTime })).toMatch(/tempo de viagem/);
  });

  it.each(["0.5", "1", "90"])("LR-08 (CB+CP) tempo %j > 0 -> sem erro [L5a-V, L5b-F, limite logo acima de 0]", (travelTime) => {
    expect(getLateReportError({ ...VALID, travelTime })).toBeNull();
  });
});

describe("buildLateRatingPayload", () => {
  const FORM = {
    date: new Date(2026, 10, 30),
    startTime: "08:05",
    endTime: "08:40",
    line: LINE,
    direction: 2,
    start: S(3),
    end: S(7),
    crowdedness: 4,
    traffic: 2,
    travelTime: "25",
    safety: 5,
    incidents1: "sim",
    incidents2: ["assalto"],
    infrastructure1: 3,
    infrastructure2: "sim",
    infrastructureProblems: ["ponto sem cobertura"],
  };

  it("LR-09 (CB) sentido escolhido, tempo informado e respostas 'sim' -> corpo completo [B1-V, B2-F, B3-V, B4-V]", () => {
    const payload = buildLateRatingPayload(FORM);
    expect(payload).toEqual({
      bus_line_id: "875A-10.2",
      section_start: 3,
      section_end: 7,
      report_date: "2026-11-30",
      start_time: "08:05:00",
      end_time: "08:40:00",
      crowdedness: 4,
      traffic_quality: 2,
      perceived_safety: 5,
      infrastructure: 3,
      travel_time_minutes: 25,
      perceived_safety_questions_response: ["assalto"],
      infrastructure_questions_response: ["ponto sem cobertura"],
    });
    // listas copiadas: mudar o estado do formulário não muda o corpo enviado
    expect(payload.perceived_safety_questions_response).not.toBe(FORM.incidents2);
  });

  it("LR-10 (CB+CP) sem sentido, tempo vazio e respostas 'não' -> sentido da linha, -1 e listas vazias [B1-F, B2-V, B3-F, B4-F]", () => {
    const payload = buildLateRatingPayload({ ...FORM, direction: "", travelTime: "", incidents1: "não", infrastructure2: "não" });
    expect(payload.bus_line_id).toBe("875A-10.1");
    expect(payload.travel_time_minutes).toBe(-1);
    expect(payload.perceived_safety_questions_response).toEqual([]);
    expect(payload.infrastructure_questions_response).toEqual([]);
  });
});
