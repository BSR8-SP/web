// Casos SS-01 a SS-07. Nível: unitário.
import { describe, expect, it } from "vitest";
import { ALL_DAYS, FULL_DAY, WEEK_DAY_OPTIONS, buildStatisticsSpec, parseLineId } from "./statisticsSpec";

describe("parseLineId", () => {
  it.each([null, undefined, ""])("SS-01 (CB+CP) id vazio %j -> null [P1-V]", (id) => {
    expect(parseLineId(id)).toBeNull();
  });

  it.each(["875A-10", ".1"])("SS-02 (CB+CP) sem ponto ou ponto na posição 0 (%j) -> null [P2-V, limite dot = 0]", (id) => {
    expect(parseLineId(id)).toBeNull();
  });

  it.each(["875A-10.0", "875A-10.3", "875A-10.x", "875A-10."])(
    "SS-03 (CB+CP) sentido fora de {1, 2} (%j) -> null [P3-V, limites 0 e 3]",
    (id) => {
      expect(parseLineId(id)).toBeNull();
    }
  );

  it.each([
    ["875A-10.1", { code: "875A-10", direction: 1 }],
    ["875A-10.2", { code: "875A-10", direction: 2 }],
    ["A.1", { code: "A", direction: 1 }],
  ])("SS-04 (CB+CP) %j -> %j [P2-F, P3-F, limites 1, 2 e dot = 1]", (id, expected) => {
    expect(parseLineId(id)).toEqual(expected);
  });
});

describe("buildStatisticsSpec", () => {
  const base = { busLineId: "875A-10.1", weekDays: [0, 6], time: { start: "07:00", end: "09:30" } };

  it("SS-05 (CB) sem trecho -> corpo sem section_* e horários HH:MM:00 / HH:MM:59 [S1-F]", () => {
    expect(buildStatisticsSpec(base)).toEqual({
      bus_line_id: "875A-10.1",
      start_time: "07:00:00",
      end_time: "09:30:59",
      week_days: [0, 6],
    });
  });

  it("SS-06 (CB+CP) trecho começando na parada 0 -> section_start 0 é enviado [S1-V, limite 0]", () => {
    const spec = buildStatisticsSpec({ ...base, section: { start: 0, end: 1 } });
    expect(spec).toMatchObject({ section_start: 0, section_end: 1 });
  });

  it("SS-07 (CP) dias da semana seguem o backend (0 = segunda, 6 = domingo) e o dia inteiro vai de 00:00 a 23:59", () => {
    const days = Object.fromEntries(WEEK_DAY_OPTIONS.map((o) => [o.label, o.days]));
    expect(days["Segunda-feira"]).toEqual([0]);
    expect(days["Domingo"]).toEqual([6]);
    expect(ALL_DAYS).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(buildStatisticsSpec({ ...base, time: FULL_DAY })).toMatchObject({ start_time: "00:00:00", end_time: "23:59:59" });
  });
});
