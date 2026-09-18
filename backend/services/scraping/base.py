"""
Base Scraper — Abstract interface for all LLM scrapers.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class CitationResult:
    """A single citation extracted from an LLM response."""
    url: str
    domain: str = ""
    title: str = ""
    snippet: str = ""
    position: int = 0


@dataclass
class LLMResult:
    """Result from querying a single LLM with a single prompt."""
    response_text: str = ""
    citations: list[CitationResult] = field(default_factory=list)
    success: bool = True
    error_message: str = ""
    duration_seconds: int = 0


class BaseScraper(ABC):
    """Abstract base class for all LLM scrapers/clients."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Return the LLM name identifier."""
        pass

    @abstractmethod
    async def query(self, prompt: str) -> LLMResult:
        """Send a prompt to the LLM and return the result with citations."""
        pass

    async def initialize(self):
        """Optional: called once before first query. Override for setup logic."""
        pass

    async def cleanup(self):
        """Optional: called on shutdown. Override for cleanup logic."""
        pass

    @staticmethod
    def extract_domain(url: str) -> str:
        """Extract domain from a URL."""
        try:
            from urllib.parse import urlparse
            parsed = urlparse(url)
            domain = parsed.netloc
            if domain.startswith("www."):
                domain = domain[4:]
            return domain
        except Exception:
            return url
