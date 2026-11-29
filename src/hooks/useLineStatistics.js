import { fetchBusLines } from "../services/maps";
import { fetchBusLineMap, fetchBusLineStatistics } from "../services/statistics";
import { useRequest } from "./useRequest";

// Busca a linha pelo código (ex.: "177H-10") e escolhe o item do sentido pedido.
// Dá o nome do sentido (origem -> destino) e a flag `circular`.
async function lookupLine({ code, direction }, signal) {
  const lines = await fetchBusLines(code, signal);
  return lines.find((line) => line.code === code && line.direction === direction) ?? null;
}

/** parsed: { code, direction } ou null */
export function useBusLineInfo(parsed) {
  const { data, loading, error } = useRequest(lookupLine, parsed);
  return { line: data, loading, error };
}

/** spec: corpo de /statistics/bus-line, ou null para não buscar. */
export function useBusLineStatistics(spec) {
  return useRequest(fetchBusLineStatistics, spec);
}

/** spec: corpo de /statistics/bus-line-map, ou null para não buscar. */
export function useBusLineMap(spec) {
  return useRequest(fetchBusLineMap, spec);
}
