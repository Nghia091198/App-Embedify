import {
  decodeHaravanWidgetEmbedPayload,
  WG_EMBED_COMMENT_PREFIX,
} from '../shared/lib/haravanWidgetPlaceholder.js';

export type PlaceholderInjectConfig = {
  ok: true;
  blockIndex: string;
  app: string;
  ct: string;
  cid: string;
  org: string;
  bid: string;
};

export type PlaceholderInjectConfigResult = PlaceholderInjectConfig | { ok: false };

function payloadToConfig(o: {
  app: string;
  org: string;
  ct: string;
  cid: string;
  bi: number;
  bid?: string;
}): PlaceholderInjectConfig {
  return {
    ok: true,
    blockIndex: String(o.bi),
    app: String(o.app).replace(/\/$/, ''),
    ct: String(o.ct),
    cid: String(o.cid),
    org: String(o.org),
    bid: o.bid ? String(o.bid) : '',
  };
}

function parseEmbedCommentText(txt: string): PlaceholderInjectConfig | null {
  const t = txt.trim();
  if (!t.startsWith(WG_EMBED_COMMENT_PREFIX)) return null;
  const o = decodeHaravanWidgetEmbedPayload(t.slice(WG_EMBED_COMMENT_PREFIX.length));
  if (!o) return null;
  return payloadToConfig(o);
}

/** Đi lùi theo previousSibling + leo parent (Haravan hay bọc placeholder trong `<p>`). */
export function findEmbedConfigWalkingBack(
  start: Node,
  root: Node = start.ownerDocument?.documentElement ?? start,
): PlaceholderInjectConfig | null {
  let node: Node | null = start;
  let steps = 0;
  const max = 64;
  while (node && steps < max && root.contains(node)) {
    let sib: Node | null = node.previousSibling;
    while (sib && steps < max) {
      steps += 1;
      if (sib.nodeType === Node.COMMENT_NODE) {
        const cfg = parseEmbedCommentText(String(sib.nodeValue ?? ''));
        if (cfg) return cfg;
      }
      sib = sib.previousSibling;
    }
    if (node.parentNode === root || node.parentNode == null) break;
    node = node.parentNode;
    steps += 1;
  }
  return null;
}

/** Đi tới từ comment embed — tìm `.wg-block-placeholder` phía sau trong DOM. */
export function findPlaceholderAfterComment(comment: Comment): Element | null {
  let node: Node | null = comment;
  let steps = 0;
  const max = 96;
  while (node && steps < max) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (el.classList.contains('wg-block-placeholder')) return el;
      if (el.classList.contains('wg-editor-caret')) {
        node = node.nextSibling;
        steps += 1;
        continue;
      }
    }
    if (node.firstChild) {
      node = node.firstChild;
      steps += 1;
      continue;
    }
    while (node && !node.nextSibling && steps < max) {
      node = node.parentNode;
      steps += 1;
    }
    if (!node) break;
    node = node.nextSibling;
    steps += 1;
  }
  return null;
}

export function readPlaceholderInjectConfig(
  placeholder: Element,
  root: ParentNode = placeholder.ownerDocument?.documentElement ?? placeholder,
): PlaceholderInjectConfigResult {
  const app0 = (placeholder.getAttribute('data-wg-app') || '').trim();
  if (app0) {
    return {
      ok: true,
      blockIndex: placeholder.getAttribute('data-wg-block') || '0',
      app: app0.replace(/\/$/, ''),
      ct: placeholder.getAttribute('data-wg-ct') || '',
      cid: placeholder.getAttribute('data-wg-cid') || '',
      org: placeholder.getAttribute('data-wg-org') || '',
      bid: placeholder.getAttribute('data-wg-bid') || '',
    };
  }
  const walked = findEmbedConfigWalkingBack(placeholder, root);
  if (walked) return walked;
  return { ok: false };
}
