// Casos OR-01 a OR-03. Nível: unitário.
import { describe, expect, it } from "vitest";
import { buildOnTheRunRatingPayload, getOnTheRunReportError } from "./onTheRunRatingPayload";

describe("onTheRunRatingPayload", () => {
  it("OR-01 (CB) sem linha -> mensagem [O1-V]", () => {
    expect(getOnTheRunReportError({ line: null })).toMatch(/linha/);
  });

  it("OR-02 (CB) com linha -> sem erro [O1-F]", () => {
    expect(getOnTheRunReportError({ line: { code: "875A-10", direction: 1 } })).toBeNull();
  });

  it("OR-03 (CP) corpo usa código.sentido e repassa a posição", () => {
    expect(
      buildOnTheRunRatingPayload({ line: { code: "875A-10", direction: 2 }, latitude: -23.55, longitude: -46.63, crowdedness: 1 })
    ).toEqual({ bus_line_id: "875A-10.2", latitude: -23.55, longitude: -46.63, crowdedness: 1 });
  });
});
