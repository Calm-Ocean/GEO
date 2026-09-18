"""
Prompts Router — Generate, list, and select prompts for a campaign.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.database import get_db
from backend.models.user import User
from backend.models.campaign import Campaign, CampaignStatus
from backend.models.prompt import Prompt
from backend.routers.auth import get_current_user
from backend.services.prompt_generator import generate_prompts

router = APIRouter(prefix="/api/campaigns", tags=["Prompts"])


# ── Pydantic Schemas ──────────────────────────────────────────────

class PromptResponse(BaseModel):
    id: int
    text: str
    category: str
    is_selected: bool

    model_config = {"from_attributes": True}


class SelectPromptsRequest(BaseModel):
    prompt_ids: List[int]


class EditPromptRequest(BaseModel):
    text: str


# ── Routes ────────────────────────────────────────────────────────

@router.post("/{campaign_id}/generate-prompts", response_model=List[PromptResponse])
async def generate_campaign_prompts(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    # Clear existing prompts if regenerating
    db.query(Prompt).filter(Prompt.campaign_id == campaign.id).delete()

    # Generate prompts using Gemini
    generated = await generate_prompts(
        brand_name=campaign.brand_name,
        competitors=campaign.competitors,
        industry=campaign.industry,
    )

    if not generated:
        raise HTTPException(status_code=500, detail="Failed to generate prompts")

    # Save to database
    db_prompts = []
    for p in generated:
        prompt = Prompt(
            campaign_id=campaign.id,
            text=p["text"],
            category=p["category"],
        )
        db.add(prompt)
        db_prompts.append(prompt)

    campaign.status = CampaignStatus.PROMPTS_GENERATED
    db.commit()

    for p in db_prompts:
        db.refresh(p)

    return db_prompts


@router.get("/{campaign_id}/prompts", response_model=List[PromptResponse])
def list_prompts(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)
    return campaign.prompts


@router.put("/{campaign_id}/prompts/select")
def select_prompts(
    campaign_id: int,
    req: SelectPromptsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    if not req.prompt_ids:
        raise HTTPException(status_code=400, detail="Select at least one prompt")

    # Deselect all first
    for prompt in campaign.prompts:
        prompt.is_selected = False

    # Select the specified ones
    selected_count = 0
    for prompt in campaign.prompts:
        if prompt.id in req.prompt_ids:
            prompt.is_selected = True
            selected_count += 1

    if selected_count == 0:
        raise HTTPException(status_code=400, detail="No valid prompt IDs found")

    campaign.status = CampaignStatus.PROMPTS_SELECTED
    db.commit()

    return {"detail": f"{selected_count} prompts selected", "selected": selected_count}


@router.put("/{campaign_id}/prompts/{prompt_id}", response_model=PromptResponse)
def edit_prompt(
    campaign_id: int,
    prompt_id: int,
    req: EditPromptRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_user_campaign(campaign_id, current_user.id, db)

    prompt = db.query(Prompt).filter(
        Prompt.id == prompt_id,
        Prompt.campaign_id == campaign_id,
    ).first()

    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")

    prompt.text = req.text
    db.commit()
    db.refresh(prompt)
    return prompt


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
