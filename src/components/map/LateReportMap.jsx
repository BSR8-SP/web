import { useEffect, useMemo } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import TransitRoute from "./TransitRoute";
import BusLineSearch from "./BusLineSearch";
import { useBusRoute } from "../../hooks/useBusRoute";
import { buildRouteIndex, canEndAt, sliceRoute } from "../../utils/routeSlice";
import "leaflet/dist/leaflet.css";

const labelClass = "flex min-w-0 flex-col gap-1 text-sm font-medium text-gray-700";
const selectClass =
  "w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm " +
  "focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 " +
  "disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400";
const messageClass = "text-sm text-gray-600";
const errorClass = "text-sm text-red-600";

function RouteViewport({ features }) {
  const map = useMap();
  useEffect(() => {
    if (features.length === 0) return;
    const bounds = L.geoJSON({ type: "FeatureCollection", features }).getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
  }, [features, map]);
  return null;
}

const toLatLng = ([lng, lat]) => [lat, lng];

/**
 * Props controladas pelo pai:
 *   line:      objeto da linha escolhida ({ code, label, direction, from, to }) ou null
 *   direction: 1 | 2 | ""  (derivado da linha escolhida)
 *   start/end: paradas { key, name, coordinates: [lng, lat] } ou null
 */
export default function LateReportMap({
  line, setLine,
  direction, setDirection,
  start, setStart,
  end, setEnd,
}) {
  // Geometria e paradas vêm do backend (/maps/fetch_route)
  const { features: routeFeatures, stops, loading, error } = useBusRoute(line?.code, direction);

  // Tudo abaixo é DERIVADO: não vira estado.
  // Ancora cada parada no traçado (1x por rota) e detecta linhas circulares.
  const routeIndex = useMemo(
    () => (routeFeatures.length && stops.length ? buildRouteIndex(routeFeatures, stops, { circular: line?.circular }) : null),
    [routeFeatures, stops, line?.circular]
  );
  const circular = routeIndex?.circular ?? false;

  const startIndex = stops.findIndex((stop) => stop.key === start?.key);
  const endIndex = stops.findIndex((stop) => stop.key === end?.key);

  const path = useMemo(
    () =>
      routeIndex && startIndex !== -1 && endIndex !== -1
        ? sliceRoute(routeIndex, startIndex, endIndex)
        : null,
    [routeIndex, startIndex, endIndex]
  );

  // Escolher (ou limpar) uma linha já define o sentido: cada resultado da busca
  // é um par linha + sentido.
  function handleLineChange(nextLine) {
    setLine(nextLine);
    setDirection(nextLine ? nextLine.direction : "");
    setStart(null);
    setEnd(null);
  }

  function handleStartChange(event) {
    const nextStart = stops.find((stop) => stop.key === event.target.value) ?? null;
    const nextIndex = stops.indexOf(nextStart);
    setStart(nextStart);
    if (endIndex !== -1 && !canEndAt(stops, circular, nextIndex, endIndex)) setEnd(null);
  }

  function handleEndChange(event) {
    setEnd(stops.find((stop) => stop.key === event.target.value) ?? null);
  }

  return (
    <section className="flex w-[90%] max-w-[1000px] min-w-0 flex-col gap-4">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <BusLineSearch value={line} onChange={handleLineChange} />
        </div>

        <label className={labelClass}>
          Início do trecho
          <select
            value={start?.key ?? ""}
            onChange={handleStartChange}
            disabled={!direction || stops.length === 0}
            className={selectClass}
          >
            <option value="">Escolher uma parada</option>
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
            className={selectClass}
          >
            <option value="">Escolher uma parada</option>
            {stops.map((stop, index) => (
              <option key={stop.key} value={stop.key} disabled={!canEndAt(stops, circular, startIndex, index)}>
                {stop.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <p className={messageClass}>Carregando rota…</p>}
      {error && (
        <p role="alert" className={errorClass}>
          Erro ao carregar a rota: {error}
        </p>
      )}
      {line && !loading && !error && stops.length === 0 && (
        <p className={messageClass}>Nenhuma parada disponível para este sentido.</p>
      )}
      {start && end && !path && (
        <p role="alert" className={errorClass}>
          Não foi possível traçar o trecho entre essas paradas.
        </p>
      )}

      <MapContainer
        center={[-23.5505, -46.6333]}
        zoom={12}
        className="relative z-0 isolate h-96 w-full overflow-hidden rounded-lg border border-gray-300"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <RouteViewport features={routeFeatures} />
        <TransitRoute
          routeRef={line?.label}
          routeKey={`${line?.code ?? ""}:${direction}`}
          features={routeFeatures}
          highlightedPath={path}
          highlightKey={`${start?.key ?? ""}:${end?.key ?? ""}`}
        />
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
    </section>
  );
}
