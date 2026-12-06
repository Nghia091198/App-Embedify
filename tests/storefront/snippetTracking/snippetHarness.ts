import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Window } from 'happy-dom';
import { vi } from 'vitest';

const SNIPPET_PATH = resolve(__dirname, '../../../public/widget-snippet.js');
const SNIPPET_SOURCE = readFileSync(SNIPPET_PATH, 'utf8');

export const APP_ORIGIN = 'https://app.test';
export const ORG_ID = '200000883969';
export const CONTENT_ID = '123';
export const START_TIME_MS = 1_800_000_000_000;

export interface TrackedEvent {
  event_id: string;
  type: string;
  org_id: string;
  content_type: string;
  content_id: string;
  block_index: number;
  product_id: string;
  variant_id?: string;
  quantity?: number;
  visitor_id: string;
  render_mode: string;
  theme_family?: string;
  source: string;
  method: string;
  occurred_at: number;
}

export interface CartItem {
  product_id: number;
  variant_id: number;
  quantity: number;
}

export type CartMode = 'ok' | 'network' | 'bad_json';

export interface CartState {
  items: CartItem[];
  mode: CartMode;
}

export interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

export interface FakeFrame {
  iframe: HTMLIFrameElement;
  source: { postMessage: ReturnType<typeof vi.fn> };
}

export type BeaconMode = 'ok' | 'missing' | 'fails';
export type StorageMode = 'ok' | 'throws';

export interface HarnessOptions {
  url?: string;
  bodyHtml?: string;
  themeDeclaration?: Record<string, unknown> | null;
  beacon?: BeaconMode;
  storage?: StorageMode;
  webdriver?: boolean;
  trackingFlag?: boolean | undefined;
  productIds?: string[];
  cardHtml?: (productId: string) => string;
  cartAddOk?: boolean;
  storageSeed?: Record<string, string>;
  startTimeMs?: number;
  cartItems?: CartItem[];
}

export interface Harness {
  win: Window;
  doc: Document;
  fetchCalls: FetchCall[];
  fetchMock: ReturnType<typeof vi.fn>;
  cart: CartState;
  storageDump: () => Record<string, string>;
  cartReads: () => number;
  beaconCalls: Array<{ url: string; body: string }>;
  setNow: (ms: number) => void;
  advance: (ms: number) => void;
  settle: () => Promise<void>;
  events: () => TrackedEvent[];
  flush: () => void;
  addFrame: (blockIndex?: string) => FakeFrame;
  postFromFrame: (frame: FakeFrame, data: Record<string, unknown>) => void;
  postFromStranger: (data: Record<string, unknown>) => void;
  trusted: <T extends object>(event: T) => T;
  dispatch: (target: unknown, event: unknown) => void;
  click: (target: Element, init?: Record<string, unknown>) => MouseEvent;
  auxclick: (target: Element, button: number) => MouseEvent;
  close: () => Promise<void>;
}

export function defaultCardHtml(productId: string): string {
  return `<div data-emb-product-id="${productId}"><a class="card-link" href="/products/item-${productId}"><img alt="" src="/i.png"></a><button type="button" class="card-add" data-variant-id="${productId}00001">Thêm</button></div>`;
}

export const THEME_DECLARATION = {
  family: 'FOX',
  version: '1.0.0',
  contract: 1,
  cardView: 'embedify-loop',
  batchLimit: 50,
  cartApi: '',
};

function themePlaceholder(): string {
  return `<img class="wg-block-placeholder" alt="" data-wg-app="${APP_ORIGIN}" data-wg-ct="article" data-wg-cid="${CONTENT_ID}" data-wg-org="${ORG_ID}" data-wg-block="0" data-wg-bid="9">`;
}

export function themeBodyHtml(): string {
  return `<main><p>Bài viết</p>${themePlaceholder()}</main>`;
}

