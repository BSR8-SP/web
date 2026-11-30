// Casos HT-01 a HT-09. Nível: unitário (fetch substituído por um dublê).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DEFAULT_API = "https://ranked-brunch-send.ngrok-free.dev";
const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

let fetchMock;
async function load(envUrl) {
  vi.resetModules();
  if (envUrl !== undefined) vi.stubEnv("VITE_API_URL", envUrl);
  return (await import("./http")).apiRequest;
}

beforeEach(() => {
  fetchMock = vi.fn(async () => json(200, { ok: true }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("apiRequest", () => {
  it("HT-01 (CB) GET sem params e sem corpo -> URL padrão, sem Content-Type, devolve o JSON [H1-F, H2-F, H4-F]", async () => {
    const apiRequest = await load();
    await expect(apiRequest("/statistics/map")).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${DEFAULT_API}/statistics/map`);
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ Accept: "application/json", "ngrok-skip-browser-warning": "true" });
  });

  it("HT-02 (CB) POST com params, corpo e header extra -> query string, JSON e headers somados [H1-V, H2-V]", async () => {
    const apiRequest = await load();
    await apiRequest("/comments/interact", {
      method: "POST",
      params: { comment_id: 7, interaction_type: "positive" },
      body: { a: 1 },
      headers: { "x-client-id": "abc" },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.searchParams.get("comment_id")).toBe("7");
    expect(url.searchParams.get("interaction_type")).toBe("positive");
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toMatchObject({ "Content-Type": "application/json", "x-client-id": "abc" });
  });

  it("HT-03 (CP) corpo null conta como corpo (só undefined é ausência) [H2-V, limite]", async () => {
    const apiRequest = await load();
    await apiRequest("/x", { method: "POST", body: null });
    expect(fetchMock.mock.calls[0][1].body).toBe("null");
  });

  it("HT-04 (CB) falha de rede -> mensagem de conexão [H3-V, H3a-F]", async () => {
    const apiRequest = await load();
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(apiRequest("/x")).rejects.toThrow("Não foi possível conectar ao servidor.");
  });

  it("HT-05 (CB) requisição cancelada -> repassa o AbortError [H3a-V]", async () => {
    const apiRequest = await load();
    const abort = new DOMException("aborted", "AbortError");
    fetchMock.mockRejectedValueOnce(abort);
    await expect(apiRequest("/x")).rejects.toBe(abort);
  });

  it("HT-06 (CB) erro com detail texto -> o próprio texto [H4-V, E1-F, E2-V]", async () => {
    const apiRequest = await load();
    fetchMock.mockResolvedValueOnce(json(404, { detail: "Linha não encontrada" }));
    await expect(apiRequest("/x")).rejects.toThrow("Linha não encontrada");
  });

  it("HT-07 (CB+CP) erro 422 com lista -> 'campo: msg' por item, sem 'body' e sem campo vazio [E3-V, loc ausente, só 'body']", async () => {
    const apiRequest = await load();
    fetchMock.mockResolvedValueOnce(
      json(422, {
        detail: [
          { loc: ["body", "section_end"], msg: "deve ser maior" },
          { loc: ["query", "page"], msg: "≥ 1" },
          { loc: ["body"], msg: "JSON inválido" },
          { msg: "sem loc" },
        ],
      })
    );
    await expect(apiRequest("/x")).rejects.toThrow("section_end: deve ser maior; query.page: ≥ 1; JSON inválido; sem loc");
  });

  it.each([
    ["corpo não JSON", { ok: false, status: 500, json: async () => { throw new SyntaxError("x"); } }],
    ["detail objeto", json(500, { detail: { x: 1 } })],
  ])("HT-08 (CB) %s -> 'Erro 500 na API' [E1-V, E2-F, E3-F]", async (_, response) => {
    const apiRequest = await load();
    fetchMock.mockResolvedValueOnce(response);
    await expect(apiRequest("/x")).rejects.toThrow("Erro 500 na API");
  });

  it.each([
    ["", `${window.location.origin}/x`],
    ["http://api.test/", "http://api.test/x"],
  ])("HT-09 (CB+CP) VITE_API_URL = %j -> %s (vazio usa a origem; barra final sai) [U1-F]", async (envUrl, expected) => {
    const apiRequest = await load(envUrl);
    await apiRequest("/x");
    expect(String(fetchMock.mock.calls[0][0])).toBe(expected);
  });
});
