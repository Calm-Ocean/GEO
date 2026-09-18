"""
Claude Scraper — Playwright-based automation for Claude web UI.
Extracts responses and cited sources from claude.ai.
"""

import asyncio
import time
import random
from playwright.async_api import async_playwright, Page, Browser

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class ClaudeScraper(BaseScraper):
    """Automate Claude web UI using Playwright."""

    URL = "https://claude.ai/new"

    def __init__(self):
        self._browser: Browser | None = None
        self._page: Page | None = None

    @property
    def name(self) -> str:
        return "claude"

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
            await self._page.goto(self.URL, wait_until="domcontentloaded", timeout=10000)
            await asyncio.sleep(random.uniform(1, 2))

            # Find the input area
            input_area = await self._page.wait_for_selector(
                'div[contenteditable="true"], div.ProseMirror, textarea',
                timeout=4000,
            )
            if input_area:
                await input_area.click()
                await asyncio.sleep(0.5)

                # Type with human-like delays
                for char in prompt:
                    await input_area.type(char, delay=random.randint(30, 80))

                await asyncio.sleep(0.5)

                # Send the message
                send_btn = await self._page.query_selector(
                    'button[aria-label="Send Message"], button[data-testid="send-message"]'
                )
                if send_btn:
                    await send_btn.click()
                else:
                    await self._page.keyboard.press("Enter")

            # Wait for response
            await asyncio.sleep(5)

            # Wait for streaming to complete
            for _ in range(60):
                stop_btn = await self._page.query_selector(
                    'button[aria-label="Stop Response"], button.stop-button'
                )
                if not stop_btn:
                    break
                await asyncio.sleep(1)

            await asyncio.sleep(2)

            # Extract response text
            response_elements = await self._page.query_selector_all(
                'div[data-is-streaming], div.font-claude-message, '
                'div[class*="message"] div[class*="markdown"]'
            )

            response_text = ""
            if response_elements:
                last = response_elements[-1]
                response_text = await last.inner_text()

            # Extract citations
            citations = []
            links = await self._page.query_selector_all(
                'a[href^="http"]:not([href*="claude.ai"]):not([href*="anthropic.com"])'
            )

            seen_urls = set()
            position = 1
            for link in links:
                href = await link.get_attribute("href")
                title = await link.inner_text()

                if href and href not in seen_urls:
                    seen_urls.add(href)
                    citations.append(CitationResult(
                        url=href,
                        domain=self.extract_domain(href),
                        title=title.strip() if title else "",
                        position=position,
                    ))
                    position += 1

            return LLMResult(
                response_text=response_text,
                citations=citations,
                success=True,
                duration_seconds=int(time.time() - start),
            )

        except Exception as e:
            return LLMResult(
                success=False,
                error_message=f"Claude scraper error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )

    async def cleanup(self):
        if self._browser:
            await self._browser.close()
