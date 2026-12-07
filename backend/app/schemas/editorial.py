from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SectionBase(BaseModel):
    name: str
    slug: str
    description: str | None = None


class SectionCreate(SectionBase):
    pass


class SectionRead(SectionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class ArticleBase(BaseModel):
    title: str
    slug: str
    body: str = ""
    status: str = "draft"
    author_email: str
    section_id: int | None = None


class ArticleCreate(ArticleBase):
    pass


class ArticleUpdate(BaseModel):
    title: str | None = None
    body: str | None = None
    status: str | None = None
    section_id: int | None = None


class ArticleRead(ArticleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class AlertRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    message: str
    severity: str
    is_resolved: bool
    created_at: datetime