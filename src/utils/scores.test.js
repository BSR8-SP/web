// Casos SR-01 a SR-08. Nível: unitário.
import { describe, expect, it } from "vitest";
import { NO_DATA_COLOR, SCORE_GRADIENT, formatDuration, formatPercent, formatScore, scoreColor } from "./scores";

describe("scores", () => {
  it.each([null, undefined])("SR-01 (CB+CP) sem dado (%j) -> azul escuro [C1-V]", (value) => {
    expect(scoreColor(value)).toBe(NO_DATA_COLOR);
  });

  it.each([
    [1, "hsl(0, 75%, 45%)"],
    [2, "hsl(27, 85%, 48%)"],
    [3, "hsl(54, 95%, 50%)"],
  ])("SR-02 (CB+CP) nota %d <= 3 -> entre vermelho e amarelo [C1-F, C2-V, limite 3]", (value, color) => {
    expect(scoreColor(value)).toBe(color);
  });

  it.each([
    [3.5, "hsl(73, 88%, 47%)"],
    [5, "hsl(130, 65%, 38%)"],
  ])("SR-03 (CB+CP) nota %d > 3 -> entre amarelo e verde [C2-F, limite 5]", (value, color) => {
    expect(scoreColor(value)).toBe(color);
  });

  it("SR-04 (CP) notas fora de 1..5 são limitadas à escala (0, 0,99, 5,01, 6)", () => {
    expect(scoreColor(0)).toBe(scoreColor(1));
    expect(scoreColor(0.99)).toBe(scoreColor(1));
    expect(scoreColor(5.01)).toBe(scoreColor(5));
    expect(scoreColor(6)).toBe(scoreColor(5));
  });

  it("SR-05 (CP) formatação pt-BR: 1 casa na nota, 0 casas na porcentagem", () => {
    expect(formatScore(3)).toBe("3,0");
    expect(formatScore(4.26)).toBe("4,3");
    expect(formatPercent(12.6)).toBe("13%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("SR-06 (CP) legenda vai da cor da nota 1 à da nota 5 em 9 pontos", () => {
    expect(SCORE_GRADIENT.startsWith(`linear-gradient(to right, ${scoreColor(1)}`)).toBe(true);
    expect(SCORE_GRADIENT.endsWith(`${scoreColor(5)})`)).toBe(true);
    expect(SCORE_GRADIENT.match(/hsl\(/g)).toHaveLength(9);
  });

  it.each([
    [0, "0 min"],
    [42.4, "42 min"],
    [59.4, "59 min"],
    [-3, "0 min"],
  ])("SR-07 (CB+CP) %d minutos (< 60) -> só minutos [C1-V, limite 59/60]", (value, text) => {
    expect(formatDuration(value)).toBe(text);
  });

  it.each([
    [59.6, "1 h"],
    [60, "1 h"],
    [78, "1 h 18 min"],
    [125, "2 h 5 min"],
  ])("SR-08 (CB+CP) %d minutos (>= 60) -> horas, e minutos se sobrar [C1-F, C2-V/F]", (value, text) => {
    expect(formatDuration(value)).toBe(text);
  });
});
