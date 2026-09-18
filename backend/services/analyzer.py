"""
Analysis Engine — Aggregates citation data and computes GEO metrics.
"""

from collections import Counter, defaultdict
from urllib.parse import urlparse


def analyze_campaign_data(responses_data: list[dict]) -> dict:
    """
    Analyze all LLM responses and citations to produce a GEO report.

    Args:
        responses_data: List of dicts with keys:
            - llm_name: str
            - prompt_text: str
            - response_text: str
            - citations: list[dict] with url, domain, title, position

    Returns:
        Analysis report dict with all computed metrics.
    """
    all_citations = []
    domain_counter = Counter()
    llm_domain_map = defaultdict(lambda: Counter())  # llm -> {domain: count}
    prompt_domain_map = defaultdict(set)  # prompt -> set of domains
    brand_mentions = defaultdict(int)  # domain -> mention count

    total_responses = len(responses_data)
    total_citations_count = 0

    for resp in responses_data:
        llm = resp.get("llm_name", "unknown")
        prompt = resp.get("prompt_text", "")
        citations = resp.get("citations", [])

        for cit in citations:
            url = cit.get("url", "")
            domain = cit.get("domain", "") or _extract_domain(url)
            title = cit.get("title", "")

            if not domain:
                continue

            all_citations.append({
                "url": url,
                "domain": domain,
                "title": title,
                "llm": llm,
                "prompt": prompt,
            })

            domain_counter[domain] += 1
            llm_domain_map[llm][domain] += 1
            prompt_domain_map[prompt].add(domain)
            total_citations_count += 1

    # ── Top Citations ─────────────────────────────────────────────
    top_citations = []
    for domain, count in domain_counter.most_common(25):
        urls = list(set(c["url"] for c in all_citations if c["domain"] == domain))
        top_citations.append({
            "domain": domain,
            "count": count,
            "percentage": round(count / total_citations_count * 100, 1) if total_citations_count else 0,
            "urls": urls[:5],  # Top 5 unique URLs
            "appears_in_llms": list(set(
                c["llm"] for c in all_citations if c["domain"] == domain
            )),
        })

    # ── LLM Comparison ────────────────────────────────────────────
    llm_comparison = {}
    for llm, domain_counts in llm_domain_map.items():
        llm_comparison[llm] = {
            "total_citations": sum(domain_counts.values()),
            "unique_domains": len(domain_counts),
            "top_domains": [
                {"domain": d, "count": c}
                for d, c in domain_counts.most_common(10)
            ],
        }

    # ── Source Categories ─────────────────────────────────────────
    source_categories = _categorize_sources(domain_counter)

    # ── Brand Visibility (placeholder — user can customize) ──────
    brand_visibility = {
        "total_unique_sources": len(domain_counter),
        "total_citations": total_citations_count,
        "avg_citations_per_response": round(total_citations_count / total_responses, 1) if total_responses else 0,
        "source_diversity_score": min(100, len(domain_counter) * 2),  # Higher is more diverse
    }

    # ── Recommendations ──────────────────────────────────────────
    recommendations = _generate_recommendations(top_citations, llm_comparison, source_categories)

    return {
        "top_citations": top_citations,
        "brand_visibility": brand_visibility,
        "share_of_voice": _compute_share_of_voice(all_citations),
        "llm_comparison": llm_comparison,
        "source_categories": source_categories,
        "recommendations": recommendations,
        "total_responses": total_responses,
        "total_citations": total_citations_count,
    }


def _extract_domain(url: str) -> str:
    try:
        parsed = urlparse(url)
        domain = parsed.netloc
        if domain.startswith("www."):
            domain = domain[4:]
        return domain
    except Exception:
        return ""


