import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import bbox from "@turf/bbox";
import bboxClip from "@turf/bbox-clip";
import area from "@turf/area";

export function validRating(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 5;
}

export function ratingColor(value) {
  if (!validRating(value)) return "#cbd5d1";
  const stops = [[190, 62, 53], [231, 160, 62], [49, 145, 105]];
  const position = (value - 1) / 2;
  const index = Math.min(Math.floor(position), 1);
  const fraction = position - index;
  return `rgb(${stops[index].map((channel, i) => Math.round(channel + (stops[index + 1][i] - channel) * fraction)).join(", ")})`;
}

export function districtAverages(districts, ratings, metric) {
  return districts.features.map((feature) => {
    const scores = new Map();
    for (const rating of ratings) {
      if (!validRating(rating[metric]) || !Number.isFinite(rating.longitude) || !Number.isFinite(rating.latitude)) continue;
      if (booleanPointInPolygon([rating.longitude, rating.latitude], feature)) {
        scores.set(rating.id, rating[metric]);
      }
    }
    const values = [...scores.values()];
    return {
      ...feature,
      properties: {
        ...feature.properties,
        average: values.length ? values.reduce((sum, score) => sum + score, 0) / values.length : null,
        count: values.length,
      },
    };
  });
}

export function zoneSize(zoom) {
  return 0.04 / 2 ** Math.min(Math.max(Math.floor((zoom - 13) / 2), 0), 2);
}

export function districtZones(districts, ratings, metric, bounds, zoom) {
  const size = zoneSize(zoom);
  const zones = [];

  for (const district of districts.features) {
    const districtBounds = district.bbox ?? bbox(district);
    const west = Math.max(bounds[0], districtBounds[0]);
    const south = Math.max(bounds[1], districtBounds[1]);
    const east = Math.min(bounds[2], districtBounds[2]);
    const north = Math.min(bounds[3], districtBounds[3]);
    if (west >= east || south >= north) continue;
    const firstColumn = Math.floor(west / size);
    const lastColumn = Math.floor(east / size);
    const firstRow = Math.floor(south / size);
    const lastRow = Math.floor(north / size);

    const scoresByCell = new Map();
    for (const rating of ratings) {
      const { longitude, latitude } = rating;
      if (!validRating(rating[metric]) || !Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;
      const column = Math.floor(longitude / size);
      const row = Math.floor(latitude / size);
      if (column < firstColumn || column > lastColumn || row < firstRow || row > lastRow) continue;
      if (!booleanPointInPolygon([longitude, latitude], district)) continue;
      const cellKey = `${column}:${row}`;
      if (!scoresByCell.has(cellKey)) scoresByCell.set(cellKey, new Map());
      scoresByCell.get(cellKey).set(rating.id, rating[metric]);
    }

    for (let column = firstColumn; column <= lastColumn; column += 1) {
      for (let row = firstRow; row <= lastRow; row += 1) {
        const cellBounds = [column * size, row * size, (column + 1) * size, (row + 1) * size];
        const clipped = bboxClip(district, cellBounds);
        if (area(clipped) <= 0) continue;
        const values = [...(scoresByCell.get(`${column}:${row}`)?.values() ?? [])];
        zones.push({
          ...clipped,
          properties: {
            ...district.properties,
            zoneKey: `${district.properties.COD_DIST}:${zoom}:${column}:${row}`,
            average: values.length ? values.reduce((sum, score) => sum + score, 0) / values.length : null,
            count: values.length,
          },
        });
      }
    }
  }
  return zones;
}