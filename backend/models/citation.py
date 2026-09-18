"""
Citation model — stores individual citations extracted from LLM responses.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text

from sqlalchemy.orm import relationship

from backend.database import Base


class Citation(Base):
    __tablename__ = "citations"

    id = Column(Integer, primary_key=True, index=True)
    llm_response_id = Column(Integer, ForeignKey("llm_responses.id"), nullable=False)
    url = Column(Text, nullable=False)
    domain = Column(String(500), nullable=True)  # Extracted domain (e.g., "techcrunch.com")
    title = Column(Text, nullable=True)  # Page title if available
    snippet = Column(Text, nullable=True)  # Brief description / context
    position = Column(Integer, nullable=True)  # Position in the citation list (1-based)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    llm_response = relationship("LLMResponse", back_populates="citations")
