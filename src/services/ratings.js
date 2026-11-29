import { apiRequest } from "./http";

/** POST /ratings/late — receives the object in the backend format (LateRatingCreate). */
export function createLateRating(payload, signal) {
  return apiRequest("/ratings/late", { method: "POST", body: payload, signal });
}

/** POST /ratings/late — receives the object in the backend format (onTheRunRatingCreate). */
export function createOnTheRunRating(payload, signal) {
    return apiRequest("/ratings/on-the-run", { method: "POST", body: payload, signal });
  }
