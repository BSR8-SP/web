// Casos SV-01 a SV-03. Nível: integração (serviço + http.js, só o fetch é dublê).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLateRating, createOnTheRunRating } from "./ratings";
import { fetchBusLineMap, fetchBusLineStatistics, getMapRatings } from "./statistics";

let fetchMock;
beforeEach(() => {
  fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 1 }) }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const call = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { path: url.pathname, method: init.method, body: init.body && JSON.parse(init.body) };
};

describe("serviços de avaliação e estatística", () => {
  it.each([
    ["createLateRating", createLateRating, "/ratings/late"],
    ["createOnTheRunRating", createOnTheRunRating, "/ratings/on-the-run"],
  ])("SV-01 (CP) %s -> POST %s com o corpo do formulário", async (_, fn, path) => {
    await expect(fn({ bus_line_id: "875A-10.1" })).resolves.toEqual({ id: 1 });
    expect(call()).toEqual({ path, method: "POST", body: { bus_line_id: "875A-10.1" } });
  });

  it.each([
    ["fetchBusLineStatistics", fetchBusLineStatistics, "/statistics/bus-line"],
    ["fetchBusLineMap", fetchBusLineMap, "/statistics/bus-line-map"],
  ])("SV-02 (CP) %s -> POST %s com o spec no corpo (regressão do D5 do back)", async (_, fn, path) => {
    await fn({ bus_line_id: "875A-10.1", week_days: [0] });
    expect(call()).toEqual({ path, method: "POST", body: { bus_line_id: "875A-10.1", week_days: [0] } });
  });

  it("SV-03 (CP) getMapRatings -> GET /statistics/map sem corpo", async () => {
    await getMapRatings();
    expect(call()).toEqual({ path: "/statistics/map", method: "GET", body: undefined });
  });
});
