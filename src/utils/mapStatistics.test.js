// Casos MS-01 a MS-09. Nível: unitário.
// MS-03, MS-05 e MS-06 reescrevem os 3 testes da equipe do front (node:test) no Vitest.
import { describe, expect, it } from "vitest";
import { districtAverages, districtZones, ratingColor, validRating, zoneSize } from "./mapStatistics";

const square = {
  type: "Feature",
  properties: { NOME_DIST: "Centro", COD_DIST: 1 },
  geometry: { type: "Polygon", coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] },
};
const districts = { type: "FeatureCollection", features: [square] };

// Triângulo x + y <= 0,08: a célula (1,1) de 0,04 grau só encosta nele num ponto (área 0).
const triangle = {
  type: "Feature",
  properties: { NOME_DIST: "Triângulo", COD_DIST: 2 },
  geometry: { type: "Polygon", coordinates: [[[0, 0], [0.08, 0], [0, 0.08], [0, 0]]] },
};

describe("validRating / ratingColor", () => {
  it.each([
    [1, true],
    [3.4, true],
    [5, true],
    [0.99, false],
    [0, false],
    [5.01, false],
    [-1, false],
    [NaN, false],
    [Infinity, false],
    ["3", false],
    [null, false],
  ])("MS-01 (CB+CP) validRating(%j) -> %j [V1, limites 1 e 5]", (value, expected) => {
    expect(validRating(value)).toBe(expected);
  });

  it.each([
    [1, "rgb(190, 62, 53)"],
    [3, "rgb(231, 160, 62)"],
    [5, "rgb(49, 145, 105)"],
    [null, "#cbd5d1"],
    [-1, "#cbd5d1"],
  ])("MS-02 (CB+CP) ratingColor(%j) -> %s [R1-V/F, limites 1, 3 e 5]", (value, color) => {
    expect(ratingColor(value)).toBe(color);
    expect(ratingColor(3.4)).not.toBe(ratingColor(3));
  });
});

describe("districtAverages", () => {
  it("MS-03 (CB) conta cada avaliação uma vez por distrito e ignora notas e posições inválidas [D1-V/F, D2-V/F, D3-V/F]", () => {
    const ratings = [
      { id: 1, latitude: 1, longitude: 1, crowdedness: 2, traffic_quality: null },
      { id: 1, latitude: 1.5, longitude: 1, crowdedness: 2, traffic_quality: null },
      { id: 2, latitude: 1, longitude: 1, crowdedness: 4.8, traffic_quality: 5 },
      { id: 3, latitude: 1, longitude: 1, crowdedness: null, traffic_quality: -1 },
      { id: 4, latitude: 3, longitude: 3, crowdedness: 1, traffic_quality: 1 },
      { id: 5, latitude: NaN, longitude: 1, crowdedness: 5, traffic_quality: 5 },
      { id: 6, latitude: 1, longitude: undefined, crowdedness: 5, traffic_quality: 5 },
    ];
    const crowdedness = districtAverages(districts, ratings, "crowdedness")[0].properties;
    const traffic = districtAverages(districts, ratings, "traffic_quality")[0].properties;
    expect(crowdedness).toMatchObject({ NOME_DIST: "Centro", count: 2, average: 3.4 });
    expect(traffic).toMatchObject({ count: 1, average: 5 });
  });

  it("MS-04 (CP) distrito sem avaliações -> média null e contagem 0", () => {
    expect(districtAverages(districts, [], "crowdedness")[0].properties).toMatchObject({ average: null, count: 0 });
  });
});

