import { useEffect, useState } from "react";
import { fetchBusLines } from "../services/maps";

const IDLE = { results: [], loading: false, error: null };

/**
 * Busca linhas no backend conforme o texto muda.
 * - debounce: só dispara depois que a pessoa para de digitar
 * - AbortController: cancela a requisição anterior, então uma resposta
 *   antiga nunca sobrescreve uma mais nova
 */
export function useBusLineSearch(term, delay = 300) {
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    const search = term.trim();
    if (!search) {
      setState(IDLE);
      return;
    }

    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));

    const timer = setTimeout(async () => {
      try {
        const results = await fetchBusLines(search, controller.signal);
        setState({ results, loading: false, error: null });
      } catch (error) {
        if (error.name === "AbortError") return;
        setState({ results: [], loading: false, error: error.message });
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, delay]);

  return state;
}