def _categorize_sources(domain_counter: Counter) -> dict:
    """Categorize citation sources into types."""
    categories = {
        "news": 0,
        "blog": 0,
        "official": 0,
        "review": 0,
        "social": 0,
        "encyclopedia": 0,
        "forum": 0,
        "other": 0,
    }

    news_indicators = ["news", "times", "post", "herald", "tribune", "bbc", "cnn", "reuters", "bloomberg", "techcrunch", "verge", "wired", "arstechnica"]
    blog_indicators = ["blog", "medium.com", "substack", "wordpress", "dev.to", "hashnode"]
    review_indicators = ["review", "g2.com", "capterra", "trustpilot", "trustradius", "pcmag", "cnet", "tomsguide"]
    social_indicators = ["reddit.com", "twitter.com", "x.com", "linkedin.com", "facebook.com", "youtube.com", "quora.com"]
    encyclopedia_indicators = ["wikipedia.org", "britannica.com", "investopedia.com"]
    forum_indicators = ["forum", "community", "discuss", "stackoverflow", "stackexchange"]

    for domain, count in domain_counter.items():
        dl = domain.lower()
        if any(ind in dl for ind in news_indicators):
            categories["news"] += count
        elif any(ind in dl for ind in blog_indicators):
            categories["blog"] += count
        elif any(ind in dl for ind in review_indicators):
            categories["review"] += count
        elif any(ind in dl for ind in social_indicators):
            categories["social"] += count
        elif any(ind in dl for ind in encyclopedia_indicators):
            categories["encyclopedia"] += count
        elif any(ind in dl for ind in forum_indicators):
            categories["forum"] += count
        else:
            categories["other"] += count

    return categories


def _compute_share_of_voice(all_citations: list[dict]) -> dict:
    """Compute share of voice across different domains."""
    total = len(all_citations)
    if total == 0:
        return {}

    domain_counts = Counter(c["domain"] for c in all_citations)
    sov = {}
    for domain, count in domain_counts.most_common(15):
        sov[domain] = round(count / total * 100, 1)

    return sov


def _generate_recommendations(
    top_citations: list[dict],
    llm_comparison: dict,
    source_categories: dict,
) -> list[dict]:
    """Generate actionable recommendations based on analysis."""
    recommendations = []

    if top_citations:
        top3 = [c["domain"] for c in top_citations[:3]]
        recommendations.append({
            "title": "Focus on Top-Cited Sources",
            "description": f"The most frequently cited sources are: {', '.join(top3)}. "
                          f"Ensure your brand has strong presence/mentions on these platforms through "
                          f"guest posts, PR coverage, or partnerships.",
            "priority": "high",
            "icon": "target",
        })

    # Check cross-LLM consistency
    if llm_comparison:
        all_llm_top_domains = set()
        for llm_data in llm_comparison.values():
            for d in llm_data.get("top_domains", [])[:5]:
                all_llm_top_domains.add(d["domain"])

        recommendations.append({
            "title": "Cross-LLM Source Strategy",
            "description": f"There are {len(all_llm_top_domains)} unique top domains across all LLMs. "
                          f"Focus on domains that appear consistently across multiple AI engines "
                          f"for maximum visibility.",
            "priority": "high",
            "icon": "layers",
        })

    # Category-based recommendations
    if source_categories:
        top_category = max(source_categories, key=source_categories.get)
        if top_category == "news":
            recommendations.append({
                "title": "Invest in PR & News Coverage",
                "description": "News sites are the most cited source category. Invest in press releases, "
                              "media relationships, and newsworthy content to increase your brand's "
                              "citation frequency.",
                "priority": "medium",
                "icon": "newspaper",
            })
        elif top_category == "blog":
            recommendations.append({
                "title": "Strengthen Blog Content Strategy",
                "description": "Blog content is heavily cited by AI engines. Create comprehensive, "
                              "data-rich blog posts that position your brand as a thought leader.",
                "priority": "medium",
                "icon": "pen-tool",
            })
        elif top_category == "review":
            recommendations.append({
                "title": "Boost Review Platform Presence",
                "description": "Review sites are prominently cited. Encourage satisfied customers "
                              "to leave reviews on G2, Capterra, and TrustPilot.",
                "priority": "medium",
                "icon": "star",
            })

    recommendations.append({
        "title": "Optimize Content for AI Extraction",
        "description": "Structure your content with clear headings, statistics, and direct answers. "
                      "AI engines favor content that uses answer-first formatting and embeds "
                      "specific data points.",
        "priority": "medium",
        "icon": "zap",
    })

    return recommendations
