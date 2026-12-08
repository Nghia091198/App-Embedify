import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { SUGGESTION_RETURN_LIMIT, SuggestionBasis } from '../../../shared/constants/suggestions.js';
import { ContentType, isMissingBlogId } from '../../../shared/constants/contentType.js';
import type { AdminContentSuggestionsResponse } from '../../../shared/types/adminApi.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { listBlocksForContent } from '../../db/widgetBlocks.js';
import { runAsBackground } from '../../haravan/api/callPriority.js';
import type { ShopContext } from '../../hono/middleware/session.js';
import { fetchContentDetail } from '../contents/fetchContentDetail.js';
import { buildProductIndex } from './buildProductIndex.js';
import { PRODUCT_INDEX_WAIT_MS, RESPONSE_SCORE_FACTOR } from './constants.js';
import { extractKeywords } from './keywords.js';
import type { IndexedProduct, ProductIndex } from './productIndex.js';
import { productIndexCache } from './productIndexCache.js';
import { suggestFromIndex } from './scoreSuggestions.js';

export type LoadSuggestionsResult =
  | { kind: 'ok'; body: AdminContentSuggestionsResponse }
  | { kind: 'rejected'; code: typeof ApiErrorCode.BlogIdRequired | typeof ApiErrorCode.NotFound };

function toListItem(product: IndexedProduct) {
  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    price: product.price ?? undefined,
    available: product.available,
    published: product.published,
    thumbnail: product.thumbnail,
  };
}

const PREPARING_BODY: AdminContentSuggestionsResponse = { items: [], basis: SuggestionBasis.Recent, preparing: true };

function lookupProductIndex(shop: ShopContext, waitMs: number): Promise<ProductIndex | null> {
  return productIndexCache.lookup(
    shop.orgId,
    () => runAsBackground(() => buildProductIndex({ orgId: shop.orgId, accessToken: shop.token })),
    waitMs,
  );
}

export function warmProductIndex(shop: ShopContext): void {
  lookupProductIndex(shop, 0).catch(() => undefined);
}

export async function loadSuggestions({ shop, content }: { shop: ShopContext; content: ContentRef }): Promise<LoadSuggestionsResult> {
  if (isMissingBlogId(content)) return { kind: 'rejected', code: ApiErrorCode.BlogIdRequired };

  const [detail, blocks, index] = await Promise.all([
    fetchContentDetail(shop.token, content),
    listBlocksForContent(shop.orgId, content.type, content.id),
    lookupProductIndex(shop, PRODUCT_INDEX_WAIT_MS),
  ]);
  if (!detail) return { kind: 'rejected', code: ApiErrorCode.NotFound };
  if (!index) return { kind: 'ok', body: PREPARING_BODY };

  const excludeIds = new Set<string>(blocks.flatMap((block) => block.product_ids.map(String)));
  if (content.type === ContentType.Product) excludeIds.add(content.id);

  const result = suggestFromIndex({
    index,
    keywords: extractKeywords({ title: detail.title, bodyHtml: detail.body_html ?? '' }),
    excludeIds,
    limit: SUGGESTION_RETURN_LIMIT,
  });

  return {
    kind: 'ok',
    body: {
      preparing: false,
      basis: result.basis,
      items: result.items.map(({ product, score, matched }) => ({
        product: toListItem(product),
        score: Math.round(score * RESPONSE_SCORE_FACTOR) / RESPONSE_SCORE_FACTOR,
        matched,
      })),
    },
  };
}
