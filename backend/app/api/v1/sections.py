from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import CurrentUser, get_current_user, require_editor
from app.db.session import get_db
from app.models.editorial import Section, SectionAssignment
from app.schemas.editorial import (
    AssignmentCreate,
    AssignmentOut,
    SectionCreate,
    SectionOut,
    SectionUpdate,
)

router = APIRouter(prefix="/sections", tags=["sections"])


@router.get("", response_model=list[SectionOut])
async def list_sections(
    include_archived: bool = Query(default=False),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if user.role == "editor":
        stmt = select(Section).order_by(Section.name.asc())
        if not include_archived:
            stmt = stmt.where(Section.is_archived.is_(False))
        res = await db.execute(stmt)
        return res.scalars().all()

    # Writers see only assigned active sections
    stmt = (
        select(Section)
        .join(SectionAssignment, SectionAssignment.section_id == Section.id)
        .where(
            SectionAssignment.writer_id == user.id,
            Section.is_archived.is_(False),
        )
        .order_by(Section.name.asc())
    )
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("", response_model=SectionOut, status_code=status.HTTP_201_CREATED)
async def create_section(
    payload: SectionCreate,
    editor: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    section = Section(
        name=payload.name,
        slug=payload.slug,
        description=payload.description,
        owning_editor_id=editor.id,
        is_archived=False,
    )
    db.add(section)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=400, detail="Section name or slug already exists."
        ) from exc
    await db.refresh(section)
    return section


@router.patch("/{section_id}", response_model=SectionOut)
async def update_section(
    section_id: int,
    payload: SectionUpdate,
    _: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    section = await db.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")

    if payload.name is not None:
        section.name = payload.name
    if payload.slug is not None:
        section.slug = payload.slug
    if payload.description is not None:
        section.description = payload.description

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=400, detail="Section name or slug already exists."
        ) from exc
    await db.refresh(section)
    return section


@router.post("/{section_id}/archive", response_model=SectionOut)
async def archive_section(
    section_id: int,
    _: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    section = await db.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")
    section.is_archived = True
    await db.commit()
    await db.refresh(section)
    return section


@router.post("/{section_id}/restore", response_model=SectionOut)
async def restore_section(
    section_id: int,
    _: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    section = await db.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")
    section.is_archived = False
    await db.commit()
    await db.refresh(section)
    return section


@router.get("/{section_id}/assignments", response_model=list[AssignmentOut])
async def list_assignments(
    section_id: int,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    section = await db.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")

    stmt = select(SectionAssignment).where(SectionAssignment.section_id == section_id)
    if user.role == "writer":
        stmt = stmt.where(SectionAssignment.writer_id == user.id)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post(
    "/{section_id}/assignments",
    response_model=AssignmentOut,
    status_code=status.HTTP_201_CREATED,
)
async def assign_writer(
    section_id: int,
    payload: AssignmentCreate,
    _: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    section = await db.get(Section, section_id)
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")

    assignment = SectionAssignment(
        section_id=section_id,
        writer_id=payload.writer_id,
        writer_email=payload.writer_email,
    )
    db.add(assignment)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=400, detail="Writer is already assigned to this section."
        ) from exc
    await db.refresh(assignment)
    return assignment


@router.delete(
    "/{section_id}/assignments/{writer_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_writer(
    section_id: int,
    writer_id: str,
    _: CurrentUser = Depends(require_editor),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(SectionAssignment).where(
            SectionAssignment.section_id == section_id,
            SectionAssignment.writer_id == writer_id,
        )
    )
    assignment = res.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    await db.delete(assignment)
    await db.commit()