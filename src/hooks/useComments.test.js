// Casos CO-01 a CO-08 (useComments), LN-01 a LN-03 (useLineSearch) e SB-01 a SB-02 (useSubmitRating).
// Nível: unitário (renderHook; apiRequest substituído por um dublê).
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useComments } from "./useComments";
import { useLineSearch } from "./useLineSearch";
import { useSubmitRating } from "./useSubmitRating";

vi.mock("../services/http", () => ({ apiRequest: vi.fn() }));
const { apiRequest } = await import("../services/http");

const C1 = { id: 1, body: "lotado", helpful_count: 0 };
const C2 = { id: 2, body: "atrasou", helpful_count: 0 };

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => vi.resetAllMocks());

async function mountWith(comments, ...args) {
  apiRequest.mockResolvedValueOnce(comments);
  const hook = renderHook(() => useComments("875A-10.1", ...args));
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe("useComments", () => {
  it("CO-01 (CB) primeira visita: cria e guarda o client_id e busca a página 1 com 10 itens [G1-V]", async () => {
    const { result } = await mountWith([C1, C2]);
    const clientId = localStorage.getItem("client_id");
    expect(clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(apiRequest).toHaveBeenCalledWith("/comments/fetch?bus_line_id=875A-10.1&page=1&limit=10", {
      headers: { "x-client-id": clientId },
    });
    expect(result.current.comments).toEqual([C1, C2]);
  });

  it("CO-02 (CB+CP) client_id já salvo é reaproveitado; página e limite vão na URL [G1-F]", async () => {
    localStorage.setItem("client_id", "aparelho-1");
    await mountWith([], 2, 100);
    expect(apiRequest).toHaveBeenCalledWith("/comments/fetch?bus_line_id=875A-10.1&page=2&limit=100", {
      headers: { "x-client-id": "aparelho-1" },
    });
    expect(localStorage.getItem("client_id")).toBe("aparelho-1");
  });

  it("CO-03 (CB) erro ao buscar -> mensagem e lista vazia [catch de fetchComments]", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Erro 500 na API"));
    const { result } = renderHook(() => useComments("X.1"));
    await waitFor(() => expect(result.current.error).toBe("Erro 500 na API"));
    expect(result.current.comments).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("CO-04 (CB) criar comentário -> POST /comments/add e o novo entra no topo da lista", async () => {
    const { result } = await mountWith([C1]);
    const created = { id: 3, body: "ônibus limpo & rápido" };
    apiRequest.mockResolvedValueOnce(created);
    let returned;
    await act(async () => { returned = await result.current.createComment("ônibus limpo & rápido"); });
    expect(apiRequest).toHaveBeenLastCalledWith(
      "/comments/add?body=%C3%B4nibus+limpo+%26+r%C3%A1pido&bus_line_id=875A-10.1",
      { method: "POST" }
    );
    expect(returned).toEqual(created);
    expect(result.current.comments).toEqual([created, C1]);
    expect(result.current.isCreating).toBe(false);
  });

  it("CO-05 (CB) erro ao criar -> devolve null, guarda a mensagem e não mexe na lista", async () => {
    const { result } = await mountWith([C1]);
    apiRequest.mockRejectedValueOnce(new Error("bus_line_id: inválido"));
    let returned;
    await act(async () => { returned = await result.current.createComment("x"); });
    expect(returned).toBeNull();
    expect(result.current.error).toBe("bus_line_id: inválido");
    expect(result.current.comments).toEqual([C1]);
  });

  it("CO-06 (CB) reagir -> POST /comments/interact com X-Client-Id e só o comentário reagido muda [M1-V/F]", async () => {
    localStorage.setItem("client_id", "aparelho-1");
    const { result } = await mountWith([C1, C2]);
    const updated = { ...C2, helpful_count: 1, my_reaction: "positive" };
    apiRequest.mockResolvedValueOnce(updated);
    await act(async () => { await result.current.interactWithComment(2, "positive"); });
    expect(apiRequest).toHaveBeenLastCalledWith("/comments/interact?comment_id=2&interaction_type=positive", {
      method: "POST",
      headers: { "x-client-id": "aparelho-1" },
    });
    expect(result.current.comments).toEqual([C1, updated]);
    expect(result.current.isInteracting).toBe(false);
  });

  it("CO-07 (CB) erro ao reagir -> devolve null e guarda a mensagem", async () => {
    const { result } = await mountWith([C1]);
    apiRequest.mockRejectedValueOnce(new Error("Comentário não encontrado"));
    let returned;
    await act(async () => { returned = await result.current.interactWithComment(99, "negative"); });
    expect(returned).toBeNull();
    expect(result.current.error).toBe("Comentário não encontrado");
  });

  it("CO-08 (CB) trocar de linha busca de novo", async () => {
    apiRequest.mockResolvedValue([]);
    const { rerender } = renderHook(({ id }) => useComments(id), { initialProps: { id: "A.1" } });
    rerender({ id: "B.2" });
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(2));
    expect(apiRequest.mock.calls[1][0]).toContain("bus_line_id=B.2");
  });
});

describe("useLineSearch", () => {
  it("LN-01 (CB+CP) termo só com espaços -> lista vazia, sem requisição [W1-V]", async () => {
    const { result } = renderHook(() => useLineSearch());
    await act(async () => { await result.current.searchLines("   "); });
    expect(apiRequest).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
  });

  it("LN-02 (CB) termo com espaços nas pontas -> busca o termo limpo e devolve a lista [W1-F]", async () => {
    apiRequest.mockResolvedValueOnce([{ bus_line_code: "875A-10" }]);
    const { result } = renderHook(() => useLineSearch());
    let returned;
    await act(async () => { returned = await result.current.searchLines(" 875 "); });
    expect(apiRequest).toHaveBeenCalledWith("/maps/fetch_bus_lines", { params: { search: "875" } });
    expect(returned).toEqual([{ bus_line_code: "875A-10" }]);
    expect(result.current).toMatchObject({ results: returned, isLoading: false, error: null });
  });

  it("LN-03 (CB) erro -> null, lista vazia e mensagem", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Erro 502 na API"));
    const { result } = renderHook(() => useLineSearch());
    let returned;
    await act(async () => { returned = await result.current.searchLines("875"); });
    expect(returned).toBeNull();
    expect(result.current).toMatchObject({ results: [], error: "Erro 502 na API" });
  });
});

describe("useSubmitRating", () => {
  it("SB-01 (CB) envio aceito -> { ok: true, data } e estado com os dados", async () => {
    const createRating = vi.fn(async () => ({ id: 7 }));
    const { result } = renderHook(() => useSubmitRating(createRating));
    let returned;
    await act(async () => { returned = await result.current.submit({ a: 1 }); });
    expect(createRating).toHaveBeenCalledWith({ a: 1 });
    expect(returned).toEqual({ ok: true, data: { id: 7 } });
    expect(result.current).toMatchObject({ loading: false, error: null, data: { id: 7 } });
  });

  it("SB-02 (CB) envio recusado -> { ok: false, error } e estado com o erro", async () => {
    const { result } = renderHook(() => useSubmitRating(async () => { throw new Error("section_end: deve ser maior"); }));
    let returned;
    await act(async () => { returned = await result.current.submit({}); });
    expect(returned).toEqual({ ok: false, error: "section_end: deve ser maior" });
    expect(result.current).toMatchObject({ loading: false, error: "section_end: deve ser maior", data: null });
  });
});
