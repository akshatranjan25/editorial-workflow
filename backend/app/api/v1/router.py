from fastapi import APIRouter

from app.api.v1 import articles, health, sections

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(sections.router)
api_router.include_router(articles.router)
