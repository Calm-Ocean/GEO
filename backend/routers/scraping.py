"""
Scraping Router — Runs selected prompts across LLMs and tracks progress.
"""

import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from backend.database import get_db, SessionLocal
from backend.models.user import User
from backend.models.campaign import Campaign, CampaignStatus
from backend.models.prompt import Prompt
from backend.models.llm_response import LLMResponse, LLMName, ResponseStatus
from backend.models.citation import Citation
from backend.routers.auth import get_current_user
from backend.services.scraping.worker_pool import worker_pool

router = APIRouter(prefix="/api/campaigns", tags=["Scraping"])


class RunCampaignRequest(BaseModel):
    llm_names: Optional[List[str]] = None  # Default: all LLMs


class ResponseData(BaseModel):
    id: int
    llm_name: str
    prompt_text: str
    response_text: Optional[str]
    status: str
    citations: list
    duration_seconds: Optional[int]

    model_config = {"from_attributes": True}


@router.post("/{campaign_id}/run")
async def run_campaign(
    campaign_id: int,
    req: RunCampaignRequest = RunCampaignRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    # Get selected prompts
    selected_prompts = [p for p in campaign.prompts if p.is_selected]
    if not selected_prompts:
        raise HTTPException(status_code=400, detail="No prompts selected. Select prompts first.")

    # Update campaign status
    campaign.status = CampaignStatus.RUNNING
    db.commit()

    # Determine which LLMs to use
    llm_names = req.llm_names or ["perplexity", "chatgpt", "claude", "gemini", "google_aio"]
    prompt_texts = [p.text for p in selected_prompts]
    prompt_map = {p.text: p.id for p in selected_prompts}

    # Create pending LLM response records
    for prompt in selected_prompts:
        for llm_name in llm_names:
            existing = db.query(LLMResponse).filter(
                LLMResponse.prompt_id == prompt.id,
                LLMResponse.llm_name == llm_name,
            ).first()

            if not existing:
                db.add(LLMResponse(
                    prompt_id=prompt.id,
                    llm_name=llm_name,
                    status=ResponseStatus.PENDING,
                ))
            else:
                # Reset existing response and clear stale citations on re-run
                existing.status = ResponseStatus.PENDING
                existing.response_text = None
                existing.error_message = None
                existing.duration_seconds = None
                db.query(Citation).filter(Citation.llm_response_id == existing.id).delete()
    db.commit()

    # Capture brand context for workers
    brand_name = campaign.brand_name
    competitors = campaign.competitors or []
    industry = campaign.industry or ""

    # Run scraping in the background with isolated database session
    async def _run_scraping():
        session = SessionLocal()
        try:
            results = await worker_pool.run_campaign(
                campaign_id=campaign_id,
                prompts=prompt_texts,
                llm_names=llm_names,
                brand_name=brand_name,
                competitors=competitors,
                industry=industry,
            )

            # Save results to database
            for (llm_name, prompt_text), result in results.items():
                prompt_id = prompt_map.get(prompt_text)
                if not prompt_id:
                    continue

                # Find the LLM response record
                llm_name_clean = str(llm_name).lower()
                llm_resp = session.query(LLMResponse).filter(
                    LLMResponse.prompt_id == prompt_id,
                ).all()
                target_resp = None
                for candidate in llm_resp:
                    c_name = str(candidate.llm_name.value if hasattr(candidate.llm_name, 'value') else candidate.llm_name).lower()
                    if c_name == llm_name_clean:
                        target_resp = candidate
                        break

                if not target_resp:
                    continue

                target_resp.response_text = result.response_text
                target_resp.duration_seconds = result.duration_seconds

                if result.success:
                    target_resp.status = ResponseStatus.COMPLETED
                    # Save citations
                    for cit in result.citations:
                        session.add(Citation(
                            llm_response_id=target_resp.id,
                            url=cit.url,
                            domain=cit.domain,
                            title=cit.title,
                            snippet=cit.snippet,
                            position=cit.position,
                        ))
                else:
                    target_resp.status = ResponseStatus.FAILED
                    target_resp.error_message = result.error_message

            camp = session.query(Campaign).filter(Campaign.id == campaign_id).first()
            if camp:
                camp.status = CampaignStatus.ANALYZING
            session.commit()

        except Exception as e:
            try:
                camp = session.query(Campaign).filter(Campaign.id == campaign_id).first()
                if camp:
                    camp.status = CampaignStatus.FAILED
                session.commit()
            except Exception:
                pass
            print(f"Scraping failed: {e}")
        finally:
            session.close()

    # Launch background task
    asyncio.create_task(_run_scraping())

    return {
        "detail": "Campaign scraping started",
        "total_prompts": len(prompt_texts),
        "total_llms": len(llm_names),
        "total_tasks": len(prompt_texts) * len(llm_names),
    }


@router.get("/{campaign_id}/status")
async def get_campaign_status(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    # Get all LLM responses for this campaign
    responses = (
        db.query(LLMResponse)
        .join(Prompt)
        .filter(Prompt.campaign_id == campaign_id)
        .all()
    )

    total = len(responses)
    completed = sum(1 for r in responses if str(r.status.value if hasattr(r.status, 'value') else r.status).lower() == "completed")
    failed = sum(1 for r in responses if str(r.status.value if hasattr(r.status, 'value') else r.status).lower() == "failed")
    pending = total - (completed + failed)

    # Per-LLM status
    llm_status = {}
    for resp in responses:
        llm = str(resp.llm_name.value if hasattr(resp.llm_name, 'value') else resp.llm_name).lower()
        if llm not in llm_status:
            llm_status[llm] = {"completed": 0, "failed": 0, "pending": 0, "total": 0}
        llm_status[llm]["total"] += 1
        st = str(resp.status.value if hasattr(resp.status, 'value') else resp.status).lower()
        if st == "completed":
            llm_status[llm]["completed"] += 1
        elif st == "failed":
            llm_status[llm]["failed"] += 1
        else:
            llm_status[llm]["pending"] += 1

    return {
        "campaign_status": campaign.status.value if isinstance(campaign.status, CampaignStatus) else campaign.status,
        "total": total,
        "completed": completed,
        "failed": failed,
        "pending": pending,
        "progress_percent": round((completed + failed) / total * 100, 1) if total else 0,
        "llm_status": llm_status,
    }


@router.get("/{campaign_id}/responses")
def get_responses(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    responses = (
        db.query(LLMResponse)
        .join(Prompt)
        .filter(Prompt.campaign_id == campaign_id)
        .all()
    )

    result = []
    for resp in responses:
        citations = [
            {
                "url": c.url,
                "domain": c.domain,
                "title": c.title,
                "snippet": c.snippet,
                "position": c.position,
            }
            for c in resp.citations
        ]

        result.append({
            "id": resp.id,
            "llm_name": resp.llm_name if isinstance(resp.llm_name, str) else resp.llm_name.value,
            "prompt_text": resp.prompt.text,
            "response_text": resp.response_text,
            "status": resp.status if isinstance(resp.status, str) else resp.status.value,
            "citations": citations,
            "duration_seconds": resp.duration_seconds,
        })

    return result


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
