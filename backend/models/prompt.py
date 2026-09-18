"""
Prompt model — stores generated and user-selected prompts.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship

from backend.database import Base


class Prompt(Base):
    __tablename__ = "prompts"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=False)
    text = Column(Text, nullable=False)
    category = Column(String(100), nullable=False)  # informational, comparison, recommendation, etc.
    is_selected = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    campaign = relationship("Campaign", back_populates="prompts")
    llm_responses = relationship("LLMResponse", back_populates="prompt", cascade="all, delete-orphan")
