import { apiRequest } from "./http";

/** POST /ratings/late — recebe o objeto já no formato do backend (LateRatingCreate). */
export function createLateRating(payload, signal) {
  return apiRequest("/ratings/late", { method: "POST", body: payload, signal });
}
