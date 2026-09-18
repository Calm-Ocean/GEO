"""
Perplexity API Client — Queries Perplexity Sonar API for citation-rich responses.
This is the most reliable data source since it uses the official API.
"""

import time
import httpx

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class PerplexityClient(BaseScraper):
    """Query Perplexity via their Sonar API."""

    API_URL = "https://api.perplexity.ai/chat/completions"

    @property
    def name(self) -> str:
        return "perplexity"

    async def query(self, prompt: str) -> LLMResult:
        if not settings.perplexity_api_key:
            return LLMResult(
                success=False,
                error_message="Perplexity API key not configured",
            )

        start = time.time()

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    self.API_URL,
                    headers={
                        "Authorization": f"Bearer {settings.perplexity_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "sonar",
                        "messages": [
                            {"role": "user", "content": prompt}
                        ],
                        "return_citations": True,
                        "search_context_size": "high",
                    },
                )

                if response.status_code != 200:
                    return LLMResult(
                        success=False,
                        error_message=f"Perplexity API error: {response.status_code} - {response.text}",
                        duration_seconds=int(time.time() - start),
                    )

                data = response.json()
                answer_text = ""
                citations = []

                # Extract answer
                if "choices" in data and len(data["choices"]) > 0:
                    answer_text = data["choices"][0].get("message", {}).get("content", "")

                # Extract citations
                citation_urls = data.get("citations", [])
                for i, url in enumerate(citation_urls):
                    if isinstance(url, str):
                        citations.append(CitationResult(
                            url=url,
                            domain=self.extract_domain(url),
                            position=i + 1,
                        ))
                    elif isinstance(url, dict):
                        citations.append(CitationResult(
                            url=url.get("url", ""),
                            domain=self.extract_domain(url.get("url", "")),
                            title=url.get("title", ""),
                            snippet=url.get("snippet", ""),
                            position=i + 1,
                        ))

                return LLMResult(
                    response_text=answer_text,
                    citations=citations,
                    success=True,
                    duration_seconds=int(time.time() - start),
                )

        except Exception as e:
            return LLMResult(
                success=False,
                error_message=f"Perplexity error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )
