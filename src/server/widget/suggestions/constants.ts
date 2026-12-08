/** Webhook sản phẩm cập nhật chỉ mục liên tục, nên chỉ mục cũ vẫn dùng được lâu; dựng lại toàn bộ chạy ở chế độ nền. */
export const PRODUCT_INDEX_TTL_MS = 24 * 60 * 60 * 1000;
export const PRODUCT_INDEX_REFRESH_AFTER_MS = 60 * 60 * 1000;
/** Chỉ mục chưa có thì chờ dựng tối đa chừng này rồi trả "đang chuẩn bị", để trình duyệt không bị quá giờ. */
export const PRODUCT_INDEX_WAIT_MS = 8_000;
export const PRODUCT_INDEX_MAX_TOTAL_PRODUCTS = 25_000;
export const PRODUCT_INDEX_PAGE_LIMIT = 250;
export const PRODUCT_INDEX_MAX_PAGES = 200;

export const KEYWORD_CANDIDATE_LIMIT = 150;
export const KEYWORD_LOOKUP_LIMIT = 15;
export const TITLE_WEIGHT = 3;
export const BODY_WEIGHT = 1;
export const BODY_COUNT_CAP = 3;
export const MIN_KEYWORD_LENGTH = 3;
export const MIN_PHRASE_SYLLABLE_LENGTH = 2;
export const MAX_NGRAM_SIZE = 3;

export const BM25_K1 = 1.2;
export const BM25_B = 0.75;

export const SearchField = {
  Title: 'title',
  TypeTag: 'typeTag',
  Vendor: 'vendor',
} as const;
export type SearchField = (typeof SearchField)[keyof typeof SearchField];

export const SEARCH_FIELDS: readonly SearchField[] = [SearchField.Title, SearchField.TypeTag, SearchField.Vendor];

export const FIELD_WEIGHTS: Readonly<Record<SearchField, number>> = {
  [SearchField.Title]: 1,
  [SearchField.TypeTag]: 0.5,
  [SearchField.Vendor]: 0.25,
};

export type NgramSize = 1 | 2 | 3;

export const NGRAM_BOOST: Readonly<Record<NgramSize, number>> = { 1: 1, 2: 2, 3: 3 };

export const RELATED_MIN_SCORE_RATIO = 0.2;
export const RELATED_MIN_SINGLE_IDF = 1;

export const MAX_PER_LINE = 2;

export const SCORE_COMPARE_FACTOR = 1_000_000;
export const RESPONSE_SCORE_FACTOR = 1000;
