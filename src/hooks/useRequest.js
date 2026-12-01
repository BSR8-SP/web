import { useEffect, useState } from "react";

const IDLE = { data: null, loading: false, error: null };

/**
 * Executa fetcher(params, signal) sempre que `params` mudar (comparação por
 * conteúdo, via JSON). Com params = null/undefined, a requisição fica desligada.
 *
 * - cancela a requisição anterior quando os parâmetros mudam
 * - mantém os dados antigos na tela enquanto os novos carregam (sem piscar)
 * - `fetcher` precisa ser estável (uma função definida fora do componente)
 */
export function useRequest(fetcher, params) {
  const key = params == null ? null : JSON.stringify(params);
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    if (key === null) {
      setState(IDLE);
      return;
    }

    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));

    fetcher(JSON.parse(key), controller.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        setState({ data: null, loading: false, error: error.message });
      });

    return () => controller.abort();
  }, [fetcher, key]);

  return state;
}
