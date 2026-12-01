// Casos MF-01 a MF-09. Nível: unitário (fetch substituído por um dublê).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBusLines, fetchRoute, locateSection } from "./maps";

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
let fetchMock;
const respond = (body, status = 200) => fetchMock.mockResolvedValueOnce(json(status, body));
const calledUrl = () => fetchMock.mock.calls.at(-1)[0];

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("fetchBusLines", () => {
  it("MF-01 (CB+CP) normaliza cada par linha + sentido; campos ausentes viram '' e false [N1-V/F, N2-V/F]", async () => {
    respond([
      { bus_line_code: "875A-10", direction: "1", origin: "Perdizes", destination: "Metrô Butantã", circular: 1 },
      { bus_line_code: "875A-10", direction: 2 },
    ]);
    const lines = await fetchBusLines("875");
    expect(calledUrl().pathname).toBe("/maps/fetch_bus_lines");
    expect(calledUrl().searchParams.get("search")).toBe("875");
    expect(lines).toEqual([
      { code: "875A-10", label: "875A-10", direction: 1, from: "Perdizes", to: "Metrô Butantã", circular: true },
      { code: "875A-10", label: "875A-10", direction: 2, from: "", to: "", circular: false },
    ]);
  });

  it.each([
    ["detail texto", json(404, { detail: "Nenhuma linha" }), "Nenhuma linha"],
    ["detail lista (422)", json(422, { detail: [{ loc: ["query", "search"], msg: "x" }] }), "Erro 422 na API"],
    ["corpo não JSON", { ok: false, status: 502, json: async () => { throw new SyntaxError(); } }, "Erro 502 na API"],
  ])("MF-02 (CB) erro com %s -> %j [Q1-V, Q2-V/F, Q3-V/F]", async (_, response, message) => {
    fetchMock.mockResolvedValueOnce(response);
    await expect(fetchBusLines("x")).rejects.toThrow(message);
  });
});

describe("fetchRoute", () => {
  const routeLine = { geometry: { type: "LineString", coordinates: [[-46.6, -23.5], [-46.7, -23.6]] }, properties: { kind: "route" } };
  const multi = { geometry: { type: "MultiLineString", coordinates: [[[0, 0], [1, 1]]] } };
  const point = (index, code, lng = -46.6) => ({
    geometry: { type: "Point", coordinates: [lng, -23.5] },
    properties: { kind: "stop", index, stop_code: code, name: `Parada ${code}`, address: "Rua X" },
  });

  it("MF-03 (CB) formato real do backend: traçados, paradas ordenadas por index, outros tipos ignorados [R1-F, R2-V, R3-F, R4-V]", async () => {
    respond({
      type: "FeatureCollection",
      features: [routeLine, point(2, "c"), multi, point(0, "a"), { geometry: { type: "Polygon" } }, { properties: {} }, point(1, "b")],
    });
    const route = await fetchRoute("875A-10", 1);
    expect(calledUrl().searchParams.get("bus_line_code")).toBe("875A-10");
    expect(calledUrl().searchParams.get("direction")).toBe("1");
    expect(route.features).toEqual([routeLine, multi]);
    expect(route.stops.map((s) => s.code)).toEqual(["a", "b", "c"]);
    expect(route.stops[0]).toEqual({
      key: "a:0",
      code: "a",
      name: "Parada a",
      address: "Rua X",
      sequence: 0,
      coordinates: [-46.6, -23.5],
    });
  });

  it("MF-04 (CB) paradas em data.stops com nomes de campo alternativos [R3-V, cada alternativa de normalizeStop]", async () => {
    respond({
      features: [],
      stops: [
        { lat: -23.5, lng: -46.6, sequence: 5, stop_id: 10, stop_name: "Sé" },
        { stop_lat: -23.6, stop_lon: -46.7, stop_sequence: 3, id: 11 },
        { coordinates: [-46.8, -23.7] },
      ],
    });
    const { stops } = await fetchRoute("X", 2);
    expect(stops).toEqual([
      { key: "-46.8,-23.7:2", code: undefined, name: "Parada 3", address: "", sequence: 2, coordinates: [-46.8, -23.7] },
      { key: "11:3", code: 11, name: "Parada 2", address: "", sequence: 3, coordinates: [-46.7, -23.6] },
      { key: "10:5", code: 10, name: "Sé", address: "", sequence: 5, coordinates: [-46.6, -23.5] },
    ]);
  });

  it("MF-05 (CB+CP) parada sem latitude é descartada [filtro coordenadas finitas]", async () => {
    respond({ features: [], stops: [{ longitude: -46.6, index: 0 }, { longitude: -46.6, latitude: -23.5, index: 1 }] });
    const { stops } = await fetchRoute("X", 1);
    expect(stops.map((s) => s.sequence)).toEqual([1]);
  });

  it("MF-06 (CB) resposta como lista de features [R1-V]", async () => {
    respond([routeLine, point(0, "a")]);
    const route = await fetchRoute("X", 1);
    expect(route.features).toEqual([routeLine]);
    expect(route.stops).toHaveLength(1);
  });

  it("MF-07 (CB+CP) objeto sem features -> rota vazia [R2-F, R4-F (nenhuma parada)]", async () => {
    respond({});
    await expect(fetchRoute("X", 1)).resolves.toEqual({ features: [], stops: [] });
  });
});

describe("locateSection", () => {
  const base = { busLineCode: "875A-10", direction: 1, latitude: -23.55, longitude: -46.63 };

  it("MF-08 (CB) sem max_distance_m -> parâmetro não vai [M1-F]", async () => {
    respond({ section_start: 1 });
    await expect(locateSection(base)).resolves.toEqual({ section_start: 1 });
    expect(calledUrl().pathname).toBe("/maps/locate_section");
    expect(calledUrl().searchParams.has("max_distance_m")).toBe(false);
  });

  it.each([0, 150])("MF-09 (CB+CP) max_distance_m = %d -> parâmetro vai (0 também; o backend recusa) [M1-V, limite 0]", async (maxDistanceM) => {
    respond({});
    await locateSection({ ...base, maxDistanceM });
    expect(calledUrl().searchParams.get("max_distance_m")).toBe(String(maxDistanceM));
  });
});
