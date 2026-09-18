"""
Analysis Router — Generate and retrieve analysis reports.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.models.campaign import Campaign, CampaignStatus
from backend.models.prompt import Prompt
from backend.models.llm_response import LLMResponse, ResponseStatus
from backend.models.report import AnalysisReport
from backend.routers.auth import get_current_user
from backend.services.analyzer import analyze_campaign_data

router = APIRouter(prefix="/api/campaigns", tags=["Analysis"])


@router.post("/{campaign_id}/analyze")
def run_analysis(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    # Gather all completed responses
    all_responses = (
        db.query(LLMResponse)
        .join(Prompt)
        .filter(Prompt.campaign_id == campaign_id)
        .all()
    )
    responses = [
        r for r in all_responses
        if str(r.status.value if hasattr(r.status, 'value') else r.status).lower() == "completed"
    ]

    if not responses:
        raise HTTPException(status_code=400, detail="No completed responses to analyze")

    # Build data for analysis
    responses_data = []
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

        responses_data.append({
            "llm_name": resp.llm_name if isinstance(resp.llm_name, str) else resp.llm_name.value,
            "prompt_text": resp.prompt.text,
            "response_text": resp.response_text or "",
            "citations": citations,
        })

    # Run analysis
    analysis = analyze_campaign_data(responses_data)

    # Save or update report
    existing_report = db.query(AnalysisReport).filter(
        AnalysisReport.campaign_id == campaign_id
    ).first()

    if existing_report:
        existing_report.top_citations = analysis["top_citations"]
        existing_report.brand_visibility = analysis["brand_visibility"]
        existing_report.share_of_voice = analysis["share_of_voice"]
        existing_report.llm_comparison = analysis["llm_comparison"]
        existing_report.source_categories = analysis["source_categories"]
        existing_report.recommendations = analysis["recommendations"]
        existing_report.total_responses = analysis["total_responses"]
        existing_report.total_citations = analysis["total_citations"]
    else:
        report = AnalysisReport(
            campaign_id=campaign_id,
            top_citations=analysis["top_citations"],
            brand_visibility=analysis["brand_visibility"],
            share_of_voice=analysis["share_of_voice"],
            llm_comparison=analysis["llm_comparison"],
            source_categories=analysis["source_categories"],
            recommendations=analysis["recommendations"],
            total_responses=analysis["total_responses"],
            total_citations=analysis["total_citations"],
        )
        db.add(report)

    campaign.status = CampaignStatus.COMPLETED
    db.commit()

    return {"detail": "Analysis complete", "report": analysis}


@router.get("/{campaign_id}/report")
def get_report(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    campaign = _get_user_campaign(campaign_id, current_user.id, db)

    report = db.query(AnalysisReport).filter(
        AnalysisReport.campaign_id == campaign_id
    ).first()

    if not report:
        raise HTTPException(status_code=404, detail="No report available. Run analysis first.")

    return {
        "campaign": {
            "id": campaign.id,
            "brand_name": campaign.brand_name,
            "competitors": campaign.competitors,
            "industry": campaign.industry,
            "status": campaign.status.value if isinstance(campaign.status, CampaignStatus) else campaign.status,
        },
        "report": {
            "top_citations": report.top_citations,
            "brand_visibility": report.brand_visibility,
            "share_of_voice": report.share_of_voice,
            "llm_comparison": report.llm_comparison,
            "source_categories": report.source_categories,
            "recommendations": report.recommendations,
            "total_responses": report.total_responses,
            "total_citations": report.total_citations,
            "created_at": report.created_at.isoformat() if report.created_at else None,
        },
    }


def _get_user_campaign(campaign_id: int, user_id: int, db: Session) -> Campaign:
    campaign = (
        db.query(Campaign)
        .filter(Campaign.id == campaign_id, Campaign.user_id == user_id)
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign
