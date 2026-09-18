"""
Gemini Scraper — Playwright-based automation for Google Gemini web UI.
Extracts responses and source citations from gemini.google.com.
"""

import asyncio
import time
import random
from playwright.async_api import async_playwright, Page, Browser

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class GeminiScraper(BaseScraper):
    """Automate Gemini web UI using Playwright."""

    URL = "https://gemini.google.com/app"

    def __init__(self):
        self._browser: Browser | None = None
        self._page: Page | None = None

    @property
    def name(self) -> str:
        return "gemini"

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
                'div.ql-editor, div[contenteditable="true"], rich-textarea textarea',
                timeout=4000,
            )
            if input_area:
                await input_area.click()
                await asyncio.sleep(0.5)

                for char in prompt:
                    await input_area.type(char, delay=random.randint(30, 80))

                await asyncio.sleep(0.5)

                # Send
                send_btn = await self._page.query_selector(
                    'button[aria-label="Send message"], button.send-button, '
                    'button[data-test-id="send-button"]'
                )
                if send_btn:
                    await send_btn.click()
                else:
                    await self._page.keyboard.press("Enter")

            # Wait for response
            await asyncio.sleep(5)

            # Wait for streaming to finish
            for _ in range(60):
                loading = await self._page.query_selector(
                    '.loading-indicator, [aria-label="Stop"], button[aria-label="Stop responding"]'
                )
                if not loading:
                    break
                await asyncio.sleep(1)

            await asyncio.sleep(2)

            # Extract response text
            response_elements = await self._page.query_selector_all(
                'message-content .markdown, div.model-response-text, '
                'div[class*="response"] .markdown-content'
            )

            response_text = ""
            if response_elements:
                last = response_elements[-1]
                response_text = await last.inner_text()

            # Extract citations — Gemini shows sources in a "Sources" section
            citations = []
            source_chips = await self._page.query_selector_all(
                'source-card a, a.source-link, cite a, '
                'div[class*="source"] a[href^="http"]'
            )

            seen_urls = set()
            position = 1
            for chip in source_chips:
                href = await chip.get_attribute("href")
                title = await chip.inner_text()

                if href and href.startswith("http") and href not in seen_urls:
                    if "google.com/gemini" in href or "google.com/app" in href:
                        continue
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
                error_message=f"Gemini scraper error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )

    async def cleanup(self):
        if self._browser:
            await self._browser.close()
