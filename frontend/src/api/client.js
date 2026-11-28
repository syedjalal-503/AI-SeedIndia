const BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(
  /\/$/,
  ""
);

async function request(path, { method = "GET", body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (cause) {
    if (cause.name === "AbortError") throw cause;
    throw new Error(
      `Could not reach the seed data service at ${BASE_URL}. Start the backend with "uvicorn app.main:app" and try again.`
    );
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}.`;
    try {
      const payload = await response.json();
      if (payload?.detail) {
        detail =
          typeof payload.detail === "string"
            ? payload.detail
            : payload.detail.map((item) => item.msg).join("; ");
      }
    } catch {
      /* keep the default message */
    }
    throw new Error(detail);
  }

  return response.json();
}

function query(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "All") {
      search.set(key, value);
    }
  });
  const serialised = search.toString();
  return serialised ? `?${serialised}` : "";
}

export const api = {
  stats: (signal) => request("/api/stats", { signal }),
  gaps: (signal) => request("/api/analysis/gaps", { signal }),
  filters: (signal) => request("/api/seeds/filters", { signal }),
  seeds: (params, signal) => request(`/api/seeds${query(params)}`, { signal }),
  seed: (id, signal) => request(`/api/seeds/${id}`, { signal }),
  similarSeeds: (id, signal) => request(`/api/seeds/${id}/similar`, { signal }),
  regions: (params, signal) => request(`/api/regions${query(params)}`, { signal }),
  regionSeeds: (id, params, signal) =>
    request(`/api/regions/${id}/recommendations${query(params)}`, { signal }),
  recommend: (payload, signal) =>
    request("/api/recommendations", { method: "POST", body: payload, signal }),
  ask: (payload, signal) =>
    request("/api/assistant", { method: "POST", body: payload, signal }),

  // AgriCycle — intercropping and agricultural waste management
  agricycleOptions: (signal) => request("/api/agricycle/options", { signal }),
  farms: (signal) => request("/api/agricycle/farms", { signal }),
  createFarm: (payload) =>
    request("/api/agricycle/farms", { method: "POST", body: payload }),
  cropPlan: (payload) =>
    request("/api/agricycle/crop-plan", { method: "POST", body: payload }),
  wasteAnalysis: (planId) =>
    request("/api/agricycle/waste-analysis", {
      method: "POST",
      body: { plan_id: planId },
    }),
  saveWasteRecords: (payload) =>
    request("/api/agricycle/waste-records", { method: "POST", body: payload }),
  farmImpact: (farmId, signal) =>
    request(`/api/agricycle/impact/${farmId}`, { signal }),
  farmRecommendations: (farmId, signal) =>
    request(`/api/agricycle/recommendations/${farmId}`, { signal }),
};

export { BASE_URL };
