"""
ChatGPT Scraper — Playwright-based automation for ChatGPT web UI.
Extracts responses and cited sources from chatgpt.com.
"""

import asyncio
import time
import random
from playwright.async_api import async_playwright, Page, Browser

from backend.config import settings
from backend.services.scraping.base import BaseScraper, LLMResult, CitationResult


class ChatGPTScraper(BaseScraper):
    """Automate ChatGPT web UI using Playwright."""

    URL = "https://chatgpt.com"

    def __init__(self):
        self._browser: Browser | None = None
        self._page: Page | None = None

    @property
    def name(self) -> str:
        return "chatgpt"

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

        # Stealth: remove webdriver flag
        await self._page.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        """)

    async def query(self, prompt: str) -> LLMResult:
        if not self._page:
            await self.initialize()

        start = time.time()

        try:
            # Navigate to ChatGPT
            await self._page.goto(self.URL, wait_until="domcontentloaded", timeout=10000)
            await asyncio.sleep(random.uniform(1, 2))

            # Type the prompt with human-like delays
            textarea = await self._page.wait_for_selector(
                'div[id="prompt-textarea"], textarea[placeholder*="Message"], #prompt-textarea',
                timeout=4000,
            )
            if textarea:
                await textarea.click()
                await asyncio.sleep(0.5)

                # Type character by character for human-like behavior
                for char in prompt:
                    await textarea.type(char, delay=random.randint(30, 80))
                    if random.random() < 0.05:  # 5% chance of a pause
                        await asyncio.sleep(random.uniform(0.2, 0.5))

                await asyncio.sleep(0.5)

                # Press Enter or click send button
                send_btn = await self._page.query_selector(
                    'button[data-testid="send-button"], button[aria-label="Send prompt"]'
                )
                if send_btn:
                    await send_btn.click()
                else:
                    await self._page.keyboard.press("Enter")

            # Wait for response to complete
            await asyncio.sleep(3)

            # Wait for response to stop streaming (look for the copy button or stop button disappearing)
            for _ in range(60):  # Max 60 seconds
                stop_btn = await self._page.query_selector(
                    'button[aria-label="Stop generating"], button[data-testid="stop-button"]'
                )
                if not stop_btn:
                    break
                await asyncio.sleep(1)

            await asyncio.sleep(2)

            # Extract response text
            response_elements = await self._page.query_selector_all(
                'div[data-message-author-role="assistant"] .markdown, '
                'div.agent-turn .markdown'
            )

            response_text = ""
            if response_elements:
                last_response = response_elements[-1]
                response_text = await last_response.inner_text()

            # Extract citations/sources
            citations = []
            source_elements = await self._page.query_selector_all(
                'a[href]:not([href^="javascript"]):not([href^="#"])'
            )

            seen_urls = set()
            position = 1
            for elem in source_elements:
                href = await elem.get_attribute("href")
                title = await elem.inner_text()

                if href and href.startswith("http") and href not in seen_urls:
                    # Skip internal ChatGPT links
                    if "chatgpt.com" in href or "openai.com" in href:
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
                error_message=f"ChatGPT scraper error: {str(e)}",
                duration_seconds=int(time.time() - start),
            )

    async def cleanup(self):
        if self._browser:
            await self._browser.close()
