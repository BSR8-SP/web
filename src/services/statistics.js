import { apiRequest } from "./http";

export function getMapRatings(signal) {
  return apiRequest("/statistics/map", { signal });
}