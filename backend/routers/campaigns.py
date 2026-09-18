"""
Campaigns Router — CRUD operations for GEO analysis campaigns.
"""

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.database import get_db
from backend.models.user import User
from backend.models.campaign import Campaign, CampaignStatus
from backend.routers.auth import get_current_user

router = APIRouter(prefix="/api/campaigns", tags=["Campaigns"])


# ── Pydantic Schemas ──────────────────────────────────────────────

class CreateCampaignRequest(BaseModel):
    brand_name: str
    competitors: List[str]
    industry: Optional[str] = None


class CampaignResponse(BaseModel):
    id: int
    brand_name: str
    competitors: list
    industry: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime
    prompt_count: int = 0
    selected_prompt_count: int = 0

    model_config = {"from_attributes": True}


# ── Routes ────────────────────────────────────────────────────────

@router.post("", response_model=CampaignResponse)
def create_campaign(
    req: CreateCampaignRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if len(req.competitors) < 1:
        raise HTTPException(status_code=400, detail="At least 1 competitor is required")
    if len(req.competitors) > 6:
        raise HTTPException(status_code=400, detail="Maximum 6 competitors allowed")

    campaign = Campaign(
        user_id=current_user.id,
        brand_name=req.brand_name,
        competitors=req.competitors,
        industry=req.industry,
        status=CampaignStatus.DRAFT,
    )
    db.add(campaign)
    db.commit()
    db.refresh(campaign)

    return _campaign_to_response(campaign)


@router.get("", response_model=List[CampaignResponse])
def list_campaigns(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaigns = (
        db.query(Campaign)
        .filter(Campaign.user_id == current_user.id)
        .order_by(Campaign.created_at.desc())
        .all()
    )
    return [_campaign_to_response(c) for c in campaigns]


@router.get("/{campaign_id}", response_model=CampaignResponse)
def get_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)
    return _campaign_to_response(campaign)


@router.delete("/{campaign_id}")
def delete_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)
    db.delete(campaign)
    db.commit()
    return {"detail": "Campaign deleted"}


# ── Helpers ───────────────────────────────────────────────────────

def _get_user_campaign(campaign_id: int, user_id: int, db: Session) -> Campaign:
    campaign = (
        db.query(Campaign)
        .filter(Campaign.id == campaign_id, Campaign.user_id == user_id)
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


def _campaign_to_response(campaign: Campaign) -> CampaignResponse:
    prompt_count = len(campaign.prompts) if campaign.prompts else 0
    selected_count = sum(1 for p in campaign.prompts if p.is_selected) if campaign.prompts else 0

    return CampaignResponse(
        id=campaign.id,
        brand_name=campaign.brand_name,
        competitors=campaign.competitors,
        industry=campaign.industry,
        status=campaign.status.value if isinstance(campaign.status, CampaignStatus) else campaign.status,
        created_at=campaign.created_at,
        updated_at=campaign.updated_at,
        prompt_count=prompt_count,
        selected_prompt_count=selected_count,
    )
