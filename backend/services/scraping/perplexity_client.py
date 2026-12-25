"""
Perplexity Client — Uses Perplexity Sonar API when configured, or falls back to
Playwright-based incognito scraping of perplexity.ai.
"""

import asyncio
import random
import time
import httpx
from playwright.async_api import async_playwright, Page, Browser

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class PerplexityClient(BaseScraper):
    """Query Perplexity via Sonar API or Playwright web scraping."""

    API_URL = "https://api.perplexity.ai/chat/completions"
    WEB_URL = "https://www.perplexity.ai"

    def __init__(self):
        self._browser: Browser | None = None
        self._page: Page | None = None

    @property
    def name(self) -> str:
        return "perplexity"

    def _has_api_key(self) -> bool:
        key = settings.perplexity_api_key
        return bool(key and key.strip() and not key.strip().startswith("your_"))

    async def initialize(self):
        if self._has_api_key() or self._page:
            return
        pw = await async_playwright().start()
        self._browser = await pw.chromium.launch(
            channel=settings.playwright_channel,
            headless=settings.playwright_headless,
            args=["--disable-blink-features=AutomationControlled"],
        )
        context = await self._browser.new_context(
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
        )
        self._page = await context.new_page()
        await self._page.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        """)

    async def cleanup(self):
        if self._browser:
            await self._browser.close()
            self._browser = None
            self._page = None

    async def query(self, prompt: str) -> LLMResult:
        if self._has_api_key():
            return await self._query_api(prompt)
        return await self._query_web(prompt)

    async def _query_api(self, prompt: str) -> LLMResult:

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

    async def _query_web(self, prompt: str) -> LLMResult:
        """Scrape perplexity.ai in an incognito Playwright browser."""
        if not self._page:
            await self.initialize()

        start = time.time()

        try:
            await self._page.goto(self.WEB_URL, wait_until="domcontentloaded", timeout=15000)
            await asyncio.sleep(random.uniform(1, 2))

            textarea = await self._page.wait_for_selector(
                'textarea[placeholder*="Ask"], textarea, div[contenteditable="true"]',
                timeout=5000,
            )
            if not textarea:
                return LLMResult(
                    success=False,
                    error_message="Perplexity search input not found",
                    duration_seconds=int(time.time() - start),
                )

            await textarea.click()
            await asyncio.sleep(0.3)
            for char in prompt:
                await textarea.type(char, delay=random.randint(25, 65))
            await asyncio.sleep(0.3)
            await self._page.keyboard.press("Enter")

            # Wait for answer & citations to render
            await asyncio.sleep(6)
            for _ in range(30):
                stop_btn = await self._page.query_selector('button[aria-label*="Stop"]')
                if not stop_btn:
                    break
                await asyncio.sleep(1)

            response_text = await self._page.evaluate("""
                () => {
                    const prose = document.querySelectorAll('.prose, [class*="markdown"], main p');
                    return Array.from(prose).map(el => el.innerText).join('\\n').trim();
                }
            """)

            citation_data = await self._page.evaluate("""
                () => {
                    const links = document.querySelectorAll('main a[href^="http"]');
                    const seen = new Set();
                    const results = [];
                    for (const a of links) {
                        const href = a.href;
                        if (!href.includes('perplexity.ai') && !seen.has(href)) {
                            seen.add(href);
                            results.push({ url: href, title: a.innerText?.trim() || '' });
                        }
                    }
                    return results;
                }
            """)

            citations = [
                CitationResult(
                    url=c["url"],
                    domain=self.extract_domain(c["url"]),
                    title=c["title"][:200],
                    position=i + 1,
                )
                for i, c in enumerate(citation_data[:15])
            ]

            return LLMResult(
                response_text=response_text or "",
                citations=citations,
                success=bool(response_text and citations),
                error_message="" if (response_text and citations) else "No citations extracted from Perplexity web UI",
                duration_seconds=int(time.time() - start),
            )
        except Exception as e:
            return LLMResult(
                success=False,
                error_message=f"Perplexity web error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )
