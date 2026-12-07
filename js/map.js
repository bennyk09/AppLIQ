const SATELLITE_STYLE = {
  version: 8,
  sources: {
    "esri-satellite": {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      attribution: "Tiles © Esri"
    }
  },
  layers: [{ id: "satellite-layer", type: "raster", source: "esri-satellite", minzoom: 0, maxzoom: 19 }]
};
const STREET_STYLE = "https://tiles.openfreemap.org/styles/liberty";

function calculateAcres(coords) {
  if (coords.length < 3) return 0;
  const radius = 6378137;
  let area = 0;
  for (let i = 0; i < coords.length; i++) {
    const [lng1, lat1] = coords[i];
    const [lng2, lat2] = coords[(i + 1) % coords.length];
    const lon1 = lng1 * Math.PI / 180, lon2 = lng2 * Math.PI / 180;
    const phi1 = lat1 * Math.PI / 180, phi2 = lat2 * Math.PI / 180;
    area += (lon2 - lon1) * (2 + Math.sin(phi1) + Math.sin(phi2));
  }
  return Math.abs(area * radius * radius / 2) * 0.000247105381;
}

export function initMap({ onAreaChange }) {
  if (!window.maplibregl) throw new Error("MapLibre failed to load. Check your internet connection.");
  const el = document.getElementById("map");
  const map = new maplibregl.Map({
    container: "map", style: SATELLITE_STYLE,
    center: [Number(el.dataset.lng) || 80.6480, Number(el.dataset.lat) || 16.5062],
    zoom: Number(el.dataset.zoom) || 15
  });
  map.addControl(new maplibregl.NavigationControl(), "top-right");
  map.getCanvas().style.cursor = "crosshair";

  const points = [];
  const markers = [];
  let satellite = true;
  const popup = new maplibregl.Popup({ offset: 25 }).setText("Selected location");
  const searchMarker = new maplibregl.Marker({ color: "#ef4444" })
    .setLngLat([Number(el.dataset.lng) || 80.6480, Number(el.dataset.lat) || 16.5062])
    .setPopup(popup).addTo(map);

  function updatePolygon() {
    const source = map.getSource("field-poly");
    if (source) {
      const features = [];
      if (points.length >= 2) {
        const ring = [...points];
        if (points.length >= 3) ring.push(points[0]);
        features.push({
          type: "Feature", properties: {},
          geometry: points.length >= 3
            ? { type: "Polygon", coordinates: [ring] }
            : { type: "LineString", coordinates: ring }
        });
      }
      source.setData({ type: "FeatureCollection", features });
    }

    const acres = calculateAcres(points);
    document.getElementById("ptCount").textContent = `${points.length} ${points.length === 1 ? "point" : "points"}`;
    document.getElementById("acres").value = acres.toFixed(4);
    document.getElementById("acreDisplay").textContent = `${acres.toFixed(2)} ac`;
    document.getElementById("kAcres").textContent = `${acres.toFixed(2)} ac`;
    document.getElementById("areaHint").textContent = points.length < 3
      ? `Tap at least ${3 - points.length} more corner(s) on map`
      : `Approximate traced area: ${Math.round(acres / 0.000247105381).toLocaleString()} m²`;
    onAreaChange(acres, points.length);
  }

  function addPolygonLayers() {
    if (!map.getSource("field-poly")) {
      map.addSource("field-poly", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "field-fill", type: "fill", source: "field-poly", paint: { "fill-color": "#22c55e", "fill-opacity": 0.30 } });
      map.addLayer({ id: "field-outline", type: "line", source: "field-poly", paint: { "line-color": "#16a34a", "line-width": 2.5 } });
    }
    updatePolygon();
  }
  map.on("load", addPolygonLayers);
  map.on("style.load", addPolygonLayers);

  map.on("click", event => {
    const point = [event.lngLat.lng, event.lngLat.lat];
    points.push(point);
    const markerEl = document.createElement("div");
    Object.assign(markerEl.style, {
      width: "12px", height: "12px", borderRadius: "50%",
      background: "#16a34a", border: "2px solid white", boxShadow: "0 1px 4px #0006"
    });
    markers.push(new maplibregl.Marker({ element: markerEl }).setLngLat(point).addTo(map));
    updatePolygon();
  });

  function undoPoint() {
    if (!points.length) return;
    points.pop();
    markers.pop()?.remove();
    updatePolygon();
  }
  function clearField() {
    points.length = 0;
    markers.forEach(marker => marker.remove());
    markers.length = 0;
    updatePolygon();
  }
  document.getElementById("undo-point").addEventListener("click", undoPoint);
  document.getElementById("clear-field").addEventListener("click", clearField);

  document.getElementById("style-toggle").addEventListener("click", () => {
    satellite = !satellite;
    document.getElementById("style-toggle").textContent = satellite ? "Switch to Street Map" : "Switch to Satellite";
    map.setStyle(satellite ? SATELLITE_STYLE : STREET_STYLE);
  });

  const search = document.getElementById("search-input");
  const results = document.getElementById("results-list");
  const clear = document.getElementById("clear-btn");
  let timer;

  search.addEventListener("input", () => {
    const query = search.value.trim();
    clear.style.display = query ? "block" : "none";
    window.clearTimeout(timer);
    if (query.length < 2) { results.style.display = "none"; return; }
    timer = window.setTimeout(() => findPlaces(query), 350);
  });

  async function findPlaces(query) {
    try {
      const center = map.getCenter();
      const url = new URL("https://photon.komoot.io/api/");
      url.search = new URLSearchParams({ q: query, limit: "6", lat: String(center.lat), lon: String(center.lng) });
      const response = await fetch(url);
      if (!response.ok) throw new Error("Search request failed");
      const data = await response.json();
      renderPlaces(data.features || []);
    } catch (error) {
      results.replaceChildren();
      const li = document.createElement("li");
      li.textContent = "Search unavailable. Try again.";
      results.append(li);
      results.style.display = "block";
      console.error(error);
    }
  }

  function renderPlaces(features) {
    results.replaceChildren();
    if (!features.length) {
      const li = document.createElement("li"); li.textContent = "No places found";
      results.append(li); results.style.display = "block"; return;
    }
    features.forEach(feature => {
      const props = feature.properties || {};
      const [lng, lat] = feature.geometry.coordinates;
      const name = props.name || props.street || props.city || "Unnamed place";
      const details = [props.street, props.city, props.state, props.country]
        .filter((v, i, a) => v && v !== name && a.indexOf(v) === i).join(", ");
      const li = document.createElement("li");
      const title = document.createElement("span"); title.className = "place-name"; title.textContent = name;
      li.append(title);
      if (details) { const sub = document.createElement("span"); sub.className = "place-details"; sub.textContent = details; li.append(sub); }
      li.addEventListener("click", () => {
        search.value = name; results.style.display = "none";
        popup.setText(details ? `${name} (${details})` : name);
        searchMarker.setLngLat([lng, lat]).addTo(map);
        map.flyTo({ center: [lng, lat], zoom: 17, duration: 900 });
      });
      results.append(li);
    });
    results.style.display = "block";
  }

  clear.addEventListener("click", () => {
    search.value = ""; results.style.display = "none"; clear.style.display = "none"; search.focus();
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".search-wrapper")) results.style.display = "none";
  });

  return { undoPoint, clearField, getAcres: () => calculateAcres(points) };
}
