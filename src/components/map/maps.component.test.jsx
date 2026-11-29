import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TransitTripMap from "./TransitTripMap";
import TransitMap from "./TransitMap";
import TransitLayer from "./TransitLayer";
import LateReportMap from "./LateReportMap";
import GeneralMapTabs from "./GeneralMapTabs";

const mocks = vi.hoisted(() => ({ zoom: 11, zoomEnd: null, route: null }));

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  GeoJSON: ({ children, data, style }) => <div data-testid="geojson" data-features={data.features?.length} data-fill={style?.fillColor}>{children}</div>,
  CircleMarker: ({ children, pathOptions }) => <div data-testid="marker" data-fill={pathOptions?.fillColor}>{children}</div>,
  Tooltip: ({ children }) => <div>{children}</div>,
  Popup: ({ children }) => <div>{children}</div>,
  useMap: () => mockMap,
  useMapEvents: (events) => { mocks.zoomEnd = events.moveend; return mockMap; },
}));

vi.mock("../../hooks/useBusRoute", () => ({ useBusRoute: () => mocks.route }));
vi.mock("./BusLineSearch", () => ({
  default: ({ onChange }) => <button onClick={() => onChange({ code: "2000", label: "2000", direction: 2 })}>Trocar linha</button>,
}));

const mockMap = {
  fitBounds: vi.fn(),
  flyTo: vi.fn(),
  getZoom: () => mocks.zoom,
  getBounds: () => ({ getWest: () => -46.67, getSouth: () => -23.59, getEast: () => -46.61, getNorth: () => -23.53 }),
  getContainer: () => document.body,
  invalidateSize: vi.fn(),
};

beforeEach(() => {
  mocks.zoom = 11;
  mocks.zoomEnd = null;
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const routeFeatures = [{
  type: "Feature",
  properties: { ref: "1000", route: "bus", osm_relation_id: 1 },
  geometry: { type: "LineString", coordinates: [[-46.63, -23.55], [-46.64, -23.56], [-46.65, -23.57]] },
}];

const stops = ["A", "B", "C"].map((name, index) => ({
  type: "Feature",
  stopKey: name,
  properties: { name, stop_order: index },
  geometry: { type: "Point", coordinates: routeFeatures[0].geometry.coordinates[index] },
}));

const collection = (features) => ({ type: "FeatureCollection", features });
const response = (data, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => data });

const districtData = collection([{
  type: "Feature",
  properties: { COD_DIST: "1", NOME_DIST: "Centro" },
  geometry: { type: "Polygon", coordinates: [[[-47, -24], [-46, -24], [-46, -23], [-47, -23], [-47, -24]]] },
}]);

const ratings = [
  { id: 1, latitude: -23.55, longitude: -46.63, crowdedness: 2, traffic_quality: 4 },
  { id: 2, latitude: -23.56, longitude: -46.64, crowdedness: 4.8, traffic_quality: null },
];

function LateReportFixture() {
  const [line, setLine] = useState({ code: "1000", label: "1000", direction: 1 });
  const [direction, setDirection] = useState(1);
  const [start, setStart] = useState(null);
  const [end, setEnd] = useState(null);
  return <LateReportMap line={line} setLine={setLine} direction={direction} setDirection={setDirection} start={start} setStart={setStart} end={end} setEnd={setEnd} />;
}

describe("TransitTripMap", () => {
  it("sélectionne un trajet et affiche les deux arrêts", async () => {
    const user = userEvent.setup();
    render(<TransitTripMap route={{ ref: "1000", relationId: 1 }} routeFeatures={routeFeatures} stops={stops} />);

    await user.selectOptions(screen.getByLabelText("Départ"), "A");
    expect(within(screen.getByLabelText("Arrivée")).getByRole("option", { name: "A" }).disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText("Arrivée"), "C");
    await user.click(screen.getByRole("button", { name: "Afficher le trajet" }));

    expect(screen.getByText("Départ : A")).toBeTruthy();
    expect(screen.getByText("Arrivée : C")).toBeTruthy();
    expect(screen.getAllByTestId("geojson")).toHaveLength(2);
  });

  it("efface le trajet quand le départ change et désactive une liste vide", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TransitTripMap route={{ ref: "1000" }} routeFeatures={routeFeatures} stops={stops} />);
    await user.selectOptions(screen.getByLabelText("Départ"), "A");
    await user.selectOptions(screen.getByLabelText("Arrivée"), "B");
    await user.click(screen.getByRole("button", { name: "Afficher le trajet" }));
    await user.selectOptions(screen.getByLabelText("Départ"), "C");
    expect(screen.getByLabelText("Arrivée").value).toBe("");
    expect(screen.queryByText("Départ : A")).toBeNull();
    rerender(<TransitTripMap route={{ ref: "1000" }} routeFeatures={routeFeatures} stops={[]} />);
    expect(screen.getByRole("button", { name: "Afficher le trajet" }).disabled).toBe(true);
    expect(screen.getByText("Aucun arrêt disponible pour cette ligne.")).toBeTruthy();
  });

  it("signale l’absence de tracé", async () => {
    const user = userEvent.setup();
    render(<TransitTripMap route={{ ref: "1000" }} routeFeatures={[]} stops={stops} />);
    await user.selectOptions(screen.getByLabelText("Départ"), "A");
    await user.selectOptions(screen.getByLabelText("Arrivée"), "C");
    await user.click(screen.getByRole("button", { name: "Afficher le trajet" }));
    expect(screen.getByRole("alert").textContent).toContain("Aucun tracé continu");
  });
});