export function createHarness(options: HarnessOptions = {}): Harness {
  const win = new Window({
    url: options.url ?? 'https://shop.test/blogs/news/bai-1',
    settings: {
      disableIframePageLoading: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      navigation: { disableMainFrameNavigation: true, disableChildFrameNavigation: true, disableChildPageNavigation: true },
    },
  });
  const doc = win.document as unknown as Document;
  const clock = { now: options.startTimeMs ?? START_TIME_MS };
  (win.Date as unknown as { now: () => number }).now = () => clock.now;

  const fetchCalls: FetchCall[] = [];
  const beaconCalls: Array<{ url: string; body: string }> = [];
  const trackingFlag = 'trackingFlag' in options ? options.trackingFlag : true;
  const productIds = options.productIds ?? ['1001'];
  const cart: CartState = { items: options.cartItems ? [...options.cartItems] : [], mode: 'ok' };
  const cardHtml = options.cardHtml ?? defaultCardHtml;

  const respond = (url: string): { ok: boolean; status: number; json: () => Promise<unknown>; text: () => Promise<string> } => {
    const json = async () => ({});
    if (url.includes('/api/widget/blocks')) {
      const payload = {
        has_slider: false,
        blocks: [
          {
            block_index: 0,
            title: 'Gợi ý',
            product_ids: productIds,
            display_type: 'grid',
            grid_desktop_cols: 4,
            grid_mobile_cols: 2,
            grid_gap_px: 16,
            slider_desktop_count: 4,
            slider_mobile_count: 1.5,
          },
        ],
        config: { theme_render_mode: 'theme', ...(trackingFlag === undefined ? {} : { tracking_enabled: trackingFlag }) },
      };
      return { ok: true, status: 200, json: async () => payload, text: async () => JSON.stringify(payload) };
    }
    if (url.startsWith('/search')) {
      const html = productIds.map(cardHtml).join('');
      return { ok: true, status: 200, json, text: async () => html };
    }
    if (url.includes('/cart/add.js')) {
      const ok = options.cartAddOk !== false;
      const body = ok ? { title: 'Áo', quantity: 1 } : { description: 'Hết hàng' };
      return { ok, status: ok ? 200 : 422, json: async () => body, text: async () => JSON.stringify(body) };
    }
    if (url.includes('/cart.js')) {
      if (cart.mode === 'network') throw new Error('offline');
      if (cart.mode === 'bad_json') {
        return {
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('bad json');
          },
          text: async () => 'not json',
        };
      }
      const body = { item_count: cart.items.reduce((sum, item) => sum + item.quantity, 0), items: cart.items };
      return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
    }
    return { ok: true, status: 204, json, text: async () => '' };
  };

  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    fetchCalls.push({ url, init });
    return respond(url);
  });
  (win as unknown as { __wgRecordFetch: unknown }).__wgRecordFetch = fetchMock;
  win.eval('window.fetch = function(url, init) { return window.__wgRecordFetch(url, init); };');

  const beacon = options.beacon ?? 'ok';
  Object.defineProperty(win.navigator, 'sendBeacon', {
    configurable: true,
    value:
      beacon === 'missing'
        ? undefined
        : (url: string, body: string) => {
            beaconCalls.push({ url, body });
            return beacon === 'ok';
          },
  });
  Object.defineProperty(win.navigator, 'webdriver', { configurable: true, value: options.webdriver === true });
  if (options.storage === 'throws') {
    Object.defineProperty(win, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('storage blocked');
      },
    });
  }

  if (options.storageSeed && options.storage !== 'throws') {
    for (const [key, value] of Object.entries(options.storageSeed)) win.localStorage.setItem(key, value);
  }

  if (options.themeDeclaration) {
    const declaration = doc.createElement('script');
    declaration.id = 'embedify-theme';
    declaration.setAttribute('type', 'application/json');
    declaration.textContent = JSON.stringify(options.themeDeclaration);
    doc.head.appendChild(declaration);
  }
  doc.body.innerHTML = options.bodyHtml ?? '';

  win.eval(SNIPPET_SOURCE);

  const settle = async () => {
    for (let i = 0; i < 6; i += 1) {
      await Promise.resolve();
      await new Promise<void>((done) => {
        setTimeout(done, 0);
      });
    }
  };

  const events = () =>
    beaconCalls.flatMap((call) => (JSON.parse(call.body) as { events: TrackedEvent[] }).events);

  const setNow = (ms: number) => {
    clock.now = ms;
  };

  const trusted = <T extends object>(event: T): T => {
    Object.defineProperty(event, 'isTrusted', { configurable: true, value: true });
    return event;
  };

  const frameCounter = { n: 0 };

  return {
    win,
    doc,
    fetchCalls,
    fetchMock,
    cart,
    storageDump: () => {
      const dump: Record<string, string> = {};
      for (let i = 0; i < win.localStorage.length; i += 1) {
        const key = String(win.localStorage.key(i));
        dump[key] = String(win.localStorage.getItem(key));
      }
      return dump;
    },
    cartReads: () => fetchCalls.filter((call) => call.url.includes('/cart.js')).length,
    beaconCalls,
    setNow,
    advance: (ms) => setNow(clock.now + ms),
    settle,
    events,
    flush: () => {
      win.dispatchEvent(new win.Event('pagehide'));
    },
    addFrame: (blockIndex = '0') => {
      frameCounter.n += 1;
      const iframe = doc.createElement('iframe') as HTMLIFrameElement;
      const params = new URLSearchParams({
        app: APP_ORIGIN,
        ct: 'article',
        cid: CONTENT_ID,
        org: ORG_ID,
        bi: blockIndex,
        ctx: 'storefront',
        bid: '9',
      });
      iframe.setAttribute('src', `${APP_ORIGIN}/widget-frame.html?${params.toString()}`);
      const source = { postMessage: vi.fn() };
      Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: source });
      doc.body.appendChild(iframe);
      return { iframe, source };
    },
    postFromFrame: (frame, data) => {
      const event = new win.Event('message');
      Object.defineProperties(event, {
        data: { value: data },
        source: { value: frame.source },
        origin: { value: APP_ORIGIN },
      });
      win.dispatchEvent(event);
    },
    postFromStranger: (data) => {
      const event = new win.Event('message');
      Object.defineProperties(event, {
        data: { value: data },
        source: { value: { postMessage: vi.fn() } },
        origin: { value: 'https://evil.test' },
      });
      win.dispatchEvent(event);
    },
    trusted,
    dispatch: (target, event) => {
      (target as { dispatchEvent: (value: unknown) => boolean }).dispatchEvent(event);
    },
    click: (target, init = {}) => {
      const event = trusted(new win.MouseEvent('click', { bubbles: true, cancelable: true, ...init })) as unknown as MouseEvent;
      target.dispatchEvent(event);
      return event;
    },
    auxclick: (target, button) => {
      const event = trusted(new win.MouseEvent('auxclick', { bubbles: true, cancelable: true, button })) as unknown as MouseEvent;
      target.dispatchEvent(event);
      return event;
    },
    close: async () => {
      await win.happyDOM.close();
    },
  };
}

export async function mountThemeBlock(options: HarnessOptions = {}): Promise<Harness> {
  const harness = createHarness({ themeDeclaration: THEME_DECLARATION, bodyHtml: themeBodyHtml(), ...options });
  await harness.settle();
  return harness;
}
