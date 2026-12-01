// Casos RS-01 a RS-15. Nível: unitário.
import { describe, expect, it } from "vitest";
import { buildRouteIndex, canEndAt, sliceRoute } from "./routeSlice";

// Linha reta para oeste, 3 segmentos de ~1 km, com um vértice repetido (segmento de comprimento 0).
const STRAIGHT = [[-46.6, -23.55], [-46.61, -23.55], [-46.61, -23.55], [-46.62, -23.55], [-46.63, -23.55]];
const line = (coordinates) => ({ type: "Feature", geometry: { type: "LineString", coordinates } });
const stop = (lng, lat, code = null) => ({ code, coordinates: [lng, lat] });
// Paradas no meio de cada segmento não degenerado, 10 m ao lado da rua.
const STOPS = [stop(-46.605, -23.5501, "a"), stop(-46.615, -23.5501, "b"), stop(-46.625, -23.5501, "c")];

// Quadrado A -> B -> C -> D -> A (linha circular).
const A = [-46.6, -23.55], B = [-46.61, -23.55], C = [-46.61, -23.56], D = [-46.6, -23.56];
const LOOP = [A, B, C, D, A];
const LOOP_STOPS = [
  stop(-46.601, -23.55, "A"),
  stop(-46.61, -23.555, "B"),
  stop(-46.605, -23.56, "C"),
  stop(A[0], A[1], "A"),
];

describe("buildRouteIndex", () => {
  it("RS-01 (CB+CP) menos de 2 coordenadas ou nenhuma parada -> null [B1-V, limites 1 coordenada e 0 paradas]", () => {
    expect(buildRouteIndex([line([A])], STOPS)).toBeNull();
    expect(buildRouteIndex([line(STRAIGHT)], [])).toBeNull();
  });

  it("RS-02 (CB) cada parada ancora no seu segmento, na ordem, e a linha não é circular [B1-F, B2-F, A1-V/F, A2, A3, A4, P1-V/F]", () => {
    const index = buildRouteIndex([line(STRAIGHT)], STOPS);
    expect(index.anchors.map((a) => a.segment)).toEqual([0, 2, 3]);
    index.anchors.forEach((a) => {
      expect(a.t).toBeCloseTo(0.5, 3);
      expect(a.distance).toBeCloseTo(11.06, 1); // 0,0001 grau de latitude
    });
    expect(index.circular).toBe(false);
  });

  it("RS-03 (CB) MultiLineString é achatada na ordem das partes [F1-V]", () => {
    const multi = { geometry: { type: "MultiLineString", coordinates: [STRAIGHT.slice(0, 2), STRAIGHT.slice(3)] } };
    const index = buildRouteIndex([multi], STOPS);
    expect(index.coordinates).toEqual([STRAIGHT[0], STRAIGHT[1], STRAIGHT[3], STRAIGHT[4]]);
  });

  it("RS-04 (CB+CP) paradas em ordem contrária num único segmento -> nenhuma âncora possível -> null [A5-V, B2-V]", () => {
    expect(buildRouteIndex([line([A, B])], [stop(-46.608, -23.55), stop(-46.602, -23.55)])).toBeNull();
  });

  it("RS-05 (CB) mesmo código no início e no fim -> circular [circ: código igual]", () => {
    expect(buildRouteIndex([line(LOOP)], LOOP_STOPS).circular).toBe(true);
  });

  it("RS-06 (CB) flag circular do backend manda, mesmo com códigos e posições diferentes [circ: knownCircular]", () => {
    expect(buildRouteIndex([line(STRAIGHT)], STOPS, { circular: true }).circular).toBe(true);
  });

  it.each([
    [29, true],
    [31, false],
  ])("RS-07 (CB+CP) primeira e última parada a %d m, sem código -> circular = %j [circ: distância, limite 30 m]", (meters, expected) => {
    const deltaLat = meters / 110574;
    const stops = [stop(A[0], A[1]), stop(-46.61, -23.555), stop(A[0], A[1] - deltaLat)];
    expect(buildRouteIndex([line(LOOP)], stops).circular).toBe(expected);
  });

  it("RS-08 (CB+CP) só 2 paradas no mesmo lugar -> não circular [circ: limite stops.length = 2]", () => {
    const stops = [stop(A[0], A[1], "A"), stop(A[0], A[1], "A")];
    expect(buildRouteIndex([line(LOOP)], stops).circular).toBe(false);
  });
});

describe("sliceRoute", () => {
  const straight = buildRouteIndex([line(STRAIGHT)], STOPS);
  const loop = buildRouteIndex([line(LOOP)], LOOP_STOPS);

  it("RS-09 (CB) sem índice ou início = fim -> null [S1-V]", () => {
    expect(sliceRoute(null, 0, 1)).toBeNull();
    expect(sliceRoute(straight, 1, 1)).toBeNull();
  });

  it("RS-10 (CB+CP) parada inexistente (índice -1 ou 3 numa rota de 3) -> null [S2-V, limites]", () => {
    expect(sliceRoute(straight, -1, 1)).toBeNull();
    expect(sliceRoute(straight, 0, 3)).toBeNull();
  });

  it("RS-11 (CB) fim depois do início -> âncora, vértices do meio (sem repetidos), âncora [S3-V, S5-V]", () => {
    const path = sliceRoute(straight, 0, 2);
    expect(path).toHaveLength(4);
    expect(path[0][0]).toBeCloseTo(-46.605, 6);
    expect(path.slice(1, 3)).toEqual([STRAIGHT[1], STRAIGHT[3]]);
    expect(path[3][0]).toBeCloseTo(-46.625, 6);
  });

  it("RS-12 (CB) fim antes do início em linha não circular -> null [S3-F, S4-F]", () => {
    expect(sliceRoute(straight, 2, 0)).toBeNull();
  });

  it("RS-13 (CB) fim antes do início em linha circular -> dá a volta pelo terminal [S3-F, S4-V]", () => {
    const path = sliceRoute(loop, 2, 1);
    expect(path[0][0]).toBeCloseTo(-46.605, 6);
    expect(path.slice(1, 4)).toEqual([D, A, B]);
    expect(path[4][1]).toBeCloseTo(-23.555, 6);
  });

  it("RS-14 (CB+CP) duas paradas no mesmo ponto -> trecho de 1 ponto -> null [S5-F, limite]", () => {
    const index = buildRouteIndex([line(STRAIGHT)], [stop(-46.605, -23.55), stop(-46.605, -23.55)]);
    expect(sliceRoute(index, 0, 1)).toBeNull();
  });
});

describe("canEndAt", () => {
  const stops = [{ code: "A" }, { code: "B" }, { code: null }, { code: "A" }];

  it.each([
    ["sem início escolhido", false, -1, 0, true, "C1-V"],
    ["fim = início", true, 1, 1, false, "C2-V"],
    ["fim depois do início", false, 1, 2, true, "C3-V"],
    ["fim antes, linha não circular", false, 2, 1, false, "C4-V"],
    ["fim antes, circular, outra parada", true, 3, 1, true, "C5-V (código diferente)"],
    ["fim antes, circular, parada sem código", true, 3, 2, true, "C5-V (código null)"],
    ["fim antes, circular, mesma parada física", true, 3, 0, false, "C5-F"],
  ])("RS-15 (CB+CP) %s -> %j", (_, circular, start, end, expected) => {
    expect(canEndAt(stops, circular, start, end)).toBe(expected);
  });
});
