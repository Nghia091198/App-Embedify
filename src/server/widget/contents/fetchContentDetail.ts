import { ContentType } from '../../../shared/constants/contentType.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { getArticle, getPage } from '../../haravan/services/contents.js';
import { getProductDetail } from '../../haravan/services/products.js';

export function fetchContentDetail(token: string, content: ContentRef) {
  switch (content.type) {
    case ContentType.Article:
      return getArticle(token, content.blogId ?? '', content.id);
    case ContentType.Page:
      return getPage(token, content.id);
    case ContentType.Product:
      return getProductDetail(token, content.id);
    default: {
      const unhandled: never = content.type;
      return unhandled;
    }
  }
}
