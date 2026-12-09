from fastapi import APIRouter

from app.api.v1 import alerts, articles, bulk, dashboard, health, sections

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(sections.router)
api_router.include_router(articles.router)
api_router.include_router(bulk.router)
api_router.include_router(alerts.router)
api_router.include_router(dashboard.router)
