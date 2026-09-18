"""
Analysis Report model — stores the generated analysis for a campaign.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship

from backend.database import Base


class AnalysisReport(Base):
    __tablename__ = "analysis_reports"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), unique=True, nullable=False)

    # Aggregated metrics stored as JSON
    top_citations = Column(JSON, nullable=True)  # [{domain, count, percentage, urls}]
    brand_visibility = Column(JSON, nullable=True)  # {brand: score, competitors: {name: score}}
    share_of_voice = Column(JSON, nullable=True)  # {brand: %, competitor1: %, ...}
    llm_comparison = Column(JSON, nullable=True)  # {llm_name: {domain: count}}
    source_categories = Column(JSON, nullable=True)  # {news: N, blog: N, official: N, ...}
    recommendations = Column(JSON, nullable=True)  # [{title, description, priority}]
    summary = Column(Text, nullable=True)  # AI-generated summary text

    total_responses = Column(Integer, default=0)
    total_citations = Column(Integer, default=0)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    campaign = relationship("Campaign", back_populates="report")
