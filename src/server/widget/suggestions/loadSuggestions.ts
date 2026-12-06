import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ContentType, isMissingBlogId } from '../../../shared/constants/contentType.js';
import { SUGGESTION_RETURN_LIMIT } from '../../../shared/constants/suggestions.js';
import type { AdminContentSuggestionsResponse } from '../../../shared/types/adminApi.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { listBlocksForContent } from '../../db/widgetBlocks.js';
import type { ShopContext } from '../../hono/middleware/session.js';
import { fetchContentDetail } from '../contents/fetchContentDetail.js';
import { buildProductIndex } from './buildProductIndex.js';
import { RESPONSE_SCORE_FACTOR } from './constants.js';
import { extractKeywords } from './keywords.js';
import type { IndexedProduct } from './productIndex.js';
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

export async function loadSuggestions({ shop, content }: { shop: ShopContext; content: ContentRef }): Promise<LoadSuggestionsResult> {
  if (isMissingBlogId(content)) return { kind: 'rejected', code: ApiErrorCode.BlogIdRequired };

  const [detail, blocks, index] = await Promise.all([
    fetchContentDetail(shop.token, content),
    listBlocksForContent(shop.orgId, content.type, content.id),
    productIndexCache.get(shop.orgId, () => buildProductIndex({ orgId: shop.orgId, accessToken: shop.token })),
  ]);
  if (!detail) return { kind: 'rejected', code: ApiErrorCode.NotFound };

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
      basis: result.basis,
      items: result.items.map(({ product, score, matched }) => ({
        product: toListItem(product),
        score: Math.round(score * RESPONSE_SCORE_FACTOR) / RESPONSE_SCORE_FACTOR,
        matched,
      })),
    },
  };
}
