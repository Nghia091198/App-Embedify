import {
  BODY_COUNT_CAP,
  BODY_WEIGHT,
  KEYWORD_CANDIDATE_LIMIT,
  MAX_NGRAM_SIZE,
  MIN_KEYWORD_LENGTH,
  MIN_PHRASE_SYLLABLE_LENGTH,
  type NgramSize,
  TITLE_WEIGHT,
} from './constants.js';
import { SHORT_NOUNS, STOP_WORDS_ACCENTED, STOP_WORDS_UNACCENTED } from './stopWords.js';
import { stripHtml, type Token, tokenizeSegments } from './tokenizer.js';

export { normalizeVietnamese, tokenizeNormalized } from './tokenizer.js';

export interface Keyword {
  term: string;
  key: string;
  size: NgramSize;
  weight: number;
}

interface KeywordDraft {
  term: string;
  size: NgramSize;
  inTitle: boolean;
  bodyCount: number;
}

const NUMERIC = /^\d+$/;

export function isStopToken(token: Token): boolean {
  const isUnaccented = token.raw === token.key;
  return (isUnaccented ? STOP_WORDS_UNACCENTED : STOP_WORDS_ACCENTED).has(token.raw);
}

function canJoinPhrase(token: Token): boolean {
  return token.key.length >= MIN_PHRASE_SYLLABLE_LENGTH && !NUMERIC.test(token.key) && !isStopToken(token);
}

function canStandAlone(token: Token): boolean {
  return token.key.length >= MIN_KEYWORD_LENGTH || SHORT_NOUNS.has(token.raw);
}

function splitIntoRuns(segment: readonly Token[]): Token[][] {
  const runs: Token[][] = [];
  let current: Token[] = [];
  for (const token of segment) {
    if (canJoinPhrase(token)) {
      current.push(token);
      continue;
    }
    if (current.length > 0) runs.push(current);
    current = [];
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

function hasRepeatedNeighbour(tokens: readonly Token[]): boolean {
  return tokens.some((token, index) => index > 0 && tokens[index - 1]!.key === token.key);
}

function collectNgrams(text: string, onNgram: (key: string, term: string, size: NgramSize) => void): void {
  for (const segment of tokenizeSegments(stripHtml(text))) {
    for (const run of splitIntoRuns(segment)) {
      for (let start = 0; start < run.length; start += 1) {
        for (let size = 1; size <= MAX_NGRAM_SIZE && start + size <= run.length; size += 1) {
          const tokens = run.slice(start, start + size);
          if (size === 1 && !canStandAlone(tokens[0]!)) continue;
          if (hasRepeatedNeighbour(tokens)) continue;
          onNgram(tokens.map((t) => t.key).join(' '), tokens.map((t) => t.raw).join(' '), size as NgramSize);
        }
      }
    }
  }
}

function keywordWeight(draft: KeywordDraft): number {
  return (draft.inTitle ? TITLE_WEIGHT : 0) + BODY_WEIGHT * Math.min(draft.bodyCount, BODY_COUNT_CAP);
}

export function extractKeywords({
  title,
  bodyHtml,
  max = KEYWORD_CANDIDATE_LIMIT,
}: {
  title: string;
  bodyHtml: string;
  max?: number;
}): Keyword[] {
  const drafts = new Map<string, KeywordDraft>();
  const draftFor = (key: string, term: string, size: NgramSize): KeywordDraft => {
    const existing = drafts.get(key);
    if (existing) return existing;
    const created: KeywordDraft = { term, size, inTitle: false, bodyCount: 0 };
    drafts.set(key, created);
    return created;
  };
  collectNgrams(title, (key, term, size) => {
    draftFor(key, term, size).inTitle = true;
  });
  collectNgrams(bodyHtml, (key, term, size) => {
    draftFor(key, term, size).bodyCount += 1;
  });

  const keywords: Keyword[] = [];
  for (const [key, draft] of drafts) keywords.push({ term: draft.term, key, size: draft.size, weight: keywordWeight(draft) });
  keywords.sort((a, b) => b.weight - a.weight || b.size - a.size || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return keywords.slice(0, Math.max(0, max));
}