describe("TransitMap", () => {
  it("charge uniquement les lignes de bus valides et permet de changer de ligne", async () => {
    const user = userEvent.setup();
    const second = { ...routeFeatures[0], properties: { ref: "2000", route: "bus", osm_relation_id: 2 } };
    const invalid = { ...routeFeatures[0], properties: { ref: "3000", route: "train", osm_relation_id: 3 } };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(collection([...routeFeatures, second, invalid]))));
    render(<TransitMap routeRef="1000" />);
    await screen.findByRole("option", { name: /2000/ });
    const select = screen.getByLabelText("Ligne de bus");
    expect(select.value).toBe("1");
    expect(screen.queryByRole("option", { name: /3000/ })).toBeNull();
    await user.selectOptions(select, "2");
    expect(select.value).toBe("2");
  });

  it("affiche les erreurs de chargement et de géolocalisation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(null, false)));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (_, failure) => failure() } });
    render(<TransitMap />);
    expect((await screen.findByRole("alert")).textContent).toContain("Impossible de charger les lignes");
    expect(screen.getByText(/Position indisponible/)).toBeTruthy();
  });

  it("affiche la position obtenue et permet de la rafraîchir", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((success) => success({ coords: { latitude: -23.55, longitude: -46.63 } }));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(collection(routeFeatures))));
    render(<TransitMap />);
    expect(await screen.findByText("Votre position")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Actualiser ma position" }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(mockMap.flyTo).toHaveBeenCalledWith([-23.55, -46.63], 14);
  });
});

describe("TransitLayer", () => {
  it("filtre les géométries invalides des lignes et des arrêts", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(response(url.includes("routes")
      ? collection([...routeFeatures, stops[0]])
      : collection([...stops, routeFeatures[0]])))));
    render(<TransitLayer />);
    await waitFor(() => expect(screen.getAllByTestId("geojson")).toHaveLength(2));
    expect(screen.getAllByTestId("geojson").map((element) => element.dataset.features)).toEqual(["1", "3"]);
  });

  it("affiche une erreur lorsque les données des arrêts sont indisponibles", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(url.includes("routes") ? response(collection(routeFeatures)) : response(null, false))));
    render(<TransitLayer />);
    expect(await screen.findByText(/Erreur de chargement des arrêts : HTTP 500/)).toBeTruthy();
  });
});

describe("LateReportMap", () => {
  it("sélectionne un segment puis réinitialise les arrêts au changement de ligne", async () => {
    const user = userEvent.setup();
    mocks.route = { features: routeFeatures, stops: stops.map((stop) => ({ key: stop.stopKey, name: stop.properties.name, coordinates: stop.geometry.coordinates })), loading: false, error: null };
    render(<LateReportFixture />);
    await user.selectOptions(screen.getByLabelText("Início do trecho"), "A");
    expect(within(screen.getByLabelText("Fim do trecho")).getByRole("option", { name: "A" }).disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText("Fim do trecho"), "C");
    expect(screen.getByText("Início: A")).toBeTruthy();
    expect(screen.getByText("Fim: C")).toBeTruthy();
    expect(screen.getAllByTestId("geojson")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Trocar linha" }));
    expect(screen.getByLabelText("Início do trecho").value).toBe("");
    expect(screen.getByLabelText("Fim do trecho").disabled).toBe(true);
  });

  it("affiche l’erreur de chargement de la route", () => {
    mocks.route = { features: [], stops: [], loading: false, error: "Serveur indisponível" };
    render(<LateReportFixture />);
    expect(screen.getByRole("alert").textContent).toContain("Serveur indisponível");
  });
});

describe("GeneralMapTabs", () => {
  it("affiche les moyennes par district et par sous-zone pour les deux métriques", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(response(String(url).includes("statistics/map") ? ratings : districtData))));
    render(<GeneralMapTabs />);
    expect(await screen.findByText(/Média: 3.4 \/ 5/)).toBeTruthy();
    expect(screen.getByText("Centro")).toBeTruthy();
    act(() => { mocks.zoom = 13; mocks.zoomEnd(); });
    expect(screen.getByText("Média por área")).toBeTruthy();
    expect(screen.getAllByTestId("geojson").length).toBeGreaterThan(1);
    expect(screen.queryAllByTestId("marker")).toHaveLength(0);
    expect(screen.getByText(/Média: 3.4 \/ 5/)).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "Trânsito" }));
    act(() => { mocks.zoom = 13; mocks.zoomEnd(); });
    expect(screen.queryAllByTestId("marker")).toHaveLength(0);
    expect(screen.getByText(/Média: 4.0 \/ 5/)).toBeTruthy();
    act(() => { mocks.zoom = 12; mocks.zoomEnd(); });
    expect(screen.getByText(/Média: 4.0 \/ 5/)).toBeTruthy();
  });

  it("affiche les états vide et erreur", async () => {
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(response(String(url).includes("statistics/map") ? [] : districtData))));
    const { unmount } = render(<GeneralMapTabs />);
    expect(await screen.findByText(/Ainda não há avaliações disponíveis/)).toBeTruthy();
    unmount();
    vi.stubGlobal("fetch", vi.fn((url) => String(url).includes("statistics/map")
      ? Promise.reject(new Error("Offline"))
      : Promise.resolve(response(districtData))));
    render(<GeneralMapTabs />);
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível conectar ao servidor");
  });
});