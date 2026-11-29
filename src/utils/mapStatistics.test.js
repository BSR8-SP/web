import assert from "node:assert/strict";
import test from "node:test";
import { districtAverages, districtZones, ratingColor, validRating, zoneSize } from "./mapStatistics.js";

const districts = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    properties: { NOME_DIST: "Centro" },
    geometry: { type: "Polygon", coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] },
  }],
};

test("averages count each rating once per district and ignore invalid values", () => {
  const ratings = [
    { id: 1, latitude: 1, longitude: 1, crowdedness: 2, traffic_quality: null },
    { id: 1, latitude: 1.5, longitude: 1, crowdedness: 2, traffic_quality: null },
    { id: 2, latitude: 1, longitude: 1, crowdedness: 4.8, traffic_quality: 5 },
    { id: 3, latitude: 1, longitude: 1, crowdedness: null, traffic_quality: -1 },
    { id: 4, latitude: 3, longitude: 3, crowdedness: 1, traffic_quality: 1 },
  ];
  const crowdedness = districtAverages(districts, ratings, "crowdedness")[0].properties;
  const traffic = districtAverages(districts, ratings, "traffic_quality")[0].properties;
  assert.equal(crowdedness.count, 2);
  assert.equal(crowdedness.average, 3.4);
  assert.equal(traffic.count, 1);
  assert.equal(traffic.average, 5);
  assert.equal(districtAverages(districts, [], "crowdedness")[0].properties.average, null);
});

test("rating scale accepts continuous values and distinguishes missing data", () => {
  assert.equal(validRating(3.4), true);
  assert.equal(validRating(null), false);
  assert.equal(validRating(0), false);
  assert.notEqual(ratingColor(3.4), ratingColor(3));
  assert.equal(ratingColor(null), "#cbd5d1");
});

test("zones stay inside districts, average distinct reports and refine with zoom", () => {
  const ratings = [
    { id: 1, latitude: 0.005, longitude: 0.005, crowdedness: 2, traffic_quality: 4 },
    { id: 1, latitude: 0.006, longitude: 0.006, crowdedness: 2, traffic_quality: 4 },
    { id: 2, latitude: 0.007, longitude: 0.007, crowdedness: 4.8, traffic_quality: null },
    { id: 3, latitude: 0.005, longitude: 0.045, crowdedness: 5, traffic_quality: 1 },
  ];
  const bounds = [0, 0, 0.079, 0.039];
  const zones = districtZones(districts, ratings, "crowdedness", bounds, 13);
  assert.equal(zones.length, 2);
  assert.deepEqual(zones.map((zone) => zone.properties.count), [2, 1]);
  assert.equal(zones[0].properties.average, 3.4);
  assert.equal(districtZones(districts, ratings, "traffic_quality", bounds, 13)[0].properties.average, 4);
  assert.equal(districtZones(districts, ratings, "crowdedness", bounds, 14).length, 2);
  assert.equal(districtZones(districts, ratings, "crowdedness", bounds, 15).length, 8);
  assert.equal(zoneSize(17), 0.01);
  assert.equal(zoneSize(20), 0.01);
  assert.equal(districtZones(districts, ratings, "crowdedness", [3, 3, 4, 4], 13).length, 0);
  assert.equal(districtZones(districts, ratings, "crowdedness", [0.0065, 0.0065, 0.009, 0.009], 13)[0].properties.average, 3.4);
});