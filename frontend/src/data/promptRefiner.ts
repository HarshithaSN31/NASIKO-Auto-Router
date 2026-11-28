/**
 * Smart Prompt Refiner & Cost De-escalation Engine
 * 
 * Detects broad, unconstrained, or heavy prompts that force routing to expensive
 * Frontier Models ($0.0040), and suggests specified, scoped alternatives that
 * can be reliably executed on Cheap Tier Models ($0.0004 - $0.0008), unlocking ~80% savings.
 */

export interface PromptRecommendation {
  originalText: string;
  recommendedText: string;
  reason: string;
  sourceCategory: string;
  originalTier: 'frontier-default';
  recommendedTier: 'fast-default';
  originalModelName: string;
  recommendedModelName: string;
  originalCostUsd: number;
  recommendedCostUsd: number;
  savingsPct: number;
  specificationTag: string;
}

export function analyzePromptForDownshifting(text: string): PromptRecommendation | null {
  const trimmed = text.trim();
  if (trimmed.length < 8) return null;
  const lower = trimmed.toLowerCase();

  // 1. Broad Hackathon / Web Scraping Queries (User's Core Example)
  if (
    /\b(scrape|web scrape|crawl|spider|extract from web)\b/i.test(lower) &&
    /\b(hackathon|hackathons|winner|winners|project|projects|window|windows|site|sites|internet|all web)\b/i.test(lower)
  ) {
    // If user already specified GitHub / exact repository scope, it is already optimized!
    if (/\b(github|gitlab|devpost|api endpoint)\b/i.test(lower) && /\b(repository|repo|names? only)\b/i.test(lower)) {
      return null;
    }

    return {
      originalText: trimmed,
      recommendedText: 'I need hackathon winner names and project repositories, web scrape specifically from GitHub & Devpost.',
      reason: 'Unconstrained web scraping across arbitrary sites requires a heavy reasoning browser agent ($0.0040). Specifying target fields (names, repositories) and a structured source (GitHub) lets a lightweight cheap agent ($0.0008) handle it with zero hallucination.',
      sourceCategory: 'Web Scraping & Data Extraction',
      originalTier: 'frontier-default',
      recommendedTier: 'fast-default',
      originalModelName: 'Claude Opus / GPT-4o (Frontier)',
      recommendedModelName: 'Gemini 2.5 Flash / GPT-4o mini (Cheap)',
      originalCostUsd: 0.0040,
      recommendedCostUsd: 0.0008,
      savingsPct: 80.0,
      specificationTag: 'Scoped Source (GitHub) & Target Fields',
    };
  }

  // 2. Generic unconstrained scraping / "Scrape the whole web"
  if (
    /\b(scrape out|scrape all|crawl all|search the whole web|scrape everything|find all information on web)\b/i.test(lower)
  ) {
    return {
      originalText: trimmed,
      recommendedText: 'Extract key summary points and official source URLs for the specified topic from Wikipedia and official documentation.',
      reason: 'Scraping the entire web triggers huge frontier agent web-search tools. Specifying trusted source domains (Wikipedia/Docs) enables the cheap model tier.',
      sourceCategory: 'Open Web Search',
      originalTier: 'frontier-default',
      recommendedTier: 'fast-default',
      originalModelName: 'Claude Opus (Systems Frontier)',
      recommendedModelName: 'GPT-4o mini (Cheap Tier)',
      originalCostUsd: 0.0040,
      recommendedCostUsd: 0.0008,
      savingsPct: 80.0,
      specificationTag: 'Domain Whitelist & Structured Fields',
    };
  }

  // 3. Broad Biology / Research essay
  if (
    /\b(write a research report about an animal|tell me everything about animals?|deep dive on all species|write a long essay on biology)\b/i.test(lower)
  ) {
    return {
      originalText: 'Extract 3 key evolutionary adaptations, diet, habitat, and conservation status for the specified species in structured bullet points.',
      recommendedText: 'Extract 3 key evolutionary adaptations, diet, habitat, and conservation status for the specified species in structured bullet points.',
      reason: 'Open-ended essays force high-token frontier generation (Claude 3.7 Sonnet). Restructuring to structured factual extraction allows Gemini Flash to execute at 85% lower cost.',
      sourceCategory: 'Scientific Research & Biology',
      originalTier: 'frontier-default',
      recommendedTier: 'fast-default',
      originalModelName: 'Claude 3.7 Sonnet (Research Frontier)',
      recommendedModelName: 'Gemini 2.5 Flash (Cheap Tier)',
      originalCostUsd: 0.0040,
      recommendedCostUsd: 0.0005,
      savingsPct: 87.5,
      specificationTag: 'Structured Schema over Open-Ended Prose',
    };
  }

  // 4. Broad P0 outage without logs
  if (
    /\b(why did system crash|investigate all servers|check every log in cluster|find all errors)\b/i.test(lower)
  ) {
    return {
      originalText: trimmed,
      recommendedText: 'Analyze PostgreSQL connection pool exhaustion log between 14:00 and 15:00 UTC and extract root-cause error code.',
      reason: 'Unfocused cluster-wide triage triggers frontier reasoning. Specifying timestamp window and component enables cheap tier pattern parsing.',
      sourceCategory: 'Incident Operations',
      originalTier: 'frontier-default',
      recommendedTier: 'fast-default',
      originalModelName: 'GPT-4o (Systems Frontier)',
      recommendedModelName: 'Claude 3.5 Haiku (Cheap Tier)',
      originalCostUsd: 0.0040,
      recommendedCostUsd: 0.0008,
      savingsPct: 80.0,
      specificationTag: 'Time-Bounded Log Slice',
    };
  }

  // 5. Broad code review
  if (
    /\b(review the whole codebase|check all code for bugs|rewrite all my code)\b/i.test(lower)
  ) {
    return {
      originalText: trimmed,
      recommendedText: 'Inspect the auth token validation handler in auth_service.py for unhandled null pointer exceptions.',
      reason: 'Whole-repo reviews overwhelm context and require frontier reasoning. Scoping down to a single function/file executes cleanly on the cheap tier.',
      sourceCategory: 'Code Review',
      originalTier: 'frontier-default',
      recommendedTier: 'fast-default',
      originalModelName: 'GPT-4o (Systems Frontier)',
      recommendedModelName: 'GPT-4o mini (Cheap Tier)',
      originalCostUsd: 0.0040,
      recommendedCostUsd: 0.0004,
      savingsPct: 90.0,
      specificationTag: 'Single-File Isolated Scope',
    };
  }

  return null;
}
