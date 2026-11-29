// Seed bank directory helpers: distance search, filters and reverse geocoding.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(here, "..", "..", "data");

let bankCache = null;
let districtCache = null;

export async function loadSeedBanks() {
  if (!bankCache) {
    bankCache = JSON.parse(await readFile(path.join(DATA_DIR, "seed-banks.json"), "utf8"));
  }
  return bankCache;
}

export async function loadDistricts() {
  if (!districtCache) {
    districtCache = JSON.parse(await readFile(path.join(DATA_DIR, "india-districts.json"), "utf8"));
  }
  return districtCache;
}

export function haversineKm(a, b) {
  if (!a || !b) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

export function filterBanks(banks, filters = {}) {
  const { lat, lng, radiusKm, state, district, city, q, seedType } = filters;
  const hasLocation = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  let results = banks.map((bank) => ({
    ...bank,
    distanceKm: hasLocation ? haversineKm({ lat: Number(lat), lng: Number(lng) }, bank) : null,
  }));

  if (state) results = results.filter((b) => b.state.toLowerCase() === String(state).toLowerCase());
  if (district) results = results.filter((b) => b.district.toLowerCase() === String(district).toLowerCase());
  if (city) results = results.filter((b) => b.city.toLowerCase().includes(String(city).toLowerCase()));
  if (seedType) {
    const needle = String(seedType).toLowerCase();
    results = results.filter((b) => (b.seedCategories || []).some((c) => c.toLowerCase().includes(needle)));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    results = results.filter((b) =>
      [b.name, b.city, b.district, b.state, b.address, ...(b.seedCategories || [])]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }
  if (hasLocation && Number(radiusKm) > 0) {
    results = results.filter((b) => b.distanceKm !== null && b.distanceKm <= Number(radiusKm));
  }

  results.sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return a.name.localeCompare(b.name);
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  });

  return results;
}

/**
 * Nominatim reverse geocoding through the backend. A User-Agent is required by
 * the usage policy, and the result is cached for a day in memory.
 */
const geoCache = new Map();

export async function reverseGeocode(lat, lng) {
  const key = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
  const cached = geoCache.get(key);
  if (cached && Date.now() - cached.at < 86400000) return cached.value;

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("accept-language", "en");
  url.searchParams.set("zoom", "10");

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "AI-SeedIndia/1.0 (hackathon prototype; contact: demo@aiseedindia.in)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error(`Nominatim returned ${response.status}`);
    const data = await response.json();
    const address = data.address || {};
    const value = {
      city: address.city || address.town || address.village || address.hamlet || address.county || "",
      district: address.state_district || address.county || address.city_district || "",
      state: address.state || "",
      postcode: address.postcode || "",
      displayName: data.display_name || "",
      source: "OpenStreetMap Nominatim",
    };
    geoCache.set(key, { at: Date.now(), value });
    return value;
  } catch (err) {
    return {
      city: "",
      district: "",
      state: "",
      displayName: "",
      source: "unavailable",
      error: `Reverse geocoding unavailable: ${err.message}. Pick your state and district manually.`,
    };
  }
}
