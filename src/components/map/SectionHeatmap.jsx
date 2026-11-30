import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { canEndAt, sliceRoute } from "../../utils/routeSlice";
import { NO_DATA_COLOR, SCORE_GRADIENT, formatScore, scoreColor } from "../../utils/scores";
import "leaflet/dist/leaflet.css";

const METRICS = {
  crowdedness: {
    field: "average_crowdedness",
    label: "Lotação",
    worst: "Lotado",
    best: "Vazio",
  },
  traffic: {
    field: "average_traffic_quality",
    label: "Trânsito",
    worst: "Muito trânsito",
    best: "Sem trânsito",
  },
};

const labelClass = "flex min-w-0 flex-col gap-1 text-sm font-medium";
const selectClass =
  "w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm " +
  "focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 " +
  "disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400";
const messageClass = "text-sm text-muted-foreground";

const toLatLng = ([lng, lat]) => [lat, lng];

function RouteViewport({ features }) {
  const map = useMap();
  useEffect(() => {
    if (features.length === 0) return;
    const bounds = L.geoJSON({ type: "FeatureCollection", features }).getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
  }, [features, map]);
  return null;
}

/**
 * Props:
 *   features, stops, routeIndex       rota da linha (useBusRoute + buildRouteIndex)
 *   routeLoading, routeError
 *   values                            resposta de /statistics/bus-line-map (ou null)
 *   valuesLoading, valuesError
 *   start/setStart, end/setEnd        trecho escolhido (paradas), filtro do resto da página
 */
export default function SectionHeatmap({
  features, stops, routeIndex, routeLoading, routeError,
  values, valuesLoading, valuesError,
  start, setStart, end, setEnd,
}) {
  const [metric, setMetric] = useState("crowdedness");
  const { field, label, worst, best } = METRICS[metric];

  const startIndex = stops.findIndex((stop) => stop.key === start?.key);
  const endIndex = stops.findIndex((stop) => stop.key === end?.key);
  const hasSelection = startIndex !== -1 && endIndex !== -1;

  // Traçado da linha inteira em azul escuro ("sem dados"). Os trechos com nota são pintados por cima,
  // então qualquer trecho que o backend não devolva continua visível.
  const basePath = useMemo(
    () => (routeIndex ? routeIndex.coordinates.map(toLatLng) : []),
    [routeIndex]
  );

  // Cada item do backend é um par de paradas consecutivas (section_start -> section_end).
  // Recortamos o traçado entre as duas para saber onde pintar.
  const sections = useMemo(() => {
    if (!routeIndex || !values?.values) return [];
    const indexBySequence = new Map(stops.map((stop, index) => [stop.sequence, index]));

    return values.values.flatMap((item) => {
      const from = indexBySequence.get(item.section_start);
      const to = indexBySequence.get(item.section_end);
      if (from === undefined || to === undefined) return [];
      const path = sliceRoute(routeIndex, from, to);
      if (!path) return [];
      return [{ id: `${item.section_start}-${item.section_end}`, from, to, item, path: path.map(toLatLng) }];
    });
  }, [routeIndex, stops, values]);

  function handleStartChange(event) {
    const nextStart = stops.find((stop) => stop.key === event.target.value) ?? null;
    const nextIndex = stops.indexOf(nextStart);
    setStart(nextStart);
    // sem início, ou fim que deixou de ser válido: limpa o fim
    if (!nextStart || (endIndex !== -1 && !canEndAt(stops, false, nextIndex, endIndex))) {
      setEnd(null);
    }
  }

  function handleEndChange(event) {
    setEnd(stops.find((stop) => stop.key === event.target.value) ?? null);
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Mapa da linha</CardTitle>
        <CardDescription>
          Média por trecho no dia e horário escolhidos. Escolha um trecho para filtrar o restante da página.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Tabs value={metric} onValueChange={setMetric}>
          <TabsList>
            <TabsTrigger className="cursor-pointer" value="crowdedness">Lotação do ônibus</TabsTrigger>
            <TabsTrigger className="cursor-pointer" value="traffic">Trânsito</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            Início do trecho
            <select
              value={start?.key ?? ""}
              onChange={handleStartChange}
              disabled={stops.length === 0}
              className={`
                cursor-pointer
                ${selectClass}
              `}
            >
              <option value="">Linha inteira</option>
              {stops.map((stop) => (
                <option key={stop.key} value={stop.key}>{stop.name}</option>
              ))}
            </select>
          </label>

          <label className={labelClass}>
            Fim do trecho
            <select
              value={end?.key ?? ""}
              onChange={handleEndChange}
              disabled={!start}
              className={`
                cursor-pointer
                ${selectClass}
              `}
            >
              <option value="">Escolher uma parada</option>
              {stops.map((stop, index) => (
                <option
                  key={stop.key}
                  value={stop.key}
                  disabled={!canEndAt(stops, false, startIndex, index)}
                >
                  {stop.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {start && !end && (
          <p className={messageClass}>Escolha também a parada final para filtrar pelo trecho.</p>
        )}
        {routeLoading && <p className={messageClass}>Carregando rota…</p>}
        {routeError && <p role="alert" className="text-sm text-destructive">Erro ao carregar a rota: {routeError}</p>}
        {valuesLoading && <p className={messageClass}>Carregando médias…</p>}
        {valuesError && <p role="alert" className="text-sm text-destructive">Erro ao carregar as médias: {valuesError}</p>}

        <MapContainer
          center={[-23.5505, -46.6333]}
          zoom={12}
          className="relative z-0 isolate h-96 w-full overflow-hidden rounded-lg border"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <RouteViewport features={features} />

          {basePath.length > 1 && (
            <Polyline positions={basePath} pathOptions={{ color: NO_DATA_COLOR, weight: 6, opacity: 1 }} />
          )}

          {sections.map((section) => {
            const value = section.item[field];
            // com trecho escolhido, os demais ficam esmaecidos
            const inside = !hasSelection || (section.from >= startIndex && section.to <= endIndex);
            return (
              <Polyline
                key={section.id}
                positions={section.path}
                pathOptions={{
                  color: scoreColor(value),
                  weight: 6,
                  opacity: inside ? 1 : 0.3,
                }}
              >
                <Tooltip sticky>
                  <div>
                    <strong>{stops[section.from].name} → {stops[section.to].name}</strong>
                    <br />
                    {label}: {value == null ? "sem dados" : `${formatScore(value)} de 5`}
                  </div>
                </Tooltip>
              </Polyline>
            );
          })}

          {start && (
            <CircleMarker
              center={toLatLng(start.coordinates)}
              radius={8}
              pathOptions={{ color: "#167a52", fillColor: "#fff", fillOpacity: 1, weight: 3 }}
            >
              <Tooltip>Início: {start.name}</Tooltip>
            </CircleMarker>
          )}
          {end && (
            <CircleMarker
              center={toLatLng(end.coordinates)}
              radius={8}
              pathOptions={{ color: "#b33a3a", fillColor: "#fff", fillOpacity: 1, weight: 3 }}
            >
              <Tooltip>Fim: {end.name}</Tooltip>
            </CircleMarker>
          )}
        </MapContainer>

        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          <div className="h-2 w-full rounded" style={{ background: SCORE_GRADIENT }} />
          <div className="flex justify-between">
            <span>{worst}</span>
            <span>{best}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-block h-1.5 w-6 rounded" style={{ backgroundColor: NO_DATA_COLOR }} />
            Sem dados
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
