import { useCallback, useState } from "react";

/**
 * const { submit, loading, error } = useSubmitLateRating();
 * const result = await submit(payload);   // { ok: true, data } | { ok: false, error }
 */
export function useSubmitRating(createRating) {
  const [state, setState] = useState({ loading: false, error: null, data: null });

  const submit = useCallback(async (payload) => {
    setState({ loading: true, error: null, data: null });
    try {
      const data = await createRating(payload);
      setState({ loading: false, error: null, data });
      return { ok: true, data };
    } catch (error) {
      setState({ loading: false, error: error.message, data: null });
      return { ok: false, error: error.message };
    }
  }, []);

  return { submit, loading: state.loading, error: state.error, data: state.data };
}
