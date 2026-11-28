import { useCallback, useState } from "react";
import { createLateRating } from "../services/ratings";

/**
 * const { submit, loading, error } = useSubmitLateRating();
 * const result = await submit(payload);   // { ok: true, data } | { ok: false, error }
 *
 * `submit` devolve o resultado em vez de lançar erro: assim quem chama não depende
 * do estado `error` (que só atualiza no próximo render) logo depois do await.
 */
export function useSubmitLateRating() {
  const [state, setState] = useState({ loading: false, error: null, data: null });

  const submit = useCallback(async (payload) => {
    setState({ loading: true, error: null, data: null });
    try {
      const data = await createLateRating(payload);
      setState({ loading: false, error: null, data });
      return { ok: true, data };
    } catch (error) {
      setState({ loading: false, error: error.message, data: null });
      return { ok: false, error: error.message };
    }
  }, []);

  return { submit, loading: state.loading, error: state.error, data: state.data };
}
