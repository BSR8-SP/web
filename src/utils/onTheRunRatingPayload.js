/** Field that the form leaves empty but the backend needs. Retorns text or null. */
export function getOnTheRunReportError({ line }) {
  if (!line) return "Selecione a linha e o sentido.";
  return null;
}

/**
 * Form -> OnTheRunRatingCreate.
 *  - line:  { code, direction, ... }
 */
export function buildOnTheRunRatingPayload({
  line,
  latitude,
  longitude,
  crowdedness,
}) {
  return {
    bus_line_id: `${line.code}.${line.direction}`,
    latitude: latitude,
    longitude: longitude,
    crowdedness: crowdedness,
  };
}
