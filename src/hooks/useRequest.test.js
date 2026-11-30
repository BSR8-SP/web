// Casos RQ-01 a RQ-06 (useRequest) e LI-01 a LI-03 (useLineStatistics). Nível: unitário (renderHook).
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRequest } from "./useRequest";
import { useBusLineInfo, useBusLineMap, useBusLineStatistics } from "./useLineStatistics";

vi.mock("../services/maps", () => ({ fetchBusLines: vi.fn() }));
vi.mock("../services/statistics", () => ({ fetchBusLineStatistics: vi.fn(), fetchBusLineMap: vi.fn() }));
const { fetchBusLines } = await import("../services/maps");
const statistics = await import("../services/statistics");

afterEach(() => vi.clearAllMocks());

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const ABORT = () => new DOMException("aborted", "AbortError");

describe("useRequest", () => {
  it.each([null, undefined])("RQ-01 (CB+CP) params %j -> ocioso, sem requisição [K1-V]", (params) => {
    const fetcher = vi.fn();
    const { result } = renderHook(() => useRequest(fetcher, params));
    expect(result.current).toEqual({ data: null, loading: false, error: null });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("RQ-02 (CB) params -> carregando e depois os dados; fetcher recebe params e signal [K1-F, T1]", async () => {
    const fetcher = vi.fn(async () => ({ total: 3 }));
    const { result } = renderHook(() => useRequest(fetcher, { a: 1 }));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current).toEqual({ data: { total: 3 }, loading: false, error: null }));
    expect(fetcher).toHaveBeenCalledWith({ a: 1 }, expect.any(AbortSignal));
  });

  it("RQ-03 (CB) fetcher falha -> erro e dados null [C1-F]", async () => {
    const fetcher = async () => { throw new Error("Erro 500 na API"); }; // estável, como o hook exige
    const { result } = renderHook(() => useRequest(fetcher, { a: 1 }));
    await waitFor(() => expect(result.current).toEqual({ data: null, loading: false, error: "Erro 500 na API" }));
  });

  it("RQ-04 (CP) objeto novo com o mesmo conteúdo não refaz a requisição", async () => {
    const fetcher = vi.fn(async () => 1);
    const { rerender } = renderHook(({ p }) => useRequest(fetcher, p), { initialProps: { p: { a: 1 } } });
    rerender({ p: { a: 1 } });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  });

  it("RQ-05 (CB) params mudam -> cancela a anterior, mantém os dados antigos enquanto carrega e ignora o AbortError [C1-V]", async () => {
    const first = deferred();
    const second = deferred();
    const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve("velho")).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result, rerender } = renderHook(({ p }) => useRequest(fetcher, p), { initialProps: { p: 1 } });
    await waitFor(() => expect(result.current.data).toBe("velho"));

    rerender({ p: 2 });
    expect(result.current).toEqual({ data: "velho", loading: true, error: null });
    const firstSignal = fetcher.mock.calls[1][1];
    rerender({ p: 3 });
    expect(firstSignal.aborted).toBe(true);
    await act(async () => first.reject(ABORT()));
    expect(result.current).toEqual({ data: "velho", loading: true, error: null });

    await act(async () => second.resolve("novo"));
    expect(result.current).toEqual({ data: "novo", loading: false, error: null });
  });

  it("RQ-06 (CB) params voltam a null -> ocioso de novo [K1-V depois de K1-F]", async () => {
    const fetcher = async () => "x";
    const { result, rerender } = renderHook(({ p }) => useRequest(fetcher, p), { initialProps: { p: 1 } });
    await waitFor(() => expect(result.current.data).toBe("x"));
    rerender({ p: null });
    expect(result.current).toEqual({ data: null, loading: false, error: null });
  });
});

describe("useLineStatistics", () => {
  const lines = [
    { code: "177H-10", direction: 1, from: "A", to: "B" },
    { code: "177H-10", direction: 2, from: "B", to: "A" },
    { code: "177H-100", direction: 1 },
  ];

  it("LI-01 (CB) acha o item com o mesmo código e sentido [F1-V]", async () => {
    fetchBusLines.mockResolvedValueOnce(lines);
    const { result } = renderHook(() => useBusLineInfo({ code: "177H-10", direction: 2 }));
    await waitFor(() => expect(result.current.line).toEqual(lines[1]));
    expect(fetchBusLines).toHaveBeenCalledWith("177H-10", expect.any(AbortSignal));
  });

  it.each([
    ["sentido sem item", { code: "177H-100", direction: 2 }],
    ["código só como prefixo", { code: "177H-1", direction: 1 }],
  ])("LI-02 (CB+CP) %s -> linha null [F1-F, ?? null]", async (_, parsed) => {
    fetchBusLines.mockResolvedValueOnce(lines);
    const { result } = renderHook(() => useBusLineInfo(parsed));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.line).toBeNull();
  });

  it("LI-03 (CP) estatística e mapa chamam o serviço certo com o spec", async () => {
    statistics.fetchBusLineStatistics.mockResolvedValueOnce({ overall: 4 });
    statistics.fetchBusLineMap.mockResolvedValueOnce({ values: [] });
    const spec = { bus_line_id: "177H-10.1" };
    const stats = renderHook(() => useBusLineStatistics(spec));
    const map = renderHook(() => useBusLineMap(spec));
    await waitFor(() => expect(stats.result.current.data).toEqual({ overall: 4 }));
    await waitFor(() => expect(map.result.current.data).toEqual({ values: [] }));
  });
});
