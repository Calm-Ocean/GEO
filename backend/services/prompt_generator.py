"""
Prompt Generator — Uses Google Gemini API to generate human-like GEO prompts.
"""

import asyncio
import json
import google.generativeai as genai
from backend.config import settings

# Configure the Gemini API if a real key is provided
def _is_valid_key(key: str | None) -> bool:
    return bool(key and key.strip() and not key.strip().startswith("your_"))


if _is_valid_key(settings.gemini_api_key):
    genai.configure(api_key=settings.gemini_api_key)

# Prompt categories that cover different search intents
PROMPT_CATEGORIES = [
    "informational",
    "comparison",
    "recommendation",
    "problem_solving",
    "discovery",
    "review",
]

CATEGORY_DESCRIPTIONS = {
    "informational": "General information-seeking queries about the brand or product category",
    "comparison": "Direct comparisons between the brand and its competitors",
    "recommendation": "Seeking recommendations in the product category",
    "problem_solving": "Looking for solutions to problems the brand/product solves",
    "discovery": "Exploring the category, finding top tools/products",
    "review": "Seeking reviews, opinions, or experiences with the brand/products",
}


async def generate_prompts(
    brand_name: str,
    competitors: list[str],
    industry: str | None = None,
    num_prompts: int = 12,
) -> list[dict]:
    """
    Generate human-like search prompts using Gemini API.

    Returns a list of dicts: [{text, category}]
    """
    competitors_str = ", ".join(competitors)
    industry_context = f" in the {industry} industry" if industry else ""

    system_prompt = f"""You are an expert at creating natural, human-like search queries that people 
would type into AI search engines like ChatGPT, Perplexity, Google, and Claude.

Your task is to generate {num_prompts} diverse search prompts for a GEO (Generative Engine Optimization) 
analysis campaign.

Brand: {brand_name}
Competitors: {competitors_str}
Industry: {industry_context}

Generate prompts across these categories:
- informational: General queries about what the brand does, features, pricing
- comparison: Direct "X vs Y" or "which is better" type queries
- recommendation: "What's the best..." or "Which tool should I use for..."
- problem_solving: Queries about problems/needs that the brand solves
- discovery: "Top 10...", "Best tools for...", category exploration
- review: "Is [brand] worth it?", "honest review of...", user experiences

CRITICAL RULES:
1. Prompts must sound like a REAL PERSON typed them — casual, conversational, sometimes with typos or informal language
2. Vary the length — some short (3-5 words), some longer and more detailed
3. Don't mention that these are for SEO/GEO analysis
4. Include the brand name in about 40% of prompts, competitors in about 20%, and keep the rest generic to the category
5. Mix question formats: some as questions, some as statements, some as commands
6. Make them feel like genuine curiosity, not marketing copy

Return ONLY a valid JSON array with objects containing "text" and "category" fields.
Example: [{{"text": "what's better notion or obsidian for students", "category": "comparison"}}]
"""

    if not _is_valid_key(settings.gemini_api_key):
        return _generate_fallback_prompts(brand_name, competitors, num_prompts)

    try:
        model = genai.GenerativeModel("gemini-2.0-flash")
        response = await asyncio.wait_for(
            asyncio.to_thread(
                model.generate_content,
                system_prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=0.9,
                    top_p=0.95,
                    max_output_tokens=4096,
                ),
                request_options={"timeout": 20},
            ),
            timeout=25.0,
        )

        # Extract JSON from the response
        response_text = response.text.strip()

        # Handle potential markdown code blocks in response
        if response_text.startswith("```"):
            # Remove ```json and ``` markers
            lines = response_text.split("\n")
            json_lines = []
            in_block = False
            for line in lines:
                if line.strip().startswith("```"):
                    in_block = not in_block
                    continue
                if in_block or not line.strip().startswith("```"):
                    json_lines.append(line)
            response_text = "\n".join(json_lines)

        prompts = json.loads(response_text)

        # Validate and clean
        validated = []
        for p in prompts:
            if isinstance(p, dict) and "text" in p and "category" in p:
                category = p["category"].lower().strip()
                if category not in PROMPT_CATEGORIES:
                    category = "informational"
                validated.append({
                    "text": p["text"].strip(),
                    "category": category,
                })

        return validated[:num_prompts]

    except json.JSONDecodeError:
        # Fallback: generate template-based prompts
        return _generate_fallback_prompts(brand_name, competitors, num_prompts)
    except Exception as e:
        print(f"Gemini API error: {e}")
        return _generate_fallback_prompts(brand_name, competitors, num_prompts)


def _generate_fallback_prompts(
    brand_name: str,
    competitors: list[str],
    num_prompts: int,
) -> list[dict]:
    """Template-based fallback if Gemini API fails."""
    comp1 = competitors[0] if competitors else "alternatives"
    comp2 = competitors[1] if len(competitors) > 1 else "other options"

    templates = [
        {"text": f"what is {brand_name} and is it any good", "category": "informational"},
        {"text": f"{brand_name} vs {comp1} which one should I use", "category": "comparison"},
        {"text": f"best alternatives to {brand_name}", "category": "discovery"},
        {"text": f"is {brand_name} worth the money in 2026", "category": "review"},
        {"text": f"what's the best tool for {brand_name.lower()} type of work", "category": "recommendation"},
        {"text": f"{brand_name} honest review pros and cons", "category": "review"},
        {"text": f"how does {comp1} compare to {brand_name}", "category": "comparison"},
        {"text": f"top tools like {brand_name} and {comp1}", "category": "discovery"},
        {"text": f"I need something for my team should I use {brand_name} or {comp2}", "category": "problem_solving"},
        {"text": f"what do people think about {brand_name}", "category": "review"},
        {"text": f"{brand_name} pricing plans explained", "category": "informational"},
        {"text": f"switching from {comp1} to {brand_name} is it worth it", "category": "comparison"},
    ]

    return templates[:num_prompts]
