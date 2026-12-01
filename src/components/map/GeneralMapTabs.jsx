import { useEffect, useState } from "react";
import bbox from "@turf/bbox";
import { BusFront, CarFront } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { getMapRatings } from "../../services/statistics";
import { validRating } from "../../utils/mapStatistics";
import GeneralStatisticsMap from "./GeneralStatisticsMap";

export default function GeneralMapTabs() {
  const [metric, setMetric] = useState("crowdedness");
  const [ratings, setRatings] = useState([]);
  const [districts, setDistricts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadMap() {
      try {
        const [mapRatings, response] = await Promise.all([
          getMapRatings(controller.signal),
          fetch("/data/sao_paulo_districts.geojson", { signal: controller.signal }),
        ]);
        if (!response.ok) throw new Error("Não foi possível carregar os distritos.");
        const districtData = await response.json();
        setRatings(mapRatings);
        setDistricts({
          ...districtData,
          features: districtData.features.map((feature) => ({ ...feature, bbox: bbox(feature) })),
        });
      } catch (loadError) {
        if (loadError.name !== "AbortError") setError(loadError.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadMap();
    return () => controller.abort();
  }, []);

  return (
    <section className="general-map-section" aria-label="Mapa geral">
      <Tabs value={metric} onValueChange={setMetric}>
        <div className="general-map-header">
          <div><p className="general-map-eyebrow">SÃO PAULO</p><h1>Mapa geral</h1></div>
          <TabsList className="general-map-tabs" aria-label="Tipo de avaliação">
            <TabsTrigger value="crowdedness"><BusFront aria-hidden="true" /> Lotação</TabsTrigger>
            <TabsTrigger value="traffic_quality"><CarFront aria-hidden="true" /> Trânsito</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value={metric}>
          {loading && <p className="general-map-status" role="status">Carregando avaliações...</p>}
          {error && <p className="general-map-status general-map-error" role="alert">{error}</p>}
          {!loading && !error && !ratings.some((rating) => validRating(rating[metric])) && <p className="general-map-status">Ainda não há avaliações disponíveis para esta categoria.</p>}
          <GeneralStatisticsMap districts={districts} ratings={ratings} metric={metric} />
        </TabsContent>
      </Tabs>
    </section>
  );
}