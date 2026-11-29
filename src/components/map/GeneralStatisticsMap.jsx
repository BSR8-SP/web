import { useEffect, useMemo, useState } from "react";
import { GeoJSON, MapContainer, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { districtAverages, districtZones, ratingColor, zoneSize } from "../../utils/mapStatistics";

const DETAIL_ZOOM = 13;

function MapEvents({ onViewportChange }) {
  function updateViewport(map) {
    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const size = zoneSize(zoom);
    const next = {
      zoom,
      bounds: [
        Math.floor(bounds.getWest() / size) * size,
        Math.floor(bounds.getSouth() / size) * size,
        Math.ceil(bounds.getEast() / size) * size,
        Math.ceil(bounds.getNorth() / size) * size,
      ],
    };
    onViewportChange((previous) => previous.zoom === next.zoom && previous.bounds?.every((value, index) => value === next.bounds[index]) ? previous : next);
  }

  const map = useMapEvents({ moveend: () => updateViewport(map), resize: () => updateViewport(map) });

  useEffect(() => {
    const bounds = map.getBounds();
    onViewportChange({ zoom: map.getZoom(), bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()] });
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, onViewportChange]);

  return null;
}

export default function GeneralStatisticsMap({ districts, ratings, metric }) {
  const [viewport, setViewport] = useState({ zoom: 11, bounds: null });
  const detailed = viewport.zoom >= DETAIL_ZOOM;
  const districtFeatures = useMemo(
    () => districts && !detailed ? districtAverages(districts, ratings, metric) : [],
    [districts, ratings, metric, detailed]
  );
  const zoneFeatures = useMemo(
    () => districts && detailed && viewport.bounds ? districtZones(districts, ratings, metric, viewport.bounds, viewport.zoom) : [],
    [districts, ratings, metric, detailed, viewport]
  );
  const features = detailed ? zoneFeatures : districtFeatures;

  return (
    <div className="general-map-frame">
      <MapContainer center={[-23.55, -46.63]} zoom={11} minZoom={9} className="general-map-canvas" aria-label="Mapa de avaliações de São Paulo">
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <MapEvents onViewportChange={setViewport} />
        {features.map((feature) => (
          <GeoJSON
            key={`${metric}-${feature.properties.zoneKey ?? feature.properties.COD_DIST}-${feature.properties.average}`}
            data={feature}
            style={{ color: "#51645e", weight: detailed ? 0.7 : 1, fillColor: ratingColor(feature.properties.average), fillOpacity: feature.properties.average == null ? 0.18 : 0.65 }}
          >
            <Tooltip sticky>
              <strong>{feature.properties.NOME_DIST}</strong><br />
              {feature.properties.average == null ? "Sem avaliações" : `Média: ${feature.properties.average.toFixed(1)} / 5 (${feature.properties.count} avaliações)`}
            </Tooltip>
          </GeoJSON>
        ))}
      </MapContainer>
      <div className="general-map-legend" aria-label="Escala de avaliações">
        <div className="general-map-legend-title">{detailed ? "Média por área" : "Média por distrito"}</div>
        <div className="general-map-scale" />
        <div className="general-map-scale-labels"><span>1 · Pior</span><span>5 · Melhor</span></div>
        <div className="general-map-no-data"><span /> Sem avaliações</div>
      </div>
    </div>
  );
}