import { useEffect, useState } from "react";
import { fetchRoute } from "../services/maps";

// Constante fora do hook para manter a mesma referência entre renders
// (evita recalcular os useMemo que dependem de features/stops).
const EMPTY = { features: [], stops: [], loading: false, error: null };

export function useBusRoute(lineCode, direction) {
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!lineCode || !direction) {
      setState(EMPTY);
      return;
    }

    const controller = new AbortController();
    setState({ ...EMPTY, loading: true });

    fetchRoute(lineCode, direction, controller.signal)
      .then(({ features, stops }) => setState({ features, stops, loading: false, error: null }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        setState({ ...EMPTY, error: error.message });
      });

    return () => controller.abort();
  }, [lineCode, direction]);

  return state;
}
