"""
Google AI Overview Scraper — Playwright-based scraping of AI Overviews in Google Search.
Extracts the AI-generated overview and its cited sources.
"""

import asyncio
import time
import random
from playwright.async_api import async_playwright, Page, Browser

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class GoogleAIOScraper(BaseScraper):
    """Scrape Google AI Overview from search results."""

    SEARCH_URL = "https://www.google.com/search"

    def __init__(self):
        self._browser: Browser | None = None
        self._page: Page | None = None

    @property
    def name(self) -> str:
        return "google_aio"

    async def initialize(self):
        pw = await async_playwright().start()
        self._browser = await pw.chromium.launch(
            channel=settings.playwright_channel,
            headless=settings.playwright_headless,
            args=["--disable-blink-features=AutomationControlled"],
        )
        context = await self._browser.new_context(
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
            locale="en-US",
        )
        self._page = await context.new_page()
        await self._page.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        """)

    async def query(self, prompt: str) -> LLMResult:
        if not self._page:
            await self.initialize()

        start = time.time()

        try:
            # Navigate to Google Search with the prompt as query
            search_url = f"{self.SEARCH_URL}?q={prompt.replace(' ', '+')}"
            await self._page.goto(search_url, wait_until="domcontentloaded", timeout=30000)
            await asyncio.sleep(random.uniform(2, 4))

            # Look for AI Overview container
            # Google's AI Overview uses various selectors that change frequently
            aio_selectors = [
                'div[data-attrid="ai_overview"]',
                'div#ai-overview-card',
                'div[jsname="Cpkphb"]',  # Known AI Overview container
                'div.kp-wholepage div.xpdopen',
                'div[data-sgrd="true"]',
                'div.M8OgIe',  # AI Overview wrapper
            ]

            response_text = ""
            for selector in aio_selectors:
                try:
                    aio_element = await self._page.wait_for_selector(selector, timeout=5000)
                    if aio_element:
                        response_text = await aio_element.inner_text()
                        if len(response_text) > 50:  # Ensure we got real content
                            break
                except Exception:
                    continue

            if not response_text:
                # Try broader content search
                try:
                    # Look for any SGE/AI content
                    all_content = await self._page.query_selector_all(
                        'div[class*="ai"], div[class*="overview"]'
                    )
                    for el in all_content:
                        text = await el.inner_text()
                        if len(text) > 100:
                            response_text = text
                            break
                except Exception:
                    pass

            # Extract citations from AI Overview sources
            citations = []
            source_selectors = [
                'div[data-attrid="ai_overview"] a[href^="http"]',
                'div#ai-overview-card a[href^="http"]',
                'div[data-sgrd="true"] a[href^="http"]',
                'div.M8OgIe a[href^="http"]',
            ]

            seen_urls = set()
            position = 1

            for selector in source_selectors:
                try:
                    links = await self._page.query_selector_all(selector)
                    for link in links:
                        href = await link.get_attribute("href")
                        title = await link.inner_text()

                        if href and href not in seen_urls:
                            # Filter out Google internal links
                            if any(x in href for x in ["google.com/search", "google.com/url", "accounts.google"]):
                                continue
                            # Extract actual URL from Google redirect
                            if "/url?q=" in href:
                                href = href.split("/url?q=")[1].split("&")[0]

                            seen_urls.add(href)
                            citations.append(CitationResult(
                                url=href,
                                domain=self.extract_domain(href),
                                title=title.strip() if title else "",
                                position=position,
                            ))
                            position += 1
                except Exception:
                    continue

            success = bool(response_text or citations)
            return LLMResult(
                response_text=response_text if response_text else "No AI Overview found for this query",
                citations=citations,
                success=success,
                error_message="" if success else "No AI Overview appeared for this query",
                duration_seconds=int(time.time() - start),
            )

        except Exception as e:
            return LLMResult(
                success=False,
                error_message=f"Google AIO scraper error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )

    async def cleanup(self):
        if self._browser:
            await self._browser.close()
