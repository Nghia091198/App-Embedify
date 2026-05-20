(function() {
    'use strict';
    var wgListenersBound = !!window.__wgSnippetListenersBound;

    function wgSanitizeCssColor(raw) {
        var t = String(raw == null ? '' : raw).trim();
        if (!t) return '#1d9e75';
        if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(t)) return t;
        if (/^[0-9A-Fa-f]{6}$/.test(t)) return '#' + t;
        if (/^[0-9A-Fa-f]{3}$/.test(t)) {
            return '#' + t[0] + t[0] + t[1] + t[1] + t[2] + t[2];
        }
        if (/^rgba?\(/i.test(t) && !/[;{}<]/.test(t)) return t;
        return '#1d9e75';
    }

    function wgSanitizeFontFamily(raw) {
        return String(raw == null ? '' : raw).replace(/[;}]/g, '').trim();
    }

    function wgDeriveFontFamilyFromImportUrl(url) {
        var raw = String(url || '').trim();
        if (!raw) return '';
        try {
            var parsed = new URL(raw);
            var families = [];
            parsed.searchParams.forEach(function(val, key) {
                if (key !== 'family' && key.indexOf('family') !== 0) return;
                var name = String(val).split(':')[0].replace(/\+/g, ' ').trim();
                if (name) families.push(name);
            });
            if (!families.length) return '';
            var quoted = families.map(function(f) {
                return "'" + String(f).replace(/'/g, '') + "'";
            }).join(', ');
            return quoted + ', system-ui, sans-serif';
        } catch (eDerive) {
            return '';
        }
    }

    function wgResolveFontFamily(importUrl, fontFamily) {
        var explicit = wgSanitizeFontFamily(fontFamily);
        if (explicit) return explicit;
        return wgSanitizeFontFamily(wgDeriveFontFamilyFromImportUrl(importUrl));
    }

    function wgApplyPublicTheme(d) {
        if (!d || typeof d !== 'object') return;
        var st = document.getElementById('wg-qv-config-style');
        if (!st) {
            st = document.createElement('style');
            st.id = 'wg-qv-config-style';
            document.head.appendChild(st);
        }
        var pc = wgSanitizeCssColor(d.primaryColor || d.primary_color);
        var ff = wgResolveFontFamily(
            d.fontImportUrl || d.font_import_url,
            d.fontFamily || d.font_family,
        );
        var chunk = ':root { --wg-color: ' + pc + ';';
        if (ff) chunk += ' --wg-font: ' + ff + ';';
        chunk += '}';
        var cc = String(d.customCss || d.custom_css || '').trim();
        if (cc) chunk += '\n' + cc;
        st.textContent = chunk;
        var fu = String(d.fontImportUrl || d.font_import_url || '').trim();
        if (fu) {
            var lid = 'wg-qv-font-link';
            var lk = document.getElementById(lid);
            if (!lk) {
                lk = document.createElement('link');
                lk.id = lid;
                lk.rel = 'stylesheet';
                lk.href = fu;
                document.head.appendChild(lk);
            } else if (lk.getAttribute('href') !== fu) {
                lk.setAttribute('href', fu);
            }
        }
        wgApplyCartCountSelector(d);
    }

    /** Selector badge giỏ theme — từ admin `theme_cart_count_selector` qua wg-config. */
    var wgCartCountSelectors = null;

    function wgParseCartCountSelectors(raw) {
        var t = String(raw == null ? '' : raw).trim();
        if (!t) return null;
        var parts = t.split(',');
        var out = [];
        for (var i = 0; i < parts.length; i++) {
            var p = String(parts[i] || '').trim();
            if (!p || /[;{}<]/.test(p)) continue;
            if (/^[.#\[]/.test(p)) {
                out.push(p);
                continue;
            }
            if (/^[a-zA-Z0-9_-]+$/.test(p)) out.push('.' + p);
        }
        return out.length ? out : null;
    }

    function wgApplyCartCountSelector(d) {
        if (!d || typeof d !== 'object') return;
        var raw = d.themeCartCountSelector || d.theme_cart_count_selector || d.cartCountSelector || '';
        wgCartCountSelectors = wgParseCartCountSelectors(raw);
    }

    (function wgEnsureRootThemeVars() {
        if (document.getElementById('wg-qv-config-style')) return;
        var st = document.createElement('style');
        st.id = 'wg-qv-config-style';
        st.textContent = ':root { --wg-color: #1d9e75; }';
        document.head.appendChild(st);
    })();

    var WG_VERSION = 'v32-inplace-seemore-dedupe';
    try { console.warn('[wg] snippet loaded', WG_VERSION); } catch (e) {}

    function wgIsHaravanAdminContext() {
        try {
            var path = String(location.pathname || '');
            if (path.indexOf('/admin') !== -1) return true;
            var ref = String(document.referrer || '');
            if (ref.indexOf('/admin') !== -1) return true;
            if (ref.indexOf('sale_channels') !== -1 && ref.indexOf('online_store') !== -1) return true;
        } catch (e) {}
        return false;
    }

    var WG_SKIP_STOREFRONT_INJECT = wgIsHaravanAdminContext();
    if (WG_SKIP_STOREFRONT_INJECT) {
        try { console.warn('[wg] admin — bỏ qua inject placeholder', WG_VERSION); } catch (e) {}
    }

    var WG_EMBED_PREFIX = 'wg:embed:v1:';

    function wgDecodeEmbedV1(b64url) {
        try {
            var b64 = String(b64url).replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            var bin = atob(b64);
            var bytes = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            var json = new TextDecoder('utf-8').decode(bytes);
            var o = JSON.parse(json);
            if (o.v !== 1 || !o.app || !o.org || !o.ct || !o.cid) return null;
            if (typeof o.bi === 'string' && /^\d+$/.test(o.bi)) o.bi = parseInt(o.bi, 10);
            if (typeof o.bi !== 'number' || !isFinite(o.bi)) return null;
            return o;
        } catch (e) {
            return null;
        }
    }

    function wgConfigFromEmbedPayload(o) {
        if (!o) return null;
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

    function wgParseEmbedCommentText(txt) {
        var t = String(txt || '').trim();
        if (t.indexOf(WG_EMBED_PREFIX) !== 0) return null;
        return wgConfigFromEmbedPayload(wgDecodeEmbedV1(t.slice(WG_EMBED_PREFIX.length)));
    }

    function wgFindEmbedConfigWalkingBack(startEl) {
        var node = startEl;
        var root = document.documentElement;
        var steps = 0;
        while (node && steps < 64) {
            var sib = node.previousSibling;
            while (sib && steps < 64) {
                steps++;
                if (sib.nodeType === 8) {
                    var cfg = wgParseEmbedCommentText(sib.nodeValue);
                    if (cfg) return cfg;
                }
                sib = sib.previousSibling;
            }
            if (!node.parentNode || node.parentNode === root) break;
            node = node.parentNode;
            steps++;
        }
        return null;
    }

    function wgFindPlaceholderAfterComment(commentNode) {
        var node = commentNode;
        var steps = 0;
        while (node && steps < 96) {
            if (node.nodeType === 1 && node.classList && node.classList.contains('wg-block-placeholder')) {
                return node;
            }
            if (node.firstChild) {
                node = node.firstChild;
                steps++;
                continue;
            }
            while (node && !node.nextSibling && steps < 96) {
                node = node.parentNode;
                steps++;
            }
            if (!node) break;
            node = node.nextSibling;
            steps++;
        }
        return null;
    }

    function wgReadPlaceholderConfig(placeholder) {
        var app0 = (placeholder.getAttribute('data-wg-app') || '').trim();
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
        var walked = wgFindEmbedConfigWalkingBack(placeholder);
        if (walked) return walked;
        return { ok: false };
    }

    function wgScanEmbedCommentsAndInject() {
        var root = document.body || document.documentElement;
        if (!root) return;
        var walker = document.createTreeWalker(root, 128 /* NodeFilter.SHOW_COMMENT */ , null);
        var cmt;
        while ((cmt = walker.nextNode())) {
            var cfg = wgParseEmbedCommentText(cmt.nodeValue);
            if (!cfg) continue;
            var ph = wgFindPlaceholderAfterComment(cmt);
            if (!ph || ph.getAttribute('data-wg-injected') === '1') continue;
            var iframe = wgCreateIframeFromConfig(cfg);
            if (!iframe || !ph.parentNode) continue;
            wgMountIframeForPlaceholder(ph, iframe);
        }
    }

    function wgFindPlaceholders() {
        return document.querySelectorAll('.wg-block-placeholder');
    }

    function wgCollectEmbedConfigsFromHtml() {
        var html = '';
        try { html = document.documentElement.innerHTML; } catch (e) { return []; }
        var re = /wg:embed:v1:([A-Za-z0-9_-]+)/g;
        var out = [];
        var m;
        while ((m = re.exec(html))) {
            var cfg = wgParseEmbedCommentText(WG_EMBED_PREFIX + m[1]);
            if (cfg) out.push(cfg);
        }
        return out;
    }

    function wgRemovePlaceholderElement(ph) {
        if (!ph) return;
        var wrap = ph.closest ? ph.closest('.wg-widget-embed') : null;
        if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
        else if (ph.parentNode) ph.parentNode.removeChild(ph);
    }

    function wgFindIframeWidgetIndexFromNode(node) {
        var el = node;
        var steps = 0;
        while (el && steps < 48) {
            var scan = el;
            for (var pass = 0; pass < 2; pass++) {
                if (pass === 1 && el.parentNode) scan = el.parentNode;
                else if (pass === 1) break;
                var sib = scan.previousSibling;
                while (sib) {
                    if (sib.nodeType === 8) {
                        var v = String(sib.nodeValue || '').trim();
                        var m = v.match(/^wg:iframe-widget:(\d+)$/);
                        if (m) return m[1];
                    }
                    sib = sib.previousSibling;
                }
            }
            el = el.parentNode;
            steps++;
        }
        return null;
    }

    function wgPlaceholderDedupeKey(ph) {
        var cfg = wgReadPlaceholderConfig(ph);
        if (cfg && cfg.ok) return wgConfigDedupeKey(cfg);
        var idx = wgFindIframeWidgetIndexFromNode(ph);
        if (idx != null) return 'idx:' + idx;
        var alt = (ph.getAttribute && ph.getAttribute('alt')) || '';
        var src = (ph.getAttribute && ph.getAttribute('src')) || '';
        if (alt || src) return 'skin:' + alt + ':' + src.slice(0, 96);
        return null;
    }

    function wgRemoveIframeSectionFromComment(startComment, idx) {
        var toRemove = [startComment];
        var endRe = new RegExp('^\\/wg:iframe-widget:' + idx + '$');
        var node = startComment.nextSibling;
        while (node) {
            toRemove.push(node);
            if (node.nodeType === 8 && endRe.test(String(node.nodeValue || '').trim())) break;
            node = node.nextSibling;
        }
        for (var r = 0; r < toRemove.length; r++) {
            var n = toRemove[r];
            if (n.parentNode) n.parentNode.removeChild(n);
        }
    }

    /** Gỡ section `<!--wg:iframe-widget:N-->` trùng trong DOM (Haravan lưu 2 lần). */
    function wgRemoveDuplicateIframeWidgetSectionsInDom() {
        var root = document.body;
        if (!root) return;
        var seen = Object.create(null);
        var walker = document.createTreeWalker(root, 128, null);
        var cmt;
        while ((cmt = walker.nextNode())) {
            var v = String(cmt.nodeValue || '').trim();
            var m = v.match(/^wg:iframe-widget:(\d+)$/);
            if (!m) continue;
            var idx = m[1];
            if (seen[idx]) {
                wgRemoveIframeSectionFromComment(cmt, idx);
                continue;
            }
            seen[idx] = true;
        }
    }

    function wgCountUniqueEmbedPayloadsInPage() {
        var html = '';
        try { html = document.documentElement.innerHTML; } catch (eCnt) { return 0; }
        var re = /wg:embed:v1:([A-Za-z0-9_-]+)/g;
        var seen = Object.create(null);
        var n = 0;
        var m;
        while ((m = re.exec(html))) {
            if (seen[m[1]]) continue;
            seen[m[1]] = true;
            n++;
        }
        return n;
    }

    function wgRemoveOrphanPlaceholdersBeyondEmbedCount() {
        var maxKeep = wgCountUniqueEmbedPayloadsInPage();
        if (maxKeep <= 0) return;
        var phs = [];
        var all = document.querySelectorAll('img.wg-block-placeholder, .wg-block-placeholder');
        for (var i = 0; i < all.length; i++) {
            var ph = all[i];
            if (ph.getAttribute('data-wg-slot-hidden') === '1') continue;
            if (ph.getAttribute('data-wg-injected') === '1') continue;
            phs.push(ph);
        }
        for (var j = maxKeep; j < phs.length; j++) {
            wgRemovePlaceholderElement(phs[j]);
        }
    }

    function wgDedupeWidgetEmbedWrappers() {
        var wraps = document.querySelectorAll('.wg-widget-embed');
        var seen = Object.create(null);
        for (var i = wraps.length - 1; i >= 0; i--) {
            var w = wraps[i];
            var ph = w.querySelector('.wg-block-placeholder, img.wg-ph-skin');
            if (!ph) continue;
            var key = wgPlaceholderDedupeKey(ph);
            if (!key) continue;
            if (seen[key]) {
                if (w.parentNode) w.parentNode.removeChild(w);
                continue;
            }
            seen[key] = true;
        }
    }

    function wgCleanupLegacyBodyPreloadIframes() {
        var ifs = document.querySelectorAll('iframe[src*="widget-frame.html"]');
        for (var i = 0; i < ifs.length; i++) {
            var fr = ifs[i];
            var css = fr.style.cssText || '';
            if (fr.parentNode !== document.body) continue;
            if (css.indexOf('position:fixed') === -1 && css.indexOf('left:-9999') === -1) continue;
            var entry = wgFindPreloadEntryByIframe(fr);
            if (entry && entry.placeholder && entry.placeholder.parentNode) {
                entry.placeholder.parentNode.insertBefore(fr, entry.placeholder);
                fr.style.cssText =
                    'width:100%;max-width:100%;border:0;display:block;height:1px;opacity:0;overflow:hidden;visibility:hidden;pointer-events:none;';
            } else if (fr.parentNode) {
                fr.parentNode.removeChild(fr);
            }
        }
    }

    function wgInjectByRegexFallback() {
        var cfgs = wgCollectEmbedConfigsFromHtml();
        if (!cfgs.length) return;
        var seenCfg = Object.create(null);
        var uniqueCfgs = [];
        for (var c = 0; c < cfgs.length; c++) {
            var k = wgConfigDedupeKey(cfgs[c]);
            if (!k || seenCfg[k]) continue;
            seenCfg[k] = true;
            uniqueCfgs.push(cfgs[c]);
        }
        var phs = document.querySelectorAll('.wg-block-placeholder:not([data-wg-injected="1"])');
        var injectCount = 0;
        for (var i = 0; i < phs.length && i < uniqueCfgs.length; i++) {
            var iframe = wgCreateIframeFromConfig(uniqueCfgs[i]);
            if (!iframe || !phs[i].parentNode) continue;
            wgMountIframeForPlaceholder(phs[i], iframe);
            injectCount++;
        }
        for (var j = injectCount; j < phs.length; j++) {
            wgRemovePlaceholderElement(phs[j]);
        }
    }

    function wgDebugPendingPlaceholders() {
        var all = document.querySelectorAll('.wg-block-placeholder');
        var pending = 0;
        for (var i = 0; i < all.length; i++) {
            if (all[i].getAttribute('data-wg-injected') !== '1') pending++;
        }
        if (pending > 0) {
            try { console.warn('[wg] placeholders chưa inject:', pending, WG_VERSION); } catch (e) {}
        }
    }

    var wgPreconnectHosts = Object.create(null);
    var wgPhCounter = 0;
    var wgPendingPreloads = Object.create(null);
    var wgFrameReadyListenerBound = false;
    var wgSeenIframeSrc = Object.create(null);

    function wgConfigDedupeKey(cfg) {
        if (!cfg || !cfg.ok) return '';
        return [cfg.org, cfg.ct, cfg.cid, cfg.blockIndex || '0'].join(':');
    }

    /** HTML tĩnh `.wg-block` trong mô tả + iframe → dup; gỡ tĩnh khi đang dùng iframe. */
    function wgRemoveStaleStaticWidgetBlocks() {
        var iframeMode =
            document.querySelector('iframe[src*="widget-frame.html"]') ||
            document.querySelector('img.wg-block-placeholder, .wg-block-placeholder');
        if (!iframeMode) return;
        var nodes = document.querySelectorAll('.wg-block.wg-block--grid, .wg-block.wg-block--slider');
        for (var i = nodes.length - 1; i >= 0; i--) {
            var el = nodes[i];
            if (el.closest && el.closest('iframe')) continue;
            var p = el.parentNode;
            if (p) p.removeChild(el);
        }
    }

    function wgDedupeWidgetIframes() {
        var seen = Object.create(null);
        var ifs = document.querySelectorAll('iframe[src*="widget-frame.html"]');
        for (var i = ifs.length - 1; i >= 0; i--) {
            var fr = ifs[i];
            var src = fr.getAttribute('src') || '';
            if (!src) continue;
            if (seen[src]) {
                if (fr.parentNode) fr.parentNode.removeChild(fr);
                continue;
            }
            seen[src] = true;
        }
    }

    /** Trùng config / cùng `wg:iframe-widget:N` → chỉ giữ một placeholder. */
    function wgDedupeBlockPlaceholders() {
        var seen = Object.create(null);
        var phs = document.querySelectorAll('img.wg-block-placeholder, .wg-block-placeholder');
        for (var i = phs.length - 1; i >= 0; i--) {
            var ph = phs[i];
            var key = wgPlaceholderDedupeKey(ph) || 'orphan:' + i;
            if (seen[key]) {
                wgRemovePlaceholderElement(ph);
                continue;
            }
            seen[key] = true;
        }
    }

    function wgHideSlotPlaceholder(ph) {
        if (!ph || ph.getAttribute('data-wg-slot-hidden') === '1') return;
        ph.setAttribute('data-wg-slot-hidden', '1');
        ph.style.cssText =
            'display:none!important;width:0!important;height:0!important;margin:0!important;' +
            'padding:0!important;border:0!important;opacity:0!important;overflow:hidden!important;' +
            'visibility:hidden!important;';
    }

    var wgMaxHeightOverrideStyleEl = null;
    var wgMaxHeightOverrideRules = [];

    function wgInjectMaxHeightOverride(el, minHeight) {
        if (!el || !el.dataset) return;
        if (!el.dataset.wgMaxFix) {
            el.dataset.wgMaxFix = String(Date.now() + Math.random()).replace('.', '');
        }
        var attr = el.dataset.wgMaxFix;
        var rule =
            '[data-wg-max-fix="' +
            attr +
            '"] { max-height: ' +
            Math.ceil(minHeight) +
            'px !important; overflow: visible !important; }';
        wgMaxHeightOverrideRules.push(rule);
        if (!wgMaxHeightOverrideStyleEl) {
            wgMaxHeightOverrideStyleEl = document.createElement('style');
            wgMaxHeightOverrideStyleEl.id = 'wg-max-height-override';
            document.head.appendChild(wgMaxHeightOverrideStyleEl);
        }
        wgMaxHeightOverrideStyleEl.textContent = wgMaxHeightOverrideRules.join('\n');
    }

    /**
     * Leo DOM từ iframe — gỡ max-height/overflow:hidden quá thấp (seemore/expandable theme).
     * Không cần config selector.
     */
    function wgIsScrollLockRiskElement(el) {
        if (!el || !el.tagName) return false;
        var tag = String(el.tagName).toLowerCase();
        return tag === 'html' || tag === 'body';
    }

    function wgAutoFixAncestorMaxHeight(iframe, iframeHeight) {
        if (!iframe || !iframeHeight || iframeHeight <= 0) return;

        var el = iframe.parentElement;
        var depth = 0;
        var maxDepth = 12;
        var buffer = 60;

        while (el && el !== document.body && depth < maxDepth) {
            depth++;
            if (wgIsScrollLockRiskElement(el)) {
                el = el.parentElement;
                continue;
            }
            try {
                var computed = window.getComputedStyle(el);
                var maxH = parseFloat(computed.maxHeight);

                if (isFinite(maxH) && maxH > 0 && maxH < iframeHeight + buffer) {
                    if (maxH >= 80 && maxH <= 800 && !iframe.dataset.wgCollapseThreshold) {
                        iframe.dataset.wgCollapseThreshold = String(Math.round(maxH));
                    }
                    if (!el.dataset.wgOrigMaxHeight) {
                        el.dataset.wgOrigMaxHeight = el.style.maxHeight || '';
                    }
                    el.style.maxHeight = 'none';

                    var afterComputed = parseFloat(window.getComputedStyle(el).maxHeight);
                    if (isFinite(afterComputed) && afterComputed > 0 && afterComputed < iframeHeight) {
                        wgInjectMaxHeightOverride(el, iframeHeight + buffer * 2);
                    }
                }

                var inlineH = parseFloat(el.style.height);
                if (isFinite(inlineH) && inlineH >= 80 && inlineH <= 800 && !iframe.dataset.wgCollapseThreshold) {
                    iframe.dataset.wgCollapseThreshold = String(Math.round(inlineH));
                }

                var overflow = (computed.overflow || '') + ' ' + (computed.overflowY || '');
                if (overflow.indexOf('hidden') !== -1) {
                    var scrollH = el.scrollHeight || 0;
                    if (scrollH < iframeHeight + buffer) {
                        if (!el.dataset.wgOrigOverflow) {
                            el.dataset.wgOrigOverflow = el.style.overflow || '';
                            el.dataset.wgOrigOverflowY = el.style.overflowY || '';
                        }
                        el.style.overflow = 'visible';
                        el.style.overflowY = 'visible';
                    }
                }
            } catch (eFix) {}

            el = el.parentElement;
        }
    }

    var SEEMORE_TOGGLE_QUERY =
        '.expandable-content_toggle, .js_expandable_content, [class*="viewmore"], [class*="view-more"], ' +
        '[class*="view_more"], [class*="seemore"], [class*="see-more"], a[class*="expand"], button[class*="expand"]';

    function wgNodeLooksLikeDescriptionHost(el) {
        if (!el || el.nodeType !== 1) return false;
        var cls = String(el.className || '');
        var id = String(el.id || '');
        if (el.getAttribute && el.getAttribute('itemprop') === 'description') return true;
        if (/description|product-detail|product_detail|product-content|expandable|prose|rte/i.test(cls)) {
            return true;
        }
        if (/description|product-detail/i.test(id)) return true;
        return false;
    }

    function wgMeasureIframeAwareHeightPure(scrollH, phHeights, iframeHeights) {
        var phSum = 0;
        var iframeSum = 0;
        var i;
        for (i = 0; i < (phHeights ? phHeights.length : 0); i++) phSum += Math.max(0, phHeights[i] | 0);
        for (i = 0; i < (iframeHeights ? iframeHeights.length : 0); i++) {
            iframeSum += Math.max(0, iframeHeights[i] | 0);
        }
        var base = Math.max(0, scrollH | 0);
        return Math.max(Math.max(0, base - phSum) + iframeSum, iframeSum);
    }

    function wgInferCollapseThresholdPx(candidates) {
        for (var c = 0; c < candidates.length; c++) {
            var n = candidates[c];
            if (typeof n === 'number' && isFinite(n) && n >= 80 && n <= 800) return Math.round(n);
        }
        return null;
    }

    function wgResolveCollapseThresholdPx(contentHeight, candidates) {
        var inferred = wgInferCollapseThresholdPx(candidates);
        if (inferred != null) return inferred;
        return Math.min(600, Math.max(120, Math.round(contentHeight * 0.48)));
    }

    function wgCollectPlaceholderHeightsIn(host) {
        var phs = host.querySelectorAll('.wg-block-placeholder, img.wg-ph-skin');
        var out = [];
        for (var i = 0; i < phs.length; i++) {
            var r = phs[i].getBoundingClientRect();
            out.push(Math.round(r.height) || phs[i].offsetHeight || 72);
        }
        return out;
    }

    function wgCollectIframeHeightsIn(host) {
        var ifs = host.querySelectorAll('iframe[src*="widget-frame.html"]');
        var out = [];
        for (var i = 0; i < ifs.length; i++) {
            var fr = ifs[i];
            var h = fr.offsetHeight || parseInt(String(fr.style.height || ''), 10);
            if (!h || !isFinite(h)) h = Math.round(fr.getBoundingClientRect().height) || 0;
            if (h > 0) out.push(h);
        }
        return out;
    }

    function wgMeasureHostIframeAwareHeight(host) {
        if (!host) return 0;
        var phHeights = wgCollectPlaceholderHeightsIn(host);
        var phs = host.querySelectorAll('.wg-block-placeholder, img.wg-ph-skin');
        var saved = [];
        var i;
        for (i = 0; i < phs.length; i++) {
            saved.push({ el: phs[i], display: phs[i].style.display });
            phs[i].style.display = 'none';
        }
        var prevH = host.style.height;
        var prevO = host.style.overflow;
        var prevM = host.style.maxHeight;
        host.style.height = 'auto';
        host.style.overflow = 'visible';
        host.style.maxHeight = 'none';
        var scrollH = host.scrollHeight || 0;
        var iframeHeights = wgCollectIframeHeightsIn(host);
        for (i = 0; i < saved.length; i++) saved[i].el.style.display = saved[i].display;
        host.style.height = prevH;
        host.style.overflow = prevO;
        host.style.maxHeight = prevM;
        return wgMeasureIframeAwareHeightPure(scrollH, phHeights, iframeHeights);
    }

    function wgFindSeemoreToggleNear(el) {
        if (!el) return { btn: null, wrap: null };
        var scopes = [el, el.parentElement];
        var s;
        for (s = 0; s < scopes.length; s++) {
            var scope = scopes[s];
            if (!scope || !scope.querySelector) continue;
            try {
                var btn = scope.querySelector(SEEMORE_TOGGLE_QUERY);
                if (btn) {
                    var wrap =
                        (btn.closest && btn.closest('[class*="expandable"]')) ||
                        scope.closest('[class*="expandable"]') ||
                        null;
                    return { btn: btn, wrap: wrap };
                }
            } catch (eQ) {}
        }
        return { btn: null, wrap: null };
    }

    function wgFindDescriptionHostFromIframe(iframe) {
        var el = iframe && iframe.parentElement;
        var fallback = null;
        for (var depth = 0; el && el !== document.body && depth < 18; depth++) {
            if (el.querySelector && el.querySelector('iframe[src*="widget-frame.html"]')) {
                if (!fallback) fallback = el;
                if (wgNodeLooksLikeDescriptionHost(el)) return el;
            }
            el = el.parentElement;
        }
        return fallback || (iframe && iframe.parentElement);
    }

    function wgShowSeemoreControl(btn) {
        if (!btn) return;
        if (btn.classList) {
            btn.classList.remove('d-none', 'hidden', 'is-hidden', 'wg-hidden');
        }
        btn.style.removeProperty('display');
        btn.removeAttribute('hidden');
        btn.setAttribute('aria-hidden', 'false');
    }

    /**
     * Đồng bộ nút「Xem thêm」theo chiều cao iframe thật (theme thường đo lúc còn placeholder).
     */
    function wgSumWidgetIframeHeightsInHost(host, fallbackH) {
        var sum = 0;
        if (host && host.querySelectorAll) {
            var ifs = host.querySelectorAll('iframe[src*="widget-frame.html"]');
            for (var i = 0; i < ifs.length; i++) {
                var fr = ifs[i];
                var h =
                    parseInt(String(fr.style.height || ''), 10) ||
                    fr.offsetHeight ||
                    Math.round(fr.getBoundingClientRect().height) ||
                    0;
                if (h > 0) sum += h;
            }
        }
        if (sum <= 0 && fallbackH > 0) sum = fallbackH;
        return sum;
    }

    function wgShouldApplySnippetHostCollapse(hasThemeToggle) {
        return !hasThemeToggle;
    }

    function wgSyncSeemoreFromIframe(iframe, iframeHeight) {
        if (!iframe || !iframeHeight || iframeHeight <= 0) return;

        var host = wgFindDescriptionHostFromIframe(iframe);
        if (!host) return;

        var iframeSum = wgSumWidgetIframeHeightsInHost(host, iframeHeight);
        var contentHeight = wgMeasureHostIframeAwareHeight(host);
        contentHeight = Math.max(contentHeight, iframeSum, iframeHeight);

        var computed = window.getComputedStyle(host);
        var captured = parseFloat(iframe.dataset.wgCollapseThreshold || '');
        var threshold = wgResolveCollapseThresholdPx(contentHeight, [
            isFinite(captured) ? captured : null,
            parseFloat(host.style.height),
            parseFloat(host.style.maxHeight),
            parseFloat(computed.height),
            parseFloat(computed.maxHeight),
        ]);

        var toggle = wgFindSeemoreToggleNear(host);
        if (!toggle.btn) {
            toggle = wgFindSeemoreToggleNear(host.parentElement);
        }

        if (contentHeight <= threshold) return;

        var hasThemeToggle = !!toggle.btn;
        var opened = toggle.wrap && toggle.wrap.classList && toggle.wrap.classList.contains('opened');

        if (hasThemeToggle) wgShowSeemoreControl(toggle.btn);

        if (!opened && wgShouldApplySnippetHostCollapse(hasThemeToggle)) {
            host.style.height = threshold + 'px';
            host.style.overflow = 'hidden';
            host.style.maxHeight = 'none';
        }

        try {
            document.dispatchEvent(
                new CustomEvent('wg-seemore-synced', {
                    detail: { contentHeightPx: contentHeight, thresholdPx: threshold },
                }),
            );
        } catch (eEv) {}
        var jq = window.jQuery || window.$;
        if (jq && jq.fn) {
            try {
                jq(document).trigger('wg:seemore-synced', [{ contentHeightPx: contentHeight, thresholdPx: threshold }]);
            } catch (eJq) {}
        }
        wgRerunThemeExpandableDesc(threshold, contentHeight);
    }

    /** Gọi lại logic seemore theme sau iframe có height — không hardcode ngưỡng px. */
    function wgRerunThemeExpandableDesc(thresholdPx, contentHeightPx) {
        var th = thresholdPx;
        var contentH = contentHeightPx || 0;
        if (!isFinite(th) || th <= 0) {
            th = wgResolveCollapseThresholdPx(contentH, []);
        }
        try {
            var jq = window.jQuery || window.$;
            if (jq && jq.fn && contentH > th) {
                jq('.expandable-content_toggle').removeClass('d-none hidden is-hidden');
            }
        } catch (eJqDesc) {}
        var fns = [];
        if (window.theme && typeof window.theme.expandableDescProduct === 'function') {
            fns.push(window.theme.expandableDescProduct);
        }
        try {
            if (
                window.Haravan &&
                window.Haravan.theme &&
                typeof window.Haravan.theme.expandableDescProduct === 'function'
            ) {
                fns.push(window.Haravan.theme.expandableDescProduct);
            }
        } catch (eHrv) {}
        for (var fi = 0; fi < fns.length; fi++) {
            try {
                fns[fi].call(window.theme || window);
            } catch (eFn) {}
        }
    }

    var wgSeemoreSyncTimers = Object.create(null);

    function wgScheduleSeemoreSync(iframe, h) {
        if (!iframe || !h || h <= 0) return;
        var timerKey = iframe.dataset.wgPhKey || iframe.src || 'wgiframe';
        if (wgSeemoreSyncTimers[timerKey]) {
            clearTimeout(wgSeemoreSyncTimers[timerKey]);
            wgSeemoreSyncTimers[timerKey] = null;
        }

        function runOnce() {
            function measureAndSync() {
                requestAnimationFrame(function() {
                    requestAnimationFrame(function() {
                        var liveH =
                            parseInt(String(iframe.style.height || ''), 10) ||
                            iframe.offsetHeight ||
                            Math.round(iframe.getBoundingClientRect().height) ||
                            h;
                        if (liveH > 0) wgSyncSeemoreFromIframe(iframe, liveH);
                    });
                });
            }
            measureAndSync();
            try {
                if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
                    document.fonts.ready.then(measureAndSync).catch(function() {});
                }
            } catch (eFonts) {}
        }

        runOnce();
        var delays = [80, 200, 500, 1200, 2500];
        for (var d = 0; d < delays.length; d++) {
            (function(ms, key) {
                wgSeemoreSyncTimers[key] = setTimeout(function() {
                    wgSeemoreSyncTimers[key] = null;
                    runOnce();
                }, ms);
            })(delays[d], timerKey + ':' + delays[d]);
        }
    }

    function wgScheduleSeemoreSyncAll() {
        var ifs = document.querySelectorAll('iframe[src*="widget-frame.html"]');
        for (var i = 0; i < ifs.length; i++) {
            var fr = ifs[i];
            var css = fr.style.cssText || '';
            if (css.indexOf('position:fixed') !== -1 && css.indexOf('left:-9999') !== -1) continue;
            if (fr.parentNode === document.body && fr.dataset.wgPreload === '1') continue;
            var h =
                parseInt(String(fr.style.height || ''), 10) ||
                fr.offsetHeight ||
                Math.round(fr.getBoundingClientRect().height) ||
                0;
            if (h > 0) wgScheduleSeemoreSync(fr, h);
        }
    }

    function wgOnIframeHeightApplied(fr, h) {
        if (!fr || !h) return;
        var prevH = parseFloat(fr.dataset.wgLastH || '0');
        var needFix = fr.dataset.wgMaxFixed !== '1' || h > prevH + 50;

        fr.style.height = h + 'px';
        if (!fr.style.transition) fr.style.transition = 'height 0.18s ease, opacity 0.12s ease';

        if (fr.dataset.wgPending === '1') {
            fr.dataset.wgPending = '0';
            fr.style.opacity = '1';
        }
        if (needFix) {
            wgAutoFixAncestorMaxHeight(fr, h);
            fr.dataset.wgMaxFixed = '1';
        }
        wgScheduleSeemoreSync(fr, h);
        fr.dataset.wgLastH = String(h);
    }

    function wgFinalizeStorefrontWidgetDom() {
        wgCleanupLegacyBodyPreloadIframes();
        wgRemoveDuplicateIframeWidgetSectionsInDom();
        wgDedupeWidgetEmbedWrappers();
        wgRemoveOrphanPlaceholdersBeyondEmbedCount();
        wgDedupeBlockPlaceholders();
        wgRemoveStaleStaticWidgetBlocks();
        wgDedupeWidgetIframes();
    }

    function wgPreconnectApp(appUrl) {
        var base = String(appUrl || '').trim().replace(/\/$/, '');
        if (!base || wgPreconnectHosts[base]) return;
        wgPreconnectHosts[base] = true;
        try {
            var origin = new URL(base).origin;
            ['preconnect', 'dns-prefetch'].forEach(function(rel) {
                var lk = document.createElement('link');
                lk.rel = rel;
                lk.href = origin;
                lk.crossOrigin = 'anonymous';
                document.head.appendChild(lk);
            });
        } catch (ePc) {}
    }

    function wgCreateIframeFromConfig(cfg) {
        if (!cfg || !cfg.ok) return null;
        var blockIndex = cfg.blockIndex || '0';
        var app = cfg.app;
        var ct = cfg.ct || '';
        var cid = cfg.cid || '';
        var org = cfg.org || '';
        var bid = cfg.bid || '';
        if (!app || !ct || !cid || !org) return null;
        wgPreconnectApp(app);
        var params = new URLSearchParams({
            app: app,
            ct: ct,
            cid: cid,
            org: org,
            bi: String(blockIndex),
            ctx: 'storefront',
        });
        if (bid) params.set('bid', bid);
        var src = app + '/widget-frame.html?' + params.toString();
        var iframe = document.createElement('iframe');
        iframe.src = src;
        iframe.setAttribute('scrolling', 'no');
        iframe.setAttribute('loading', 'eager');
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.setAttribute('title', 'Embedify ' + blockIndex);
        iframe.dataset.wgPending = '1';
        iframe.dataset.wgPreload = '1';
        iframe.addEventListener('load', function wgIframeLoadPing() {
            try {
                if (iframe.contentWindow) {
                    iframe.contentWindow.postMessage({ type: 'wg-request-height' }, '*');
                }
            } catch (eLd) {}
        });
        return iframe;
    }

    function wgApplyIframeLayout(iframe, heightPx) {
        var h = Math.max(48, Number(heightPx) | 0);
        iframe.style.cssText =
            'width:100%;max-width:100%;border:0;display:block;overflow:hidden;' +
            'opacity:1;transition:height 0.18s ease,opacity 0.12s ease;';
        iframe.style.height = h + 'px';
        iframe.dataset.wgPending = '0';
        iframe.dataset.wgPreload = '0';
    }

    function wgRevealPreloadedIframe(entry, heightPx) {
        if (!entry || !entry.iframe || !entry.placeholder) return;
        var iframe = entry.iframe;
        var ph = entry.placeholder;
        if (ph.getAttribute('data-wg-revealed') === '1') return;
        ph.setAttribute('data-wg-revealed', '1');
        if (ph.parentNode) ph.parentNode.removeChild(ph);
        wgApplyIframeLayout(iframe, heightPx);
        wgFinalizeStorefrontWidgetDom();
        wgBindIframeSeemoreObserver(iframe);
        wgOnIframeHeightApplied(iframe, heightPx);
        wgScheduleSeemoreSyncAll();
    }

    function wgBindIframeSeemoreObserver(iframe) {
        if (!iframe || iframe.dataset.wgSeemoreRo === '1') return;
        iframe.dataset.wgSeemoreRo = '1';
        function syncFromLiveHeight() {
            var liveH =
                parseInt(String(iframe.style.height || ''), 10) ||
                iframe.offsetHeight ||
                Math.round(iframe.getBoundingClientRect().height) ||
                0;
            if (liveH > 0) wgScheduleSeemoreSync(iframe, liveH);
        }
        if (typeof ResizeObserver !== 'undefined') {
            try {
                var ro = new ResizeObserver(syncFromLiveHeight);
                ro.observe(iframe);
            } catch (eRo) {}
        }
        if (typeof IntersectionObserver !== 'undefined') {
            try {
                var io = new IntersectionObserver(function(entries) {
                    if (entries[0] && entries[0].isIntersecting) syncFromLiveHeight();
                }, { threshold: 0.01 });
                io.observe(iframe);
            } catch (eIo) {}
        }
    }

    function wgFindPreloadEntryByIframe(iframe) {
        if (!iframe || !iframe.dataset || !iframe.dataset.wgPhKey) return null;
        return wgPendingPreloads[iframe.dataset.wgPhKey] || null;
    }

    function wgEnsureFrameReadyListener() {
        if (wgFrameReadyListenerBound) return;
        wgFrameReadyListenerBound = true;
        window.addEventListener('message', function(e) {
            var d = e.data;
            if (!d || typeof d !== 'object') return;
            var fr = findSourceIframe(e.source);
            if (!fr || (fr.getAttribute('src') || '').indexOf('widget-frame.html') === -1) return;
            var entry = wgFindPreloadEntryByIframe(fr);
            if (!entry) return;
            if (d.type === 'wg-frame-ready') {
                wgRevealPreloadedIframe(entry, d.height);
                delete wgPendingPreloads[fr.dataset.wgPhKey];
                return;
            }
            if (d.type === 'wg-widget-frame-resize' || d.type === 'wg-resize') {
                if (fr.dataset.wgPreload === '1') {
                    var rawH = d.height;
                    var h = Math.max(0, Number(rawH) | 0);
                    if (isFinite(h) && h > 0) {
                        wgRevealPreloadedIframe(entry, h);
                        delete wgPendingPreloads[fr.dataset.wgPhKey];
                    }
                }
            }
        });
    }

    function wgMountIframeInPlace(placeholder, iframe) {
        wgEnsureFrameReadyListener();
        var key = 'wgph' + String(++wgPhCounter);
        iframe.dataset.wgPhKey = key;
        placeholder.dataset.wgPhKey = key;
        placeholder.setAttribute('data-wg-injected', '1');
        wgHideSlotPlaceholder(placeholder);
        iframe.style.cssText =
            'width:100%;max-width:100%;border:0;display:block;height:1px;min-height:0;margin:0;padding:0;' +
            'opacity:0;overflow:hidden;visibility:hidden;pointer-events:none;';
        wgPendingPreloads[key] = { placeholder: placeholder, iframe: iframe };
        if (placeholder.parentNode) {
            placeholder.parentNode.insertBefore(iframe, placeholder);
        }
        setTimeout(function() {
            var entry = wgPendingPreloads[key];
            if (!entry || entry.iframe.dataset.wgPreload !== '1') return;
            try {
                if (entry.iframe.contentWindow) {
                    entry.iframe.contentWindow.postMessage({ type: 'wg-request-height' }, '*');
                }
            } catch (eReq) {}
        }, 6000);
    }

    function wgMountIframeForPlaceholder(placeholder, iframe) {
        if (!iframe || !placeholder) return;
        var src = iframe.getAttribute('src') || '';
        if (src && wgSeenIframeSrc[src]) {
            wgRemovePlaceholderElement(placeholder);
            return;
        }
        if (src) wgSeenIframeSrc[src] = true;
        wgMountIframeInPlace(placeholder, iframe);
    }

    function wgCreateIframeFromPlaceholder(placeholder) {
        return wgCreateIframeFromConfig(wgReadPlaceholderConfig(placeholder));
    }

    function wgRemoveEditorCarets() {
        var carets = document.querySelectorAll('.wg-editor-caret');
        for (var i = 0; i < carets.length; i++) {
            var el = carets[i];
            if (el && el.parentNode) el.parentNode.removeChild(el);
        }
        var descChecks = document.querySelectorAll('.wg-desc-check');
        for (var j = 0; j < descChecks.length; j++) {
            var dc = descChecks[j];
            if (dc && dc.parentNode) dc.parentNode.removeChild(dc);
        }
    }

    function wgUnwrapWidgetEmbeds() {
        var wraps = document.querySelectorAll('.wg-widget-embed');
        for (var w = 0; w < wraps.length; w++) {
            var wrap = wraps[w];
            var iframe = wrap.querySelector('iframe');
            if (!iframe || !wrap.parentNode) continue;
            wrap.parentNode.replaceChild(iframe, wrap);
        }
    }

    function wgInjectIframesFromPlaceholders() {
        if (WG_SKIP_STOREFRONT_INJECT) return;
        wgFinalizeStorefrontWidgetDom();
        var list = wgFindPlaceholders();
        for (var j = 0; j < list.length; j++) {
            var placeholder = list[j];
            if (placeholder.getAttribute('data-wg-injected') === '1') continue;
            var iframe = wgCreateIframeFromPlaceholder(placeholder);
            if (!iframe || !placeholder.parentNode) continue;
            wgMountIframeForPlaceholder(placeholder, iframe);
        }
        wgScanEmbedCommentsAndInject();
        wgInjectByRegexFallback();
        wgRemoveEditorCarets();
        wgUnwrapWidgetEmbeds();
        wgFinalizeStorefrontWidgetDom();
        wgScheduleSeemoreSyncAll();
        wgDebugPendingPlaceholders();
    }

    var wgInjectMoScheduled = false;

    function wgScheduleInjectFromDom() {
        if (wgInjectMoScheduled) return;
        wgInjectMoScheduled = true;
        requestAnimationFrame(function() {
            wgInjectMoScheduled = false;
            wgInjectIframesFromPlaceholders();
        });
    }

    var wgPlaceholderMo = null;

    function wgStartPlaceholderObserver() {
        if (WG_SKIP_STOREFRONT_INJECT) return;
        if (!window.MutationObserver || wgPlaceholderMo) return;
        wgPlaceholderMo = new MutationObserver(function() {
            wgScheduleInjectFromDom();
        });
        try {
            wgPlaceholderMo.observe(document.documentElement, { childList: true, subtree: true });
        } catch (e) {
            wgPlaceholderMo = null;
        }
    }

    function findSourceIframe(source) {
        var ifs = document.getElementsByTagName('iframe');
        for (var i = 0; i < ifs.length; i++) {
            try { if (ifs[i].contentWindow === source) return ifs[i]; } catch (e) {}
        }
        return null;
    }

    function originFromIframe(fr) {
        var src = fr.getAttribute('src') || '';
        if (!src) return '';
        try { return new URL(src, location.href).origin; } catch (e) { return ''; }
    }

    function updateCartCount() {
        if (!wgCartCountSelectors || !wgCartCountSelectors.length) return;
        fetch('/cart.js', { credentials: 'same-origin' })
            .then(function(r) { return r.json(); })
            .then(function(cart) {
                var n = cart && typeof cart.item_count === 'number' ? cart.item_count : 0;
                wgCartCountSelectors.forEach(function(s) {
                    try {
                        document.querySelectorAll(s).forEach(function(el) {
                            try { el.textContent = String(n); } catch (e) {}
                            try { el.setAttribute('data-cart-count', String(n)); } catch (e2) {}
                        });
                    } catch (eSel) {}
                });
            })
            .catch(function() {});
    }

    function replyToFrame(source, payload) {
        try { source.postMessage(payload, '*'); } catch (e) {}
    }

    function handleCartAdd(e) {
        var d = e.data;
        var reqId = d.reqId;
        var variantId = d.variantId;
        var quantity = Math.max(1, Number(d.quantity) || 1);
        var title = d.title || '';
        var src = e.source;
        if (!variantId) {
            wgPageToast('Thiếu variant ID', true);
            replyToFrame(src, { type: 'wg-add-to-cart-error', reqId: reqId, message: 'Thiếu variant ID' });
            return;
        }
        wgPageToast('Đang thêm vào giỏ…');
        var body = 'id=' + encodeURIComponent(variantId) + '&quantity=' + encodeURIComponent(quantity);
        fetch('/cart/add.js', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    Accept: 'application/json, text/javascript, */*; q=0.01',
                },
                body: body,
                credentials: 'same-origin',
            })
            .then(function(r) {
                return r.text().then(function(txt) {
                    var json = null;
                    try { json = JSON.parse(txt); } catch (x) {}
                    return { ok: r.ok, status: r.status, json: json, txt: txt };
                });
            })
            .then(function(out) {
                if (!out.ok) {
                    var msg = (out.json && (out.json.description || out.json.message)) || ('Lỗi ' + out.status);
                    wgPageToast(msg, true);
                    replyToFrame(src, { type: 'wg-add-to-cart-error', reqId: reqId, message: msg });
                    return;
                }
                var item = out.json || {};
                /** Toast dùng qty REQUEST (item.quantity là số đã có sẵn trong giỏ — sai ngữ cảnh). */
                wgPageToast('Đã thêm ' + quantity + ' × ' + (item.title || title || 'sản phẩm') + ' vào giỏ');
                replyToFrame(src, {
                    type: 'wg-add-to-cart-success',
                    reqId: reqId,
                    quantity: quantity,
                    title: item.title || title,
                    item: item,
                });
                updateCartCount();
            })
            .catch(function(err) {
                var m = (err && err.message) || 'Lỗi mạng';
                wgPageToast(m, true);
                replyToFrame(src, { type: 'wg-add-to-cart-error', reqId: reqId, message: m });
            });
    }

    // ============================================================
    // QUICKVIEW — render modal trong storefront page (không phụ thuộc iframe)
    // ============================================================
    var WG_QV = {
        state: null,
        selected: {},
        variant: null,
        mainSwiper: null,
        thumbsSwiper: null,
        sourceFrame: null,
    };

    /** Swiper scoped — KHÔNG dùng window.Swiper của theme (có thể v5/v6 khác API). */
    var WG_SWIPER = null;

    var WG_QV_STYLE_ID = 'wg-qv-page-style';
    var WG_QV_OVERLAY_ID = 'wg-qv-page-overlay';

    function wgQvInjectStyle() {
        if (document.getElementById(WG_QV_STYLE_ID)) return;
        var s = document.createElement('style');
        s.id = WG_QV_STYLE_ID;
        s.textContent = [
            'button:focus,button:focus-visible{border:none;outline:none;}',
            '#wg-qv-page-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:2147483647;align-items:center;justify-content:center;padding:16px;font-family:var(--wg-font,system-ui,sans-serif);}',
            '#wg-qv-page-overlay.wg-open{display:flex;}',
            '.wg-pqv-modal{background:#fff;border-radius:16px;border:1px solid color-mix(in srgb,var(--wg-color,#1d9e75) 26%,#e5e5e5);width:100%;max-width:900px;max-height:90vh;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;position:relative;box-shadow:0 24px 60px rgba(0,0,0,.25);}',
            '@media(max-width:640px){.wg-pqv-modal{grid-template-columns:1fr;max-height:92vh;overflow-y:auto;}}',
            '.wg-pqv-close{position:absolute;top:10px;right:10px;width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,.92);cursor:pointer;z-index:5;font-size:22px;color:#333;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.12);line-height:1;}',
            '.wg-pqv-close:hover{background:#fff;}',
            '.wg-pqv-gallery{padding:20px;display:flex;flex-direction:column;min-height:320px;min-width:0;}',
            '.wg-pqv-main-swiper{width:100%;flex:1;min-height:320px;min-width:0;border-radius:8px;overflow:hidden;}',
            '.wg-pqv-main-swiper .swiper-slide{display:flex;align-items:center;justify-content:center;height:360px;}',
            '.wg-pqv-main-swiper img{width:100%;height:100%;object-fit:contain;}',
            '.wg-pqv-main-swiper .swiper-button-prev,.wg-pqv-main-swiper .swiper-button-next{display:none!important;}',
            '.wg-pqv-thumbs-wrap{position:relative;margin-top:5px;padding:0 36px;}',
            '.wg-pqv-thumbs-swiper{min-width:0;}',
            '.wg-pqv-thumbs-swiper .swiper-slide{width:64px!important;height:64px;border-radius:8px;overflow:hidden;cursor:pointer;border:1px solid transparent;box-sizing:border-box;opacity:.65;transition:opacity .15s,border-color .15s;}',
            '.wg-pqv-thumbs-swiper .swiper-slide:hover{opacity:1;}',
            '.wg-pqv-thumbs-swiper .swiper-slide-thumb-active{border-color:var(--wg-color,#1d9e75);opacity:1;}',
            '.wg-pqv-thumbs-swiper img{width:100%;height:100%;object-fit:cover;}',
            '.wg-pqv-thumbs-nav{position:absolute;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;border:none;background:#eee;color:#333;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2;transition:background .15s;}',
            '.wg-pqv-thumbs-nav:hover{background:#ddd;}',
            '.wg-pqv-thumbs-nav.swiper-button-disabled{opacity:.35;cursor:not-allowed;}',
            '.wg-pqv-thumbs-nav.wg-prev{left:0;}',
            '.wg-pqv-thumbs-nav.wg-next{right:0;}',
            '.wg-pqv-thumbs-nav svg{width:14px;height:14px;}',
            '.wg-pqv-info{padding:24px 22px;display:flex;flex-direction:column;gap:14px;overflow-y:auto;}@media(min-width:641px){.wg-pqv-modal>.wg-pqv-info{border-left:1px solid color-mix(in srgb,var(--wg-color,#1d9e75) 22%,#ececec);}}',
            '.wg-pqv-title{font-size:20px;font-weight:700;color:#1a1a1a;line-height:1.35;margin:0;padding-right:30px;}',
            '.wg-pqv-meta{display:flex;gap:8px;font-size:12px;color:#666;line-height:1.5;}',
            '.wg-pqv-meta .wg-pqv-meta-label{color:#999;font-weight:500;}',
            '.wg-pqv-meta .wg-pqv-meta-val{color:#333;font-weight:600;}',
            '.wg-pqv-meta .wg-pqv-stock-in{color:#1d9e75;}',
            '.wg-pqv-meta .wg-pqv-stock-out{color:var(--wg-color,#1d9e75);}',
            '.wg-pqv-price-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px;}',
            '.wg-pqv-sale{font-size:24px;font-weight:800;color:var(--wg-color,#1d9e75);}',
            '.wg-pqv-orig{font-size:14px;color:#bbb;text-decoration:line-through;}',
            '#wg-pqv-options{display:flex;flex-direction:column;gap:15px;}',
            '.wg-pqv-disc{font-size:11px;font-weight:700;color:#fff;background:var(--wg-color,#1d9e75);padding:3px 6px;border-radius:4px;}',
            '.wg-pqv-opt{display:flex;flex-direction:column;gap:6px;}',
            '.wg-pqv-opt-label{font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.3px;}',
            '.wg-pqv-opt-label .wg-pqv-opt-label-text{font-weight:700;color:var(--wg-color,#1d9e75);text-transform:none;letter-spacing:0;}',
            '.wg-pqv-opt-values{display:flex;flex-wrap:wrap;gap:8px;}',
            '.wg-pqv-swatch{min-width:45px;padding:7px 14px;border:1.5px solid color-mix(in srgb,var(--wg-color,#1d9e75) 24%,#ddd);border-radius:8px;background:#fff;font-size:13px;font-weight:500;cursor:pointer;transition:border-color .15s,background .15s,color .15s,opacity .15s;color:#333;font-family:inherit;}',
            '.wg-pqv-swatch:hover{border-color:var(--wg-color,#1d9e75);}',
            '.wg-pqv-swatch.wg-active{border-color:var(--wg-color,#1d9e75);background:color-mix(in srgb,var(--wg-color,#1d9e75) 12%,#fff);color:var(--wg-color,#1d9e75);font-weight:700;}',
            '.wg-pqv-swatch.wg-soldout{opacity:.35;cursor:not-allowed;text-decoration:line-through;}',
            '.wg-pqv-bottom{margin-top:6px;display:flex;flex-direction:column;gap:8px;}',
            '.wg-pqv-row{display:flex;gap:10px;align-items:stretch;}',
            '.wg-pqv-qty{display:flex;align-items:center;border:1.5px solid color-mix(in srgb,var(--wg-color,#1d9e75) 30%,#e0ddd8);border-radius:10px;overflow:hidden;flex-shrink:0;height:38px;}',
            '.wg-pqv-qty-btn{width:36px;height:38px;background:#fff;border:none;cursor:pointer;font-size:18px;color:#555;font-weight:600;}',
            '.wg-pqv-qty-btn:hover{background:#f5f3ef;}',
            '.wg-pqv-qty-num{width:38px;height:38px;line-height:38px;text-align:center;font-size:14px;font-weight:400;color:#222;border-left:1px solid color-mix(in srgb,var(--wg-color,#1d9e75) 28%,#e0ddd8);border-right:1px solid color-mix(in srgb,var(--wg-color,#1d9e75) 28%,#e0ddd8);}',
            '.wg-pqv-btn{flex:1;border:none;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;height:44px;transition:background .15s,opacity .15s;font-family:inherit;color:#fff;}',
            '.wg-pqv-add{background:var(--wg-color,#1d9e75);}',
            '.wg-pqv-add:hover{background:color-mix(in srgb,var(--wg-color,#1d9e75) 85%,black);}',
            '.wg-pqv-buy{border:1px solid var(--wg-color,#1d9e75);min-height:44px;background:transparent;color:var(--wg-color,#1d9e75);}',
            '.wg-pqv-buy:hover{background:var(--wg-color,#1d9e75);color:#fff;}',
            '.wg-pqv-btn:disabled{background:#aaa;cursor:not-allowed;}',
            '.wg-pqv-btn.wg-loading{background:#888;cursor:not-allowed;}',
            '.wg-pqv-btn.wg-success{background:#27ae60;}',
            '.wg-pqv-detail{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#888;text-decoration:none;margin-top:4px;}',
            '.wg-pqv-detail:hover{color:var(--wg-color,#1d9e75);}',
            '#wg-page-toast{position:fixed;top:10vh;right:24px;transform:translateX(20px);background:#1d9e75;color:#fff;padding:12px 18px;border-radius:10px;font-size:13px;font-weight:600;z-index:2147483647;opacity:0;transition:opacity .2s,transform .2s;pointer-events:none;max-width:min(360px,90vw);box-shadow:0 8px 24px rgba(0,0,0,.18);font-family:system-ui,sans-serif;line-height:1.4;}',
            '#wg-page-toast.wg-show{opacity:1;transform:translateX(0);}',
            '#wg-page-toast.wg-error{background:var(--wg-color,#1d9e75);}',
            '@media(max-width:640px){#wg-page-toast{right:12px;left:12px;max-width:none;top:8vh;}}',
        ].join('');
        document.head.appendChild(s);
    }

    function wgQvInjectHtml() {
        /** Rebuild DOM mỗi lần open — Swiper destroy+reinit cùng container hay đo width=0. */
        var existing = document.getElementById(WG_QV_OVERLAY_ID);
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
        var el = document.createElement('div');
        el.id = WG_QV_OVERLAY_ID;
        el.innerHTML = [
            '<div class="wg-pqv-modal">',
            '<button class="wg-pqv-close" id="wg-pqv-close" aria-label="Đóng">&times;</button>',
            '<div class="wg-pqv-gallery">',
            '<div class="swiper wg-pqv-main-swiper" id="wg-pqv-main">',
            '<div class="swiper-wrapper" id="wg-pqv-main-wrap"></div>',
            '<div class="swiper-button-prev"></div>',
            '<div class="swiper-button-next"></div>',
            '</div>',
            '<div class="wg-pqv-thumbs-wrap">',
            '<button class="wg-pqv-thumbs-nav wg-prev" id="wg-pqv-thumb-prev" aria-label="Trước">',
            '<svg viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
            '</button>',
            '<div class="swiper wg-pqv-thumbs-swiper" id="wg-pqv-thumbs">',
            '<div class="swiper-wrapper" id="wg-pqv-thumbs-wrap"></div>',
            '</div>',
            '<button class="wg-pqv-thumbs-nav wg-next" id="wg-pqv-thumb-next" aria-label="Sau">',
            '<svg viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
            '</button>',
            '</div>',
            '</div>',
            '<div class="wg-pqv-info">',
            '<h2 class="wg-pqv-title" id="wg-pqv-title"></h2>',
            '<div class="wg-pqv-meta" id="wg-pqv-meta">',
            '<div><span class="wg-pqv-meta-label">SKU: </span><span class="wg-pqv-meta-val" id="wg-pqv-sku">—</span></div>',
            '<div><span class="wg-pqv-meta-label">Tình trạng: </span><span class="wg-pqv-meta-val" id="wg-pqv-stock">—</span></div>',
            '</div>',
            '<div class="wg-pqv-price-row">',
            '<span class="wg-pqv-sale" id="wg-pqv-sale"></span>',
            '<span class="wg-pqv-orig" id="wg-pqv-orig"></span>',
            '<span class="wg-pqv-disc" id="wg-pqv-disc" style="display:none"></span>',
            '</div>',
            '<div id="wg-pqv-options"></div>',
            '<div class="wg-pqv-bottom">',
            '<div class="wg-pqv-row" id="wg-pqv-purchase-row">',
            '<div class="wg-pqv-qty">',
            '<button class="wg-pqv-qty-btn" id="wg-pqv-minus">−</button>',
            '<div class="wg-pqv-qty-num" id="wg-pqv-qty">1</div>',
            '<button class="wg-pqv-qty-btn" id="wg-pqv-plus">+</button>',
            '</div>',
            '<button class="wg-pqv-btn wg-pqv-add" id="wg-pqv-add">',
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">',
            '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>',
            '<path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
            '</svg>',
            '<span id="wg-pqv-add-label">Thêm vào giỏ</span>',
            '</button>',
            '</div>',
            '<a class="wg-pqv-btn wg-pqv-add" id="wg-pqv-contact" href="#" style="display:none;text-decoration:none;"></a>',
            '<button class="wg-pqv-btn wg-pqv-buy" id="wg-pqv-buy">',
            '<span id="wg-pqv-buy-label">Mua ngay</span>',
            '</button>',
            '</div>',
            '<a class="wg-pqv-detail" id="wg-pqv-detail" href="#">Xem chi tiết sản phẩm →</a>',
            '</div>',
            '</div>',
        ].join('');
        document.body.appendChild(el);

        document.getElementById('wg-pqv-close').onclick = wgCloseQuickviewInPage;
        el.addEventListener('click', function(ev) { if (ev.target === el) wgCloseQuickviewInPage(); });
        document.getElementById('wg-pqv-minus').onclick = function() {
            var n = parseInt(document.getElementById('wg-pqv-qty').textContent, 10) || 1;
            document.getElementById('wg-pqv-qty').textContent = String(Math.max(1, n - 1));
        };
        document.getElementById('wg-pqv-plus').onclick = function() {
            var n = parseInt(document.getElementById('wg-pqv-qty').textContent, 10) || 1;
            document.getElementById('wg-pqv-qty').textContent = String(n + 1);
        };
        document.getElementById('wg-pqv-add').onclick = function() {
            var btn = this;
            if (btn.disabled || btn.classList.contains('wg-loading')) return;
            var v = WG_QV.variant;
            if (!v || !v.id) { wgPageToast('Vui lòng chọn phân loại', true); return; }
            var qty = parseInt(document.getElementById('wg-pqv-qty').textContent, 10) || 1;
            var title = WG_QV.state ? WG_QV.state.title : '';
            wgQvAddToCart(String(v.id), qty, title, btn, /* redirect */ false);
        };
        document.getElementById('wg-pqv-buy').onclick = function() {
            var btn = this;
            if (btn.disabled || btn.classList.contains('wg-loading')) return;
            var v = WG_QV.variant;
            if (!v || !v.id) { wgPageToast('Vui lòng chọn phân loại', true); return; }
            var qty = parseInt(document.getElementById('wg-pqv-qty').textContent, 10) || 1;
            var title = WG_QV.state ? WG_QV.state.title : '';
            wgQvAddToCart(String(v.id), qty, title, btn, /* redirect */ true);
        };
        /** Nav prev/next: Swiper config `navigation` đã bind sẵn (xem wgQvInitSwipers). */
        document.addEventListener('keydown', function(ev) {
            if (ev.key === 'Escape' && document.getElementById(WG_QV_OVERLAY_ID).classList.contains('wg-open')) {
                wgCloseQuickviewInPage();
            }
        });
    }

    var wgPageToastTimer = null;

    function wgEnsureToastEl() {
        var el = document.getElementById('wg-page-toast');
        if (el && el.parentNode === document.body) return el;
        if (el && el.parentNode) el.parentNode.removeChild(el);
        wgQvInjectStyle();
        el = document.createElement('div');
        el.id = 'wg-page-toast';
        document.body.appendChild(el);
        return el;
    }

    function wgPageToast(msg, isError) {
        var el = wgEnsureToastEl();
        el.textContent = msg;
        el.classList.toggle('wg-error', !!isError);
        el.classList.add('wg-show');
        if (wgPageToastTimer) clearTimeout(wgPageToastTimer);
        wgPageToastTimer = setTimeout(function() { el.classList.remove('wg-show'); }, 3200);
    }

    function wgFmtMoney(n) {
        n = Number(n);
        if (!isFinite(n)) return '';
        return n.toLocaleString('vi-VN') + ' ₫';
    }

    function wgQvFindVariant() {
        var p = WG_QV.state;
        if (!p || !p.variants) return null;
        var sel = WG_QV.selected;
        for (var i = 0; i < p.variants.length; i++) {
            var v = p.variants[i];
            var ok = true;
            (p.options || []).forEach(function(opt, idx) {
                var name = opt.name || opt;
                var picked = sel[name];
                if (picked && [v.option1, v.option2, v.option3][idx] !== picked) ok = false;
            });
            if (ok) return v;
        }
        return p.variants[0] || null;
    }

    function wgQvUpdatePrice() {
        var v = WG_QV.variant;
        var saleEl = document.getElementById('wg-pqv-sale');
        var origEl = document.getElementById('wg-pqv-orig');
        var discEl = document.getElementById('wg-pqv-disc');
        var addBtn = document.getElementById('wg-pqv-add');
        var addLbl = document.getElementById('wg-pqv-add-label');
        var buyBtn = document.getElementById('wg-pqv-buy');
        var buyLbl = document.getElementById('wg-pqv-buy-label');
        var skuEl = document.getElementById('wg-pqv-sku');
        var stockEl = document.getElementById('wg-pqv-stock');
        if (!saleEl) return;
        var price = v ? v.price : 0;
        var compare = v ? v.compare_at_price : 0;
        saleEl.textContent = wgFmtMoney(price);
        if (origEl) {
            origEl.textContent = (compare && compare > price) ? wgFmtMoney(compare) : '';
            origEl.style.display = (compare && compare > price) ? '' : 'none';
        }
        if (discEl) {
            if (compare && compare > price) {
                discEl.textContent = '-' + Math.round(((compare - price) / compare) * 100) + '%';
                discEl.style.display = '';
            } else {
                discEl.style.display = 'none';
            }
        }
        var soldout = v && v.available === false;
        /** SKU lấy theo variant trước, fallback product.sku. */
        if (skuEl) {
            var sku = (v && v.sku) || (WG_QV.state && WG_QV.state.sku) || '';
            skuEl.textContent = sku || '—';
        }
        if (stockEl) {
            stockEl.textContent = soldout ? 'Hết hàng' : 'Còn hàng';
            stockEl.classList.toggle('wg-pqv-stock-in', !soldout);
            stockEl.classList.toggle('wg-pqv-stock-out', !!soldout);
        }
        if (addBtn && addLbl) {
            addBtn.disabled = soldout;
            addLbl.textContent = soldout ? 'Hết hàng' : 'Thêm vào giỏ';
            addBtn.dataset.variantId = v && v.id != null ? String(v.id) : '';
        }
        if (buyBtn && buyLbl) {
            buyBtn.disabled = soldout;
            buyLbl.textContent = soldout ? 'Hết hàng' : 'Mua ngay';
            buyBtn.dataset.variantId = v && v.id != null ? String(v.id) : '';
        }
    }

    function wgQvRenderOptions() {
        var box = document.getElementById('wg-pqv-options');
        if (!box) return;
        box.innerHTML = '';
        var p = WG_QV.state;
        if (!p || !p.options || !p.options.length) return;
        if (p.options.length === 1) {
            var n = p.options[0].name || p.options[0];
            if (n && n.toLowerCase() === 'title') return;
        }
        p.options.forEach(function(opt, idx) {
            var name = opt.name || opt;
            var values = opt.values || [];
            if (!values.length) {
                var seen = {};
                (p.variants || []).forEach(function(v) {
                    var val = [v.option1, v.option2, v.option3][idx];
                    if (val != null && !seen[val]) {
                        seen[val] = true;
                        values.push(val);
                    }
                });
            }
            var row = document.createElement('div');
            row.className = 'wg-pqv-opt';
            var lbl = document.createElement('div');
            lbl.className = 'wg-pqv-opt-label';
            lbl.appendChild(document.createTextNode(name + ': '));
            var lblVal = document.createElement('span');
            lblVal.className = 'wg-pqv-opt-label-text';
            lblVal.textContent = WG_QV.selected[name] || '';
            lbl.appendChild(lblVal);
            row.appendChild(lbl);
            var vals = document.createElement('div');
            vals.className = 'wg-pqv-opt-values';
            values.forEach(function(val) {
                var temp = Object.assign({}, WG_QV.selected);
                temp[name] = val;
                var matched = (p.variants || []).find(function(v) {
                    return (p.options || []).every(function(o, i) {
                        var n2 = o.name || o;
                        return !temp[n2] || [v.option1, v.option2, v.option3][i] === temp[n2];
                    });
                });
                var soldout = !matched || matched.available === false;
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'wg-pqv-swatch' +
                    (WG_QV.selected[name] === val ? ' wg-active' : '') +
                    (soldout ? ' wg-soldout' : '');
                btn.disabled = soldout;
                btn.textContent = val;
                btn.dataset.optName = name;
                btn.dataset.optVal = val;
                vals.appendChild(btn);
            });
            row.appendChild(vals);
            box.appendChild(row);
        });
    }

    function wgQvSlideToVariant() {
        var v = WG_QV.variant;
        if (!v || !WG_QV.mainSwiper) return;
        var imgUrl = v.featured_image && (v.featured_image.src || v.featured_image);
        if (!imgUrl) return;
        var images = (WG_QV.state && WG_QV.state.images) || [];

        function strip(s) { return String(s || '').replace(/^https?:/, '').replace(/^\/\//, '').split('?')[0]; }
        var target = strip(imgUrl);
        for (var i = 0; i < images.length; i++) {
            if (strip(images[i].src || images[i]) === target) {
                try { WG_QV.mainSwiper.slideTo(i, 200); } catch (e) {}
                return;
            }
        }
    }

    function wgQvInitSwipers(retryCount) {
        retryCount = retryCount || 0;
        if (WG_QV.thumbsSwiper) { try { WG_QV.thumbsSwiper.destroy(true, true); } catch (e) {} }
        if (WG_QV.mainSwiper) { try { WG_QV.mainSwiper.destroy(true, true); } catch (e) {} }
        WG_QV.mainSwiper = null;
        WG_QV.thumbsSwiper = null;
        var Swiper = WG_SWIPER || window.Swiper;
        if (!Swiper) { try { console.warn('[wg-qv] no Swiper available'); } catch (e) {} return; }
        var thumbEl = document.getElementById('wg-pqv-thumbs');
        var mainEl = document.getElementById('wg-pqv-main');
        if (!thumbEl || !mainEl) return;

        /** Container width=0 (modal đang transition / theme đè display:none) → defer + retry. */
        var w = mainEl.getBoundingClientRect().width;
        if (w < 10 && retryCount < 8) {
            setTimeout(function() { wgQvInitSwipers(retryCount + 1); }, 60);
            return;
        }
        if (w < 10) { try { console.warn('[wg-qv] width still 0 after retries — abort Swiper init'); } catch (e) {} return; }

        try {
            WG_QV.thumbsSwiper = new Swiper(thumbEl, {
                slidesPerView: 'auto',
                spaceBetween: 8,
                watchSlidesProgress: true,
                freeMode: true,
            });
            WG_QV.mainSwiper = new Swiper(mainEl, {
                slidesPerView: 1,
                spaceBetween: 0,
                observer: true,
                observeParents: true,
                /** Bind nav vào nút thumb-prev/next để Swiper auto thêm class `swiper-button-disabled`. */
                navigation: {
                    nextEl: '#wg-pqv-thumb-next',
                    prevEl: '#wg-pqv-thumb-prev',
                },
                thumbs: { swiper: WG_QV.thumbsSwiper },
            });
            try {
                WG_QV.mainSwiper.update();
                WG_QV.thumbsSwiper.update();
            } catch (e) {}
        } catch (e) {
            try { console.warn('[wg-qv] Swiper init failed', e); } catch (er) {}
        }
    }

    /**
     * Load Swiper@11 vào scope WG_SWIPER. Rule:
     *   1. Nếu site đã có `window.Swiper` (theme dùng) → tái sử dụng, KHÔNG load thêm để tránh
     *      double-version. Chấp nhận rủi ro API khác (v5/v6) — đa số rule cơ bản (slidesPerView,
     *      thumbs, navigation) vẫn tương thích từ v5+.
     *   2. Nếu chưa có → load v11 từ CDN, capture vào `WG_SWIPER`, restore `window.Swiper` cũ.
     */
    function wgLoadSwiperThenInit(cb) {
        if (WG_SWIPER) { setTimeout(cb, 0); return; }
        if (window.Swiper) {
            WG_SWIPER = window.Swiper;
            try { console.warn('[wg-qv] reuse existing window.Swiper'); } catch (e) {}
            setTimeout(cb, 0);
            return;
        }
        if (!document.getElementById('wg-pqv-swiper-css')) {
            var css = document.createElement('link');
            css.id = 'wg-pqv-swiper-css';
            css.rel = 'stylesheet';
            css.href = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css';
            document.head.appendChild(css);
        }

        function onReady() {
            WG_SWIPER = window.Swiper || WG_SWIPER;
            setTimeout(cb, 0);
        }
        var existing = document.getElementById('wg-pqv-swiper-js');
        if (existing) {
            if (window.Swiper) { onReady(); return; }
            existing.addEventListener('load', onReady, { once: true });
            return;
        }
        var prevSwiper = window.Swiper;
        var js = document.createElement('script');
        js.id = 'wg-pqv-swiper-js';
        js.src = 'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js';
        js.onload = function() {
            WG_SWIPER = window.Swiper;
            /** Khôi phục Swiper của theme (nếu có) để không phá script khác. */
            if (prevSwiper) {
                try { window.Swiper = prevSwiper; } catch (e) {}
            }
            setTimeout(cb, 0);
        };
        document.head.appendChild(js);
    }

    function wgOpenQuickviewInPage(product, sourceFrame, ui) {
        if (!product) return;
        ui = ui || {};
        wgQvInjectStyle();
        wgQvInjectHtml();

        WG_QV.state = product;
        WG_QV.sourceFrame = sourceFrame || null;
        WG_QV.selected = {};

        var firstAvail = (product.variants || []).find(function(v) { return v.available !== false; });
        var def = firstAvail || (product.variants || [])[0];
        if (def) {
            (product.options || []).forEach(function(opt, idx) {
                var name = opt.name || opt;
                WG_QV.selected[name] = [def.option1, def.option2, def.option3][idx];
            });
        }
        WG_QV.variant = def || null;

        var titleEl = document.getElementById('wg-pqv-title');
        if (titleEl) titleEl.textContent = product.title || '';
        var detailEl = document.getElementById('wg-pqv-detail');
        if (detailEl) detailEl.href = '/products/' + (product.handle || '');
        var qtyEl = document.getElementById('wg-pqv-qty');
        if (qtyEl) qtyEl.textContent = '1';

        wgQvRenderOptions();
        wgQvUpdatePrice();

        var showPrice = ui.showPrice !== false;
        var enableCart = ui.enableAddToCart !== false;
        var enableContact = !!ui.enableContact;
        var contactUrl = String(ui.contactUrl || '').trim();
        var contactLabel = String(ui.contactLabel || 'Liên hệ').trim() || 'Liên hệ';
        var priceRow = document.querySelector('.wg-pqv-price-row');
        if (priceRow) priceRow.style.display = showPrice ? '' : 'none';
        var purchaseRow = document.getElementById('wg-pqv-purchase-row');
        var buyBtn = document.getElementById('wg-pqv-buy');
        var contactEl = document.getElementById('wg-pqv-contact');
        if (!enableCart && enableContact && contactUrl) {
            if (purchaseRow) purchaseRow.style.display = 'none';
            if (buyBtn) buyBtn.style.display = 'none';
            if (contactEl) {
                contactEl.style.display = 'flex';
                contactEl.setAttribute('href', contactUrl);
                contactEl.textContent = contactLabel;
                if (/^https?:\/\//i.test(contactUrl)) {
                    contactEl.setAttribute('target', '_blank');
                    contactEl.setAttribute('rel', 'noopener noreferrer');
                } else {
                    contactEl.removeAttribute('target');
                    contactEl.removeAttribute('rel');
                }
            }
        } else if (!enableCart) {
            if (purchaseRow) purchaseRow.style.display = 'none';
            if (buyBtn) buyBtn.style.display = 'none';
            if (contactEl) contactEl.style.display = 'none';
        } else {
            if (purchaseRow) purchaseRow.style.display = '';
            if (buyBtn) buyBtn.style.display = '';
            if (contactEl) contactEl.style.display = 'none';
        }

        var mainWrap = document.getElementById('wg-pqv-main-wrap');
        var thumbWrap = document.getElementById('wg-pqv-thumbs-wrap');
        if (mainWrap) mainWrap.innerHTML = '';
        if (thumbWrap) thumbWrap.innerHTML = '';
        var imgs = product.images && product.images.length ? product.images :
            (product.featured_image ? [{ src: product.featured_image }] : []);
        imgs.forEach(function(img) {
            var src = img.src || img;
            if (mainWrap) {
                var ms = document.createElement('div');
                ms.className = 'swiper-slide';
                ms.innerHTML = '<img src="' + src + '" alt="" loading="lazy" />';
                mainWrap.appendChild(ms);
            }
            if (thumbWrap) {
                var ts = document.createElement('div');
                ts.className = 'swiper-slide';
                ts.innerHTML = '<img src="' + src + '" alt="" loading="lazy" />';
                thumbWrap.appendChild(ts);
            }
        });

        var overlay = document.getElementById(WG_QV_OVERLAY_ID);
        if (overlay) overlay.classList.add('wg-open');
        document.body.style.overflow = 'hidden';

        wgLoadSwiperThenInit(function() {
            requestAnimationFrame(function() {
                requestAnimationFrame(function() {
                    wgQvInitSwipers();
                    wgQvSlideToVariant();
                });
            });
        });
    }

    function wgCloseQuickviewInPage() {
        if (WG_QV.thumbsSwiper) { try { WG_QV.thumbsSwiper.destroy(true, true); } catch (e) {} }
        if (WG_QV.mainSwiper) { try { WG_QV.mainSwiper.destroy(true, true); } catch (e) {} }
        WG_QV.mainSwiper = null;
        WG_QV.thumbsSwiper = null;
        WG_QV.state = null;
        WG_QV.variant = null;
        WG_QV.sourceFrame = null;
        document.body.style.overflow = '';
        /** Remove DOM thay vì hide — open lần sau rebuild lại Swiper trên container mới. */
        var overlay = document.getElementById(WG_QV_OVERLAY_ID);
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }

    /**
     * Add-to-cart trong QV. `redirect=true` → success thì chuyển `/checkout` (nút Mua ngay).
     */
    function wgQvAddToCart(variantId, qty, title, btn, redirect) {
        if (!variantId) { wgPageToast('Vui lòng chọn phân loại', true); return; }
        if (btn) {
            btn.classList.add('wg-loading');
            btn.disabled = true;
        }
        wgPageToast(redirect ? 'Đang chuyển sang thanh toán…' : 'Đang thêm vào giỏ…');
        var body = 'id=' + encodeURIComponent(variantId) + '&quantity=' + encodeURIComponent(qty);
        fetch('/cart/add.js', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    Accept: 'application/json, text/javascript, */*; q=0.01',
                },
                body: body,
                credentials: 'same-origin',
            })
            .then(function(r) {
                return r.text().then(function(txt) {
                    var j = null;
                    try { j = JSON.parse(txt); } catch (x) {}
                    return { ok: r.ok, j: j, status: r.status };
                });
            })
            .then(function(out) {
                if (btn) {
                    btn.classList.remove('wg-loading');
                    btn.disabled = false;
                }
                if (!out.ok) {
                    var msg = (out.j && (out.j.description || out.j.message)) || ('Lỗi ' + out.status);
                    wgPageToast(msg, true);
                    return;
                }
                var item = out.j || {};
                if (redirect) {
                    /** Mua ngay: thêm xong → chuyển trực tiếp /checkout, không cần toast/animate. */
                    window.location.href = '/checkout';
                    return;
                }
                wgPageToast('Đã thêm ' + qty + ' × ' + (item.title || title) + ' vào giỏ');
                if (btn) {
                    btn.classList.add('wg-success');
                    var lbl = btn.querySelector('span');
                    var origLbl = lbl ? lbl.textContent : '';
                    if (lbl) lbl.textContent = 'Đã thêm!';
                    setTimeout(function() {
                        btn.classList.remove('wg-success');
                        if (lbl) lbl.textContent = origLbl;
                    }, 2200);
                }
                updateCartCount();
            })
            .catch(function(err) {
                if (btn) {
                    btn.classList.remove('wg-loading');
                    btn.disabled = false;
                }
                wgPageToast((err && err.message) || 'Lỗi mạng', true);
            });
    }

    if (!wgListenersBound) {
        window.__wgSnippetListenersBound = true;

        /** Swatch click trong modal — bind 1 lần. */
        document.addEventListener('click', function(e) {
            var sw = e.target.closest && e.target.closest('.wg-pqv-swatch');
            if (!sw || sw.disabled) return;
            if (!WG_QV.state) return;
            var name = sw.dataset.optName;
            var val = sw.dataset.optVal;
            if (!name) return;
            WG_QV.selected[name] = val;
            WG_QV.variant = wgQvFindVariant();
            wgQvRenderOptions();
            wgQvUpdatePrice();
            wgQvSlideToVariant();
            if (WG_QV.mainSwiper) { try { WG_QV.mainSwiper.update(); } catch (er) {} }
            if (WG_QV.thumbsSwiper) { try { WG_QV.thumbsSwiper.update(); } catch (er) {} }
        });
    }

    // ============================================================
    // MESSAGE LISTENER
    // ============================================================
    if (!wgListenersBound) window.addEventListener('message', function(e) {
        var d = e.data;
        if (!d || typeof d !== 'object') return;

        if (d.type === 'wg-config') {
            wgApplyPublicTheme(d);
            return;
        }

        /* ---------- Cart-add: fetch /cart/add.js với cookie shopper ---------- */
        if (d.type === 'wg-add-to-cart') {
            handleCartAdd(e);
            return;
        }

        /* ---------- Product link: điều hướng trang shop (không trong iframe) ---------- */
        if (d.type === 'wg-navigate') {
            var navUrl = d.url;
            if (navUrl && typeof navUrl === 'string') {
                window.location.href = navUrl;
            }
            return;
        }

        /* ---------- Quickview: render modal trong storefront page ---------- */
        if (d.type === 'wg-open-quickview') {
            wgApplyPublicTheme(d);
            wgOpenQuickviewInPage(d.product, e.source, {
                showPrice: d.showPrice !== false,
                enableAddToCart: d.enableAddToCart !== false,
                enableContact: !!d.enableContact,
                contactLabel: d.contactLabel || 'Liên hệ',
                contactUrl: d.contactUrl || '',
            });
            return;
        }
        if (d.type === 'wg-close-quickview') {
            wgCloseQuickviewInPage();
            return;
        }

        /* ---------- Cart updated: refresh count ---------- */
        if (d.type === 'wg-cart-updated') {
            updateCartCount();
            return;
        }

        /* ---------- Resize iframe height ---------- */
        if (d.type !== 'wg-widget-frame-resize' && d.type !== 'wg-resize') return;
        var rawH = d.height;
        if (typeof rawH !== 'number' && typeof rawH !== 'string') return;
        var h = Math.max(0, Number(rawH) | 0);
        if (!isFinite(h) || h <= 0) return;
        var fr3 = findSourceIframe(e.source);
        if (!fr3) return;
        var origin = originFromIframe(fr3);
        if (origin && e.origin !== origin) return;
        if (fr3.dataset.wgPreload === '1') {
            var preloadEntry = wgFindPreloadEntryByIframe(fr3);
            if (preloadEntry) {
                wgRevealPreloadedIframe(preloadEntry, h);
                delete wgPendingPreloads[fr3.dataset.wgPhKey];
                fr3 = findSourceIframe(e.source) || fr3;
            } else if (fr3.dataset.wgPreload === '1') {
                return;
            }
        }
        wgBindIframeSeemoreObserver(fr3);
        wgOnIframeHeightApplied(fr3, h);
    });

    /* ---------- Re-trigger height đo lại khi viewport theme đổi ---------- */
    var reflowDebounce = null;

    if (!wgListenersBound) {
        function pingAllFrames() {
            if (reflowDebounce) clearTimeout(reflowDebounce);
            reflowDebounce = setTimeout(function() {
                reflowDebounce = null;
                var ifs = document.getElementsByTagName('iframe');
                for (var i = 0; i < ifs.length; i++) {
                    try {
                        var fr = ifs[i];
                        var src = fr.getAttribute('src') || '';
                        if (src.indexOf('widget-frame.html') === -1) continue;
                        if (fr.contentWindow) fr.contentWindow.postMessage({ type: 'wg-request-height' }, '*');
                    } catch (e) {}
                }
            }, 120);
        }
        window.addEventListener('resize', function() {
            pingAllFrames();
            setTimeout(wgScheduleSeemoreSyncAll, 150);
        }, { passive: true });
        window.addEventListener('orientationchange', function() {
            setTimeout(pingAllFrames, 100);
            setTimeout(pingAllFrames, 400);
            setTimeout(wgScheduleSeemoreSyncAll, 500);
        }, { passive: true });
        window.addEventListener('load', function() {
            setTimeout(wgScheduleSeemoreSyncAll, 100);
            setTimeout(wgScheduleSeemoreSyncAll, 800);
        }, { passive: true });
    }

    function wgBootInject() {
        if (WG_SKIP_STOREFRONT_INJECT) return;
        wgFinalizeStorefrontWidgetDom();
        wgInjectIframesFromPlaceholders();
        wgStartPlaceholderObserver();
    }

    wgBootInject();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wgInjectIframesFromPlaceholders);
    }
    if (!window.__wgSnippetBootHooks) {
        window.__wgSnippetBootHooks = true;
        window.addEventListener('load', wgInjectIframesFromPlaceholders);
        window.addEventListener('pageshow', function(e) {
            if (e.persisted) wgInjectIframesFromPlaceholders();
        });
        ['turbolinks:load', 'pjax:end', 'page:loaded', 'theme:loaded'].forEach(function(ev) {
            document.addEventListener(ev, wgInjectIframesFromPlaceholders);
        });
        [100, 200, 600, 1200, 2500, 5000, 8000, 12000, 20000].forEach(function(ms) {
            setTimeout(wgInjectIframesFromPlaceholders, ms);
        });
        var wgInjectTick = 0;
        var wgInjectInterval = setInterval(function() {
            wgInjectIframesFromPlaceholders();
            wgInjectTick++;
            if (wgInjectTick >= 30) clearInterval(wgInjectInterval);
        }, 3000);
    }
    try {
        window.wgForceInject = function() {
            if (wgIsHaravanAdminContext()) return;
            wgInjectIframesFromPlaceholders();
        };
        window.wgOnIframeHeightApplied = wgOnIframeHeightApplied;
        window.wgAutoFixAncestorMaxHeight = wgAutoFixAncestorMaxHeight;
        window.wgSyncSeemoreFromIframe = wgSyncSeemoreFromIframe;
        window.wgScheduleSeemoreSyncAll = wgScheduleSeemoreSyncAll;
    } catch (eWg) {}
})();