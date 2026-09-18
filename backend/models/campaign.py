"""
Campaign model — represents a GEO analysis campaign for a brand.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON, Enum as SAEnum
from sqlalchemy.orm import relationship
import enum

from backend.database import Base


class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"
    PROMPTS_GENERATED = "prompts_generated"
    PROMPTS_SELECTED = "prompts_selected"
    RUNNING = "running"
    ANALYZING = "analyzing"
    COMPLETED = "completed"
    FAILED = "failed"


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    brand_name = Column(String(255), nullable=False)
    competitors = Column(JSON, nullable=False, default=list)  # List of competitor names
    industry = Column(String(255), nullable=True)
    status = Column(String(50), default="draft")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    user = relationship("User", back_populates="campaigns")
    prompts = relationship("Prompt", back_populates="campaign", cascade="all, delete-orphan")
    report = relationship("AnalysisReport", back_populates="campaign", uselist=False, cascade="all, delete-orphan")