describe("zoneSize / districtZones", () => {
  it.each([
    [10, 0.04],
    [13, 0.04],
    [14, 0.04],
    [15, 0.02],
    [16, 0.02],
    [17, 0.01],
    [20, 0.01],
  ])("MS-05 (CP) zoom %d -> célula de %d grau [limites 15 e 17]", (zoom, size) => {
    expect(zoneSize(zoom)).toBe(size);
  });

  const ratings = [
    { id: 1, latitude: 0.005, longitude: 0.005, crowdedness: 2, traffic_quality: 4 },
    { id: 1, latitude: 0.006, longitude: 0.006, crowdedness: 2, traffic_quality: 4 },
    { id: 2, latitude: 0.007, longitude: 0.007, crowdedness: 4.8, traffic_quality: null },
    { id: 3, latitude: 0.005, longitude: 0.045, crowdedness: 5, traffic_quality: 1 },
  ];
  const bounds = [0, 0, 0.079, 0.039];

  it("MS-06 (CB) zonas ficam dentro do distrito, contam avaliações distintas e refinam com o zoom [Z1-F, Z2-F, Z3, Z6-V/F, Z7, Z8, Z9-F, Z11-V]", () => {
    const zones = districtZones(districts, ratings, "crowdedness", bounds, 13);
    expect(zones.map((z) => z.properties.count)).toEqual([2, 1]);
    expect(zones[0].properties.average).toBe(3.4);
    expect(zones[0].properties.zoneKey).toBe("1:13:0:0");
    expect(districtZones(districts, ratings, "traffic_quality", bounds, 13)[0].properties.average).toBe(4);
    expect(districtZones(districts, ratings, "crowdedness", bounds, 14)).toHaveLength(2);
    expect(districtZones(districts, ratings, "crowdedness", bounds, 15)).toHaveLength(8);
    // avaliação fora da célula visível pelo recorte da tela
    expect(districtZones(districts, ratings, "crowdedness", [0.0065, 0.0065, 0.009, 0.009], 13)[0].properties.average).toBe(3.4);
  });

  it.each([
    ["à direita", [3, 0, 4, 1]],
    ["acima", [0, 3, 1, 4]],
  ])("MS-07 (CB+CP) tela %s do distrito -> nenhuma zona [Z2-V, cada condição]", (_, screen) => {
    expect(districtZones(districts, ratings, "crowdedness", screen, 13)).toHaveLength(0);
  });

  it("MS-08 (CB) distrito com bbox pronto, avaliação fora do polígono e célula de área 0 [Z1-V, Z4-V, Z5-V, Z9-V, Z10, Z11-F]", () => {
    const withBbox = { ...triangle, bbox: [0, 0, 0.08, 0.08] };
    const zoneRatings = [
      { id: 10, latitude: 0.01, longitude: 0.01, crowdedness: 4 }, // célula (0,0)
      { id: 11, latitude: 0.05, longitude: 0.05, crowdedness: 1 }, // no bbox, fora do triângulo
      { id: 12, latitude: 0.01, longitude: 0.09, crowdedness: 1 }, // coluna fora da tela
      { id: 13, latitude: 0.09, longitude: 0.01, crowdedness: 1 }, // linha fora da tela
    ];
    const zones = districtZones({ features: [withBbox] }, zoneRatings, "crowdedness", [0, 0, 0.079, 0.079], 13);
    // 4 células na tela, a (1,1) tem área 0 e sai
    expect(zones.map((z) => z.properties.zoneKey)).toEqual(["2:13:0:0", "2:13:0:1", "2:13:1:0"]);
    expect(zones.map((z) => z.properties.average)).toEqual([4, null, null]);
  });

  it("MS-09 (CB) avaliação com nota inválida ou sem posição não entra na zona [Z3-V, cada condição]", () => {
    const invalid = [
      { id: 1, latitude: 0.005, longitude: 0.005, crowdedness: 0 },
      { id: 2, latitude: NaN, longitude: 0.005, crowdedness: 3 },
      { id: 3, latitude: 0.005, longitude: null, crowdedness: 3 },
    ];
    const zones = districtZones(districts, invalid, "crowdedness", bounds, 13);
    expect(zones.every((z) => z.properties.count === 0)).toBe(true);
  });
});
