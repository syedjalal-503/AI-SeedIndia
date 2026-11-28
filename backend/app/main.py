"""AI-SeedIndia API — traditional seed varieties mapped to climate-stressed regions."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routes import agricycle, analysis, assistant, climate, recommendations, seeds
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    loaded = seed_database()
    if loaded["seeds"] or loaded["regions"]:
        print(f"[seed] loaded {loaded['seeds']} varieties and {loaded['regions']} regions")
    yield


app = FastAPI(
    title="AI-SeedIndia API",
    description=(
        "Evidence-aware platform mapping India's traditional and farmers' seed "
        "varieties to districts facing drought, flood, salinity and heat stress."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(seeds.router)
app.include_router(climate.router)
app.include_router(recommendations.router)
app.include_router(analysis.router)
app.include_router(assistant.router)
app.include_router(agricycle.router)


@app.get("/", tags=["meta"])
def home():
    return {
        "name": "AI-SeedIndia API",
        "docs": "/docs",
        "endpoints": [
            "/api/seeds",
            "/api/seeds/filters",
            "/api/regions",
            "/api/recommendations",
            "/api/stats",
            "/api/analysis/gaps",
            "/api/assistant",
            "/api/agricycle/farms",
            "/api/agricycle/crop-plan",
            "/api/agricycle/waste-analysis",
            "/api/agricycle/waste-records",
            "/api/agricycle/recommendations/{farm_id}",
            "/api/agricycle/impact/{farm_id}",
        ],
    }


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "healthy"}
