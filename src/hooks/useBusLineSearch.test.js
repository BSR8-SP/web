// Casos BS-01 a BS-05 (useBusLineSearch), BR-01 a BR-04 (useBusRoute) e DB-01 a DB-02 (useDebouncedValue).
// Nível: unitário (renderHook, relógio falso).
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBusLineSearch } from "./useBusLineSearch";
import { useBusRoute } from "./useBusRoute";
import { useDebouncedValue } from "./useDebouncedValue";

vi.mock("../services/maps", () => ({ fetchBusLines: vi.fn(), fetchRoute: vi.fn() }));
const { fetchBusLines, fetchRoute } = await import("../services/maps");
const ABORT = () => new DOMException("aborted", "AbortError");
const IDLE = { results: [], loading: false, error: null };

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useBusLineSearch", () => {
  it.each(["", "   "])("BS-01 (CB+CP) termo %j -> ocioso, sem busca [T1-V]", async (term) => {
    const { result } = renderHook(() => useBusLineSearch(term));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current).toEqual(IDLE);
    expect(fetchBusLines).not.toHaveBeenCalled();
  });

  it("BS-02 (CB+CP) busca só depois de 300 ms parado, com o termo sem espaços [T1-F, limite 299/300 ms]", async () => {
    fetchBusLines.mockResolvedValueOnce([{ code: "875A-10" }]);
    const { result } = renderHook(() => useBusLineSearch(" 875 "));
    expect(result.current.loading).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(299));
    expect(fetchBusLines).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(fetchBusLines).toHaveBeenCalledWith("875", expect.any(AbortSignal));
    expect(result.current).toEqual({ results: [{ code: "875A-10" }], loading: false, error: null });
  });

  it("BS-03 (CB) digitar de novo antes do prazo cancela a busca anterior", async () => {
    fetchBusLines.mockResolvedValue([]);
    const { rerender } = renderHook(({ t }) => useBusLineSearch(t), { initialProps: { t: "8" } });
    await act(() => vi.advanceTimersByTimeAsync(100));
    rerender({ t: "87" });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(fetchBusLines).toHaveBeenCalledTimes(1);
    expect(fetchBusLines).toHaveBeenCalledWith("87", expect.any(AbortSignal));
  });

  it("BS-04 (CB) erro da API -> lista vazia e mensagem [E1-F]", async () => {
    fetchBusLines.mockRejectedValueOnce(new Error("Erro 502 na API"));
    const { result } = renderHook(() => useBusLineSearch("875"));
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(result.current).toEqual({ results: [], loading: false, error: "Erro 502 na API" });
  });

  it("BS-05 (CB) AbortError é ignorado [E1-V]", async () => {
    fetchBusLines.mockRejectedValueOnce(ABORT());
    const { result } = renderHook(() => useBusLineSearch("875", 10));
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(result.current).toEqual({ results: [], loading: true, error: null });
  });
});

describe("useBusRoute", () => {
  const EMPTY = { features: [], stops: [], loading: false, error: null };

  it.each([
    [null, 1],
    ["875A-10", null],
    ["875A-10", 0],
  ])("BR-01 (CB+CP) linha %j / sentido %j -> vazio, sem requisição [R1-V]", (code, direction) => {
    const { result } = renderHook(() => useBusRoute(code, direction));
    expect(result.current).toEqual(EMPTY);
    expect(fetchRoute).not.toHaveBeenCalled();
  });

  it("BR-02 (CB) linha e sentido -> carrega traçado e paradas [R1-F]", async () => {
    fetchRoute.mockResolvedValueOnce({ features: ["f"], stops: ["s"] });
    const { result } = renderHook(() => useBusRoute("875A-10", 2));
    expect(result.current.loading).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current).toEqual({ features: ["f"], stops: ["s"], loading: false, error: null });
    expect(fetchRoute).toHaveBeenCalledWith("875A-10", 2, expect.any(AbortSignal));
  });

  it("BR-03 (CB) erro -> mensagem e rota vazia [E1-F]", async () => {
    fetchRoute.mockRejectedValueOnce(new Error("Linha não encontrada"));
    const { result } = renderHook(() => useBusRoute("X", 1));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current).toEqual({ ...EMPTY, error: "Linha não encontrada" });
  });

  it("BR-04 (CB) trocar de linha cancela a anterior e o AbortError é ignorado [E1-V]", async () => {
    let rejectFirst;
    fetchRoute.mockReturnValueOnce(new Promise((_, reject) => { rejectFirst = reject; }));
    fetchRoute.mockReturnValueOnce(new Promise(() => {}));
    const { result, rerender } = renderHook(({ c }) => useBusRoute(c, 1), { initialProps: { c: "A" } });
    const firstSignal = fetchRoute.mock.calls[0][2];
    rerender({ c: "B" });
    expect(firstSignal.aborted).toBe(true);
    await act(async () => rejectFirst(ABORT()));
    expect(result.current).toEqual({ ...EMPTY, loading: true });
  });
});

describe("useDebouncedValue", () => {
  it("DB-01 (CP) valor novo só aparece depois de 500 ms (limite 499/500)", async () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v), { initialProps: { v: "a" } });
    expect(result.current).toBe("a");
    rerender({ v: "b" });
    await act(() => vi.advanceTimersByTimeAsync(499));
    expect(result.current).toBe("a");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current).toBe("b");
  });

  it("DB-02 (CP) mudar de novo antes do prazo reinicia a contagem", async () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 100), { initialProps: { v: 1 } });
    rerender({ v: 2 });
    await act(() => vi.advanceTimersByTimeAsync(80));
    rerender({ v: 3 });
    await act(() => vi.advanceTimersByTimeAsync(80));
    expect(result.current).toBe(1);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(result.current).toBe(3);
  });
});
