export type SearchResultType = 'page' | 'faq' | 'reizen';

export interface SearchResult {
  type: SearchResultType;
  id: string;
  title: string;
  snippet: string;
  url: string;
  group: 'Reizen' | 'Veelgestelde vragen' | "Pagina's";
  category?: string;
  extra?: string;
}

export interface SearchIndex {
  version: number;
  generatedAt: string;
  pages: SearchIndexPage[];
  faq: SearchIndexFaq[];
  reizen: SearchIndexReizen[];
}

export interface SearchIndexPage {
  type: 'page';
  id: string;
  title: string;
  url: string;
  content: string;
}

export interface SearchIndexFaq {
  type: 'faq';
  id: string;
  title: string;
  snippet: string;
  url: string;
  category: string;
}

export interface SearchIndexReizen {
  type: 'reizen';
  id: string;
  title: string;
  snippet: string;
  url: string;
  land: string;
  aantal: number;
  tags: string[];
}

/** Group label for each type */
export function getGroupLabel(type: SearchResultType): SearchResult['group'] {
  switch (type) {
    case 'reizen':
      return 'Reizen';
    case 'faq':
      return 'Veelgestelde vragen';
    case 'page':
      return "Pagina's";
  }
}

/** Normalize string: lowercase, remove accents, remove punctuation */
export function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Simple Levenshtein distance */
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, (_, i) => i);
  for (let j = 1; j <= n; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= m; i++) {
      const temp = dp[i];
      dp[i] = Math.min(
        dp[i] + 1,
        dp[i - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = temp;
    }
  }
  return dp[m];
}

/** Check if query matches haystack with fuzzy tolerance */
export function fuzzyMatch(query: string, haystack: string): { match: boolean; score: number } {
  const q = normalize(query);
  const h = normalize(haystack);

  if (!q) return { match: true, score: 0 };

  // Exact substring match
  if (h.includes(q)) return { match: true, score: h.indexOf(q) };

  // All query terms present (out of order)
  const qTerms = q.split(' ').filter(Boolean);
  const hTerms = h.split(' ').filter(Boolean);
  let allTermsMatch = true;
  let termScore = 0;
  for (const term of qTerms) {
    let bestTermDist = Infinity;
    for (const ht of hTerms) {
      const dist = levenshtein(term, ht);
      if (dist < bestTermDist) bestTermDist = dist;
    }
    // Tolerate 1 edit per 4 chars, max 2
    const tolerance = Math.min(2, Math.floor(term.length / 4));
    if (bestTermDist > tolerance) {
      allTermsMatch = false;
      break;
    }
    termScore += bestTermDist;
  }
  if (allTermsMatch) return { match: true, score: 100 + termScore };

  // Fallback: partial term matches
  let matches = 0;
  for (const term of qTerms) {
    for (const ht of hTerms) {
      if (levenshtein(term, ht) <= Math.min(2, Math.floor(term.length / 4))) {
        matches++;
        break;
      }
    }
  }
  if (matches >= Math.ceil(qTerms.length / 2)) {
    return { match: true, score: 200 + qTerms.length - matches };
  }

  return { match: false, score: Infinity };
}

/** Highlight matching terms in text */
export function highlightMatch(text: string, query: string): string {
  if (!query.trim()) return text;
  const qTerms = normalize(query).split(' ').filter(Boolean);
  let result = text;
  // Sort by length desc to avoid nested marks
  qTerms.sort((a, b) => b.length - a.length);
  for (const term of qTerms) {
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    result = result.replace(regex, '<mark>$1</mark>');
  }
  return result;
}

/** Search function: returns filtered and scored results */
export function searchIndex(index: SearchIndex, query: string): SearchResult[] {
  if (!query.trim()) return [];

  const results: SearchResult[] = [];

  // Pages
  for (const page of index.pages) {
    const { match, score } = fuzzyMatch(query, `${page.title} ${page.content}`);
    if (match) {
      results.push({
        type: 'page',
        id: page.id,
        title: page.title,
        snippet: highlightMatch(page.content.slice(0, 160), query),
        url: page.url,
        group: "Pagina's",
        extra: score.toString(),
      });
    }
  }

  // FAQ
  for (const item of index.faq) {
    const { match, score } = fuzzyMatch(query, `${item.title} ${item.snippet} ${item.category}`);
    if (match) {
      results.push({
        type: 'faq',
        id: item.id,
        title: item.title,
        snippet: highlightMatch(item.snippet, query),
        url: item.url,
        group: 'Veelgestelde vragen',
        category: item.category,
        extra: score.toString(),
      });
    }
  }

  // Reizen
  for (const item of index.reizen) {
    const { match, score } = fuzzyMatch(query, `${item.title} ${item.snippet} ${item.tags.join(' ')}`);
    if (match) {
      results.push({
        type: 'reizen',
        id: item.id,
        title: item.title,
        snippet: highlightMatch(item.snippet, query),
        url: item.url,
        group: 'Reizen',
        extra: score.toString(),
      });
    }
  }

  // Sort by score (lower is better), then by group order: Reizen > FAQ > Pagina's
  const groupOrder = { Reizen: 0, 'Veelgestelde vragen': 1, "Pagina's": 2 };
  return results.sort((a, b) => {
    const sa = Number(a.extra || '0');
    const sb = Number(b.extra || '0');
    if (sa !== sb) return sa - sb;
    return groupOrder[a.group] - groupOrder[b.group];
  });
}
