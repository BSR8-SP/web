// Helper HTTP para falar com o backend FastAPI.
// Com VITE_API_URL vazio (proxy do Vite), as URLs são relativas à origem da página.

const API_URL = (
    import.meta.env.VITE_API_URL ?? "https://ranked-brunch-send.ngrok-free.dev"
  ).replace(/\/$/, "");
  
  // O FastAPI devolve erros de validação (422) como uma lista em `detail`:
  // [{ loc: ["body", "campo"], msg: "..." }]. Transformamos em texto legível,
  // o que ajuda a descobrir qual campo o backend recusou.
  async function readError(response) {
    let detail = null;
    try {
      detail = (await response.json()).detail;
    } catch {
      /* corpo não era JSON */
    }
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map(({ loc = [], msg }) => {
          const field = loc.filter((part) => part !== "body").join(".");
          return field ? `${field}: ${msg}` : msg;
        })
        .join("; ");
    }
    return `Erro ${response.status} na API`;
  }
  
  export async function apiRequest(path, { method = "GET", params, body, signal, headers = {} } = {}) {
    const url = new URL(`${API_URL}${path}`, window.location.origin);
    if (params) {
      Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    }
  
    const hasBody = body !== undefined;
    let response;
    try {
      response = await fetch(url, {
        method,
        signal,
        headers: {
          Accept: "application/json",
          ...(hasBody && { "Content-Type": "application/json" }),
          // Desliga a página de aviso do ngrok gratuito.
          "ngrok-skip-browser-warning": "true",
          ...headers,
        },
        body: hasBody ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      if (error.name === "AbortError") throw error;
      throw new Error("Não foi possível conectar ao servidor.");
    }
  
    if (!response.ok) throw new Error(await readError(response));
    return response.json();
  }
  