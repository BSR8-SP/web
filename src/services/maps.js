// Cliente da API de mapas (FastAPI).
// Toda a "tradução" entre o formato do backend e o formato que os componentes
// esperam fica aqui (normalizeLine / normalizeRoute).
// normalizeLine e normalizeRoute seguem o formato real devolvido pelo backend.

const API_URL = (
    import.meta.env.VITE_API_URL ?? "https://ranked-brunch-send.ngrok-free.dev"
  ).replace(/\/$/, "");
  
  async function request(path, params, signal) {
    // Com VITE_API_URL vazio (proxy do Vite), a URL é relativa à origem da página.
    const url = new URL(`${API_URL}${path}`, window.location.origin);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  
    const response = await fetch(url, {
      signal,
      headers: {
        Accept: "application/json",
        // O plano gratuito do ngrok injeta uma página de aviso que quebra o fetch.
        // Esse header desliga o aviso.
        "ngrok-skip-browser-warning": "true",
      },
    });
  
    if (!response.ok) {
      let detail = null;
      try {
        detail = (await response.json()).detail;
      } catch {
        /* corpo não era JSON */
      }
      throw new Error(typeof detail === "string" ? detail : `Erro ${response.status} na API`);
    }
    return response.json();
  }
  
  /**
   * Formato do backend (/maps/fetch_bus_lines):
   * { bus_line_code, direction, origin, destination, circular }
   * Cada item já é um par linha + sentido.
   */
  function normalizeLine(raw) {
    return {
      // Valor enviado ao backend em ?bus_line_code=
      code: raw.bus_line_code,
      label: raw.bus_line_code,
      direction: Number(raw.direction),
      from: raw.origin ?? "",
      to: raw.destination ?? "",
      circular: Boolean(raw.circular),
    };
  }
  
  export async function fetchBusLines(search, signal) {
    const data = await request("/maps/fetch_bus_lines", { search }, signal);
    return data.map(normalizeLine);
  }
  
  const LINE_TYPES = new Set(["LineString", "MultiLineString"]);
  
  function normalizeStop(raw, position) {
    const lng = raw.longitude ?? raw.lng ?? raw.stop_lon ?? raw.coordinates?.[0];
    const lat = raw.latitude ?? raw.lat ?? raw.stop_lat ?? raw.coordinates?.[1];
    const sequence = raw.index ?? raw.sequence ?? raw.stop_sequence ?? position;
    const code = raw.stop_code ?? raw.stop_id ?? raw.id;
  
    return {
      // Em linhas circulares a mesma parada aparece no início e no fim do
      // percurso (mesmo stop_code), então o código sozinho não é único como key.
      key: `${code ?? `${lng},${lat}`}:${sequence}`,
      code,
      name: raw.name ?? raw.stop_name ?? `Parada ${position + 1}`,
      address: raw.address ?? "",
      sequence,
      coordinates: [Number(lng), Number(lat)], // [lng, lat], como no GeoJSON
    };
  }
  
  /**
   * Formato atual de fetch_route (confirmado):
   *   { type: "FeatureCollection", bus_line_code, direction, stops_source,
   *     features: [
   *       { geometry: LineString,
   *         properties: { kind: "route", source: "gtfs" } },
   *       { geometry: Point,
   *         properties: { kind: "stop", index, stop_code, name, address } },
   *       ...
   *     ] }
   * A LineString é só o traçado; as paradas são as Features Point, na ordem
   * do percurso (`index`).
   */
  function normalizeRoute(data) {
    const features = Array.isArray(data) ? data : data.features ?? [];
  
    const routeFeatures = features.filter((f) => LINE_TYPES.has(f.geometry?.type));
  
    const rawStops =
      data.stops ??
      features
        .filter((f) => f.geometry?.type === "Point")
        .map((f) => ({ ...f.properties, coordinates: f.geometry.coordinates }));
  
    const stops = rawStops
      .map(normalizeStop)
      .filter((stop) => stop.coordinates.every(Number.isFinite));
  
    if (stops.length && stops.every((stop) => stop.sequence != null)) {
      stops.sort((a, b) => a.sequence - b.sequence);
    }
  
    return { features: routeFeatures, stops };
  }
  
  export async function fetchRoute(busLineCode, direction, signal) {
    const data = await request(
      "/maps/fetch_route",
      { bus_line_code: busLineCode, direction },
      signal
    );
    return normalizeRoute(data);
  }
  
  // Ainda não usado pelos componentes de mapa; fica pronto para a próxima etapa.
  export function locateSection({ busLineCode, direction, latitude, longitude, maxDistanceM }, signal) {
    const params = {
      bus_line_code: busLineCode,
      direction,
      latitude,
      longitude,
    };
    if (maxDistanceM != null) params.max_distance_m = maxDistanceM;
    return request("/maps/locate_section", params, signal);
  }
  