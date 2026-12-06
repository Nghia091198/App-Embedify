export const SuggestionBasis = {
  Related: 'related',
  Recent: 'recent',
} as const;

export type SuggestionBasis = (typeof SuggestionBasis)[keyof typeof SuggestionBasis];

export const SUGGESTION_RETURN_LIMIT = 12;
export const SUGGESTION_DISPLAY_LIMIT = 6;
