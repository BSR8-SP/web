import { apiRequest } from "./http";

export function getMapRatings(signal) {
  return apiRequest("/statistics/map", { signal });
}

/** Estatísticas gerais da linha: médias, médias por hora e problemas mais citados. */
export function fetchBusLineStatistics(spec, signal) {
  return apiRequest("/statistics/bus-line", { method: "POST", body: spec, signal });
}

/** Médias por trecho (par de paradas consecutivas), para colorir o mapa. */
export function fetchBusLineMap(spec, signal) {
  return apiRequest("/statistics/bus-line-map", { method: "POST", body: spec, signal });
}
