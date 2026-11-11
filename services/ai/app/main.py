import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.routers import fraud, governance, insights

app = FastAPI(
    title="AURIX AI Service",
    description="Fraud scoring, portfolio insights, and AI governance recommendations (mock implementations).",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def verify_internal_token(request: Request, call_next):
    expected_token = os.getenv("AI_INTERNAL_TOKEN")
    if expected_token and request.url.path not in ["/health", "/docs", "/openapi.json"]:
        token = request.headers.get("X-Internal-Token")
        if not token or token != expected_token:
            return JSONResponse(status_code=401, content={"error": "Unauthorized internal service call"})
    return await call_next(request)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "aurix-ai"}


app.include_router(fraud.router)
app.include_router(insights.router)
app.include_router(governance.router)
