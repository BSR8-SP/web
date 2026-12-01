// Recorta o traçado de uma linha entre duas paradas, sem busca de caminho.
//
// Ideia: cada parada é "ancorada" num ponto da LineString, e as âncoras são
// escolhidas de modo que a ordem das paradas seja respeitada ao longo do
// traçado (a parada i fica sempre depois da parada i-1). Assim, trechos que o
// ônibus percorre duas vezes (ida e volta pela mesma rua) não confundem o
// recorte, e linhas circulares funcionam porque a primeira e a última parada
// ancoram no começo e no fim do traçado, mesmo estando no mesmo lugar.
//
// Uso:
//   const index = buildRouteIndex(routeFeatures, stops, { circular: line.circular }); // 1x por rota
//   const path  = sliceRoute(index, startIndex, endIndex); // a cada seleção
//
// `stops` precisa estar na ordem do percurso e ter { coordinates: [lng, lat] }.

const METERS_PER_DEG_LAT = 110574;
const METERS_PER_DEG_LNG = 111320; // no equador; corrigido pelo cos(lat)
const SAME_STOP_METERS = 30; // primeira e última parada dentro disso = linha circular

function flattenLines(features) {
  const coordinates = [];
  for (const feature of features) {
    const geometry = feature.geometry;
    const parts =
      geometry.type === "MultiLineString" ? geometry.coordinates : [geometry.coordinates];
    for (const part of parts) {
      for (const point of part) coordinates.push(point);
    }
  }
  return coordinates;
}

// lng/lat -> metros num plano local (suficiente para uma cidade)
function makeProjector(referenceLat) {
  const kx = METERS_PER_DEG_LNG * Math.cos((referenceLat * Math.PI) / 180);
  return ([lng, lat]) => [lng * kx, lat * METERS_PER_DEG_LAT];
}

function projectOnSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  return { t, distance: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)) };
}

/**
 * Para cada parada, escolhe um segmento do traçado minimizando a soma das
 * distâncias parada -> traçado, com a restrição de que a ordem das paradas
 * seja respeitada (programação dinâmica, O(paradas x segmentos)).
 * Retorna, por parada, { segment, t, point, distance } ou null se falhar.
 */
function anchorStops(coordinates, points, stopPoints) {
  const segmentCount = points.length - 1;
  const stopCount = stopPoints.length;
  const tByStop = [];
  const distanceByStop = [];
  const backByStop = [];
  let previousCost = null;

  for (let i = 0; i < stopCount; i++) {
    const t = new Float64Array(segmentCount);
    const distance = new Float64Array(segmentCount);
    const cost = new Float64Array(segmentCount);
    const back = new Int32Array(segmentCount).fill(-1);

    for (let s = 0; s < segmentCount; s++) {
      const projection = projectOnSegment(stopPoints[i], points[s], points[s + 1]);
      t[s] = projection.t;
      distance[s] = projection.distance;
    }

    if (i === 0) {
      cost.set(distance);
    } else {
      const previousT = tByStop[i - 1];
      let bestCost = Infinity; // melhor custo da parada anterior em segmentos < s
      let bestSegment = -1;
      for (let s = 0; s < segmentCount; s++) {
        let candidateCost = bestCost;
        let candidateSegment = bestSegment;
        // mesmo segmento: só vale se a parada anterior ficou antes nele
        if (previousCost[s] < candidateCost && previousT[s] <= t[s]) {
          candidateCost = previousCost[s];
          candidateSegment = s;
        }
        cost[s] = distance[s] + candidateCost;
        back[s] = candidateSegment;
        if (previousCost[s] < bestCost) {
          bestCost = previousCost[s];
          bestSegment = s;
        }
      }
    }

    tByStop.push(t);
    distanceByStop.push(distance);
    backByStop.push(back);
    previousCost = cost;
  }

  let segment = 0;
  for (let s = 1; s < segmentCount; s++) {
    if (previousCost[s] < previousCost[segment]) segment = s;
  }
  if (!Number.isFinite(previousCost[segment])) return null;

  const anchors = new Array(stopCount);
  for (let i = stopCount - 1; i >= 0; i--) {
    const t = tByStop[i][segment];
    const a = coordinates[segment];
    const b = coordinates[segment + 1];
    anchors[i] = {
      segment,
      t,
      point: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])],
      distance: distanceByStop[i][segment], // metros entre a parada e o traçado
    };
    segment = backByStop[i][segment];
  }
  return anchors;
}

/**
 * Prepara o índice de uma rota. Retorna null se não houver dados suficientes.
 * options.circular: flag da linha vinda do backend. Ela manda; a checagem pela
 * geometria (mesma parada no início e no fim) fica como reforço.
 */
export function buildRouteIndex(features, stops, { circular: knownCircular = false } = {}) {
  const coordinates = flattenLines(features);
  if (coordinates.length < 2 || stops.length === 0) return null;

  const project = makeProjector(coordinates[0][1]);
  const anchors = anchorStops(
    coordinates,
    coordinates.map(project),
    stops.map((stop) => project(stop.coordinates))
  );
  if (!anchors) return null;

  // Circular: a flag do backend, ou o ônibus termina onde começou.
  const first = stops[0];
  const last = stops[stops.length - 1];
  const [fx, fy] = project(first.coordinates);
  const [lx, ly] = project(last.coordinates);
  const circular =
    stops.length > 2 &&
    (knownCircular ||
      (first.code != null && first.code === last.code) ||
      Math.hypot(fx - lx, fy - ly) <= SAME_STOP_METERS);

  return { coordinates, anchors, circular };
}

function dedupe(points) {
  return points.filter(
    (point, i) => i === 0 || point[0] !== points[i - 1][0] || point[1] !== points[i - 1][1]
  );
}

/**
 * Trecho percorrido do início (fromStop) ao fim (toStop), como lista de
 * [lng, lat], ou null se não for possível.
 *  - toStop > fromStop: trecho normal.
 *  - toStop < fromStop em linha circular: o ônibus passa pelo fim do percurso,
 *    volta ao começo e segue até a parada de destino.
 */
export function sliceRoute(routeIndex, fromStop, toStop) {
  if (!routeIndex || fromStop === toStop) return null;
  const { coordinates, anchors, circular } = routeIndex;
  const from = anchors[fromStop];
  const to = anchors[toStop];
  if (!from || !to) return null;

  let points;
  if (toStop > fromStop) {
    points = [from.point, ...coordinates.slice(from.segment + 1, to.segment + 1), to.point];
  } else if (circular) {
    points = [
      from.point,
      ...coordinates.slice(from.segment + 1),
      ...coordinates.slice(0, to.segment + 1),
      to.point,
    ];
  } else {
    return null;
  }

  points = dedupe(points);
  return points.length > 1 ? points : null;
}

/**
 * Se a parada de índice endIndex pode ser o fim do trecho que começa em
 * startIndex. Em linha circular, paradas "antes" do início também valem
 * (o ônibus dá a volta), exceto a mesma parada física do início.
 */
export function canEndAt(stops, circular, startIndex, endIndex) {
  if (startIndex === -1) return true;
  if (endIndex === startIndex) return false;
  if (endIndex > startIndex) return true;
  if (!circular) return false;
  const endCode = stops[endIndex].code;
  return endCode == null || endCode !== stops[startIndex].code;
}
