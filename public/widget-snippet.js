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

    var WG_VERSION = 'v44-expand-content';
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

    function wgIsPlaceholderSkinSrc(src) {
        var value = String(src || '');
        return value.indexOf(WG_SKIN_SRC_PREFIX) === 0 && value.indexOf(WG_SKIN_SRC_FINGERPRINT) !== -1;
    }

    /* Trình soạn thảo / theme có thể bỏ class của ảnh giữ chỗ: nhận lại ảnh ngay sau comment cấu hình. */
    var WG_ADOPT_SKIN_MAX_STEPS = 12;

    function wgAdoptClasslessSkin(node, steps) {
        if (steps > WG_ADOPT_SKIN_MAX_STEPS || node.nodeType !== 1 || node.tagName !== 'IMG') return false;
        if (!wgIsPlaceholderSkinSrc(node.getAttribute('src')) && !wgIsPlaceholderSkinSrc(node.getAttribute('data-src'))) return false;
        node.classList.add('wg-block-placeholder');
        return true;
    }

    function wgFindPlaceholderAfterComment(commentNode) {
        var node = commentNode;
        var steps = 0;
        while (node && steps < 96) {
            if (node.nodeType === 1 && node.classList && node.classList.contains('wg-block-placeholder')) {
                return node;
            }
            if (wgAdoptClasslessSkin(node, steps)) return node;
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

    /* Hết lượt quét mà vẫn không đọc được cấu hình (mất cả data-wg-* lẫn comment) → ẩn, không để khách thấy khung "Hiển thị sản phẩm…". */
    function wgHideUnresolvablePlaceholders() {
        if (document.readyState !== 'complete') return;
        var all = document.querySelectorAll('.wg-block-placeholder:not([data-wg-injected="1"])');
        for (var i = 0; i < all.length; i++) {
            var ph = all[i];
            if (ph.getAttribute('data-wg-theme-pending') === '1') continue;
            if (wgReadPlaceholderConfig(ph).ok) continue;
            wgHideSlotPlaceholder(ph);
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

    /** HTML tĩnh `.wg-block` trong body + iframe → dup; gỡ tĩnh khi đang dùng iframe. */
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

    /**
     * Kiểm tra xem iframe có bị clip bởi ancestor không.
     * Nếu có: log warning để merchant biết cần fix CSS theme.
     * KHÔNG tự động sửa DOM theme.
     */
    function wgWarnIfIframeClipped(iframe, reportedHeight) {
        if (!iframe || !reportedHeight || reportedHeight <= 0) return;
        try {
            var el = iframe.parentElement;
            var depth = 0;
            while (el && el !== document.body && depth < 8) {
                depth++;
                var tag = (el.tagName || '').toLowerCase();
                if (tag === 'html' || tag === 'body') break;
                var computed = window.getComputedStyle(el);
                var maxH = parseFloat(computed.maxHeight);
                var overflow = (computed.overflow || '') + ' ' + (computed.overflowY || '');
                if (
                    overflow.indexOf('hidden') !== -1 &&
                    el.scrollHeight < reportedHeight - 20
                ) {
                    try {
                        console.warn(
                            '[wg] iframe bị clip bởi ancestor overflow:hidden.',
                            'Thêm CSS: "' + (el.className || el.tagName) + ' { overflow: visible; }"',
                            'height cần:', reportedHeight + 'px',
                            el
                        );
                    } catch (e) {}
                    break;
                }
                if (isFinite(maxH) && maxH > 0 && maxH < reportedHeight - 20) {
                    try {
                        console.warn(
                            '[wg] iframe bị giới hạn bởi max-height trên ancestor.',
                            'Thêm CSS: "' + (el.className || el.tagName) + ' { max-height: none; }"',
                            'max-height:', maxH + 'px', 'cần:', reportedHeight + 'px',
                            el
                        );
                    } catch (e) {}
                    break;
                }
                el = el.parentElement;
            }
        } catch (eWarn) {}
    }

    /** Haravan storefront — khi `data-wg-bid` / comment embed bị strip trên article. */
    function wgTryResolveBlogIdFromStorefront() {
        try {
            var H = window.Haravan;
            if (H && H.meta) {
                if (H.meta.blog && H.meta.blog.id != null) return String(H.meta.blog.id);
                if (H.meta.page && H.meta.page.blog_id != null) return String(H.meta.page.blog_id);
            }
        } catch (eH) {}
        try {
            var meta = window.meta;
            if (meta && meta.blog && meta.blog.id != null) return String(meta.blog.id);
        } catch (eM) {}
        try {
            var el = document.querySelector('[data-blog-id]');
            if (el) {
                var bid = String(el.getAttribute('data-blog-id') || '').trim();
                if (bid) return bid;
            }
        } catch (eD) {}
        return '';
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

    var WG_EXACT_FIT_ANCESTOR_DEPTH = 10;
    var WG_EXACT_FIT_TOLERANCE_PX = 2;
    var WG_LAYOUT_NOTIFY_DELAY_MS = 150;
    var wgLayoutNotifyTimer = null;

    /* Theme "Xem thêm" thường đặt max-height/height inline = scrollHeight lúc mở rộng; block cao lên sau đó sẽ bị cắt.
       Chỉ chỉnh khung đang vừa khít nội dung — khung đang thu gọn (max-height nhỏ hơn nội dung) giữ nguyên. */
    function wgExactFitAncestors(fr) {
        var out = [];
        var el = fr.parentElement;
        var depth = 0;
        while (el && el !== document.body && depth < WG_EXACT_FIT_ANCESTOR_DEPTH) {
            depth++;
            var props = ['maxHeight', 'height'];
            for (var i = 0; i < props.length; i++) {
                var v = el.style[props[i]];
                if (!v || v.slice(-2) !== 'px') continue;
                var px = parseFloat(v);
                if (isFinite(px) && Math.abs(px - el.scrollHeight) <= WG_EXACT_FIT_TOLERANCE_PX) {
                    out.push({ el: el, prop: props[i], px: px });
                }
            }
            el = el.parentElement;
        }
        return out;
    }

    function wgIframeLayoutHeight(fr) {
        var st = fr.style;
        return (parseFloat(st.height) || 0) + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
    }

    /* Theme tính nút "Xem thêm" theo chiều cao nội dung lúc tải trang (khi block chưa có chiều cao thật) → báo để theme đo lại. */
    function wgNotifyThemeLayoutChanged() {
        if (wgLayoutNotifyTimer) clearTimeout(wgLayoutNotifyTimer);
        wgLayoutNotifyTimer = setTimeout(function() {
            wgLayoutNotifyTimer = null;
            try { document.dispatchEvent(new CustomEvent('wg:block-resize', { bubbles: true })); } catch (eCe) {}
            try { window.dispatchEvent(new Event('resize')); } catch (eRs) {}
        }, WG_LAYOUT_NOTIFY_DELAY_MS);
    }

    function wgChangeIframeLayout(fr, change) {
        var exactFit = wgExactFitAncestors(fr);
        var before = wgIframeLayoutHeight(fr);
        change();
        var delta = wgIframeLayoutHeight(fr) - before;
        if (!delta) return;
        for (var i = 0; i < exactFit.length; i++) {
            var fit = exactFit[i];
            fit.el.style[fit.prop] = Math.max(0, fit.px + delta) + 'px';
        }
        wgNotifyThemeLayoutChanged();
    }

    function wgOnIframeHeightApplied(fr, h) {
        if (!fr || !h) return;
        wgChangeIframeLayout(fr, function() {
            fr.style.height = h + 'px';
        });
        if (!fr.style.transition) fr.style.transition = 'height 0.18s ease, opacity 0.12s ease';
        if (fr.dataset.wgPending === '1') {
            fr.dataset.wgPending = '0';
            fr.style.opacity = '1';
        }
        if (fr.dataset.wgPreload === '1') {
            fr.dataset.wgPreload = '0';
            fr.style.opacity = '1';
            fr.style.visibility = 'visible';
            fr.style.pointerEvents = '';
        }
        fr.dataset.wgLastH = String(h);
        wgWarnIfIframeClipped(fr, h);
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
        if (ct === 'article' && !bid) bid = wgTryResolveBlogIdFromStorefront();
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
            'width:100%;max-width:100%;border:0;display:block;overflow:hidden;margin:16px 0;' +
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
        wgChangeIframeLayout(iframe, function() {
            wgApplyIframeLayout(iframe, heightPx);
        });
        wgFinalizeStorefrontWidgetDom();
        wgOnIframeHeightApplied(iframe, heightPx);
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

    var WG_STRAY_SKIN_STYLE_ID = 'wg-stray-skin-style';
    /* Theme Haravan lấy ảnh đầu tiên trong bài làm ảnh đại diện (đầu bài, thumbnail danh sách, "bài viết mới") → ảnh giữ chỗ SVG lọt ra ngoài thân bài. */
    var WG_SKIN_SRC_PREFIX = 'data:image/svg+xml';
    var WG_SKIN_SRC_FINGERPRINT = 'stroke-dasharray%3D%226%204%22';

    function wgEnsureStraySkinStyle() {
        if (document.getElementById(WG_STRAY_SKIN_STYLE_ID)) return;
        var keep = ':not(.wg-block-placeholder):not(.wg-ph-skin)';
        var selectors = ['src', 'data-src', 'data-lazy-src', 'data-original'].map(function(attr) {
            return 'img[' + attr + '^="' + WG_SKIN_SRC_PREFIX + '"][' + attr + '*="' + WG_SKIN_SRC_FINGERPRINT + '"]' + keep;
        });
        var st = document.createElement('style');
        st.id = WG_STRAY_SKIN_STYLE_ID;
        st.textContent = selectors.join(',') + '{display:none!important;}';
        (document.head || document.documentElement).appendChild(st);
    }

    var WG_THEME_STYLE_ID = 'wg-theme-block-style';
    var wgThemeBlocksRequests = Object.create(null);
    var wgThemeCardCache = Object.create(null);

    function wgEnsureThemeBlockStyle() {
        if (document.getElementById(WG_THEME_STYLE_ID)) return;
        var st = document.createElement('style');
        st.id = WG_THEME_STYLE_ID;
        st.textContent = [
            '.emb-theme-block{margin:24px 0;}',
            '.emb-theme-block__title{margin:0 0 16px;}',
            '.emb-theme-block__list{display:grid;gap:var(--emb-gap,16px);grid-template-columns:repeat(var(--emb-cols-m,2),minmax(0,1fr));}',
            '.emb-theme-block__list--slider{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:calc((100% - (var(--emb-cols-m,1.5) - 1) * var(--emb-gap,16px)) / var(--emb-cols-m,1.5));overflow-x:auto;scroll-snap-type:x mandatory;}',
            '@media(min-width:768px){.emb-theme-block__list{grid-template-columns:repeat(var(--emb-cols-d,4),minmax(0,1fr));}',
            '.emb-theme-block__list--slider{grid-template-columns:none;grid-auto-columns:calc((100% - (var(--emb-cols-d,4) - 1) * var(--emb-gap,16px)) / var(--emb-cols-d,4));}}',
            '.emb-theme-block__cell{min-width:0;scroll-snap-align:start;}',
        ].join('');
        document.head.appendChild(st);
    }

    /** Toàn bộ block của 1 nội dung (cùng endpoint iframe dùng) — gộp request trùng trong trang. */
    function wgFetchPublicBlocks(cfg) {
        var bid = cfg.bid || (cfg.ct === 'article' ? wgTryResolveBlogIdFromStorefront() : '');
        var key = [cfg.app, cfg.org, cfg.ct, cfg.cid, bid].join('|');
        if (!wgThemeBlocksRequests[key]) {
            var params = new URLSearchParams({ content_type: cfg.ct, content_id: cfg.cid, org_id: cfg.org });
            if (bid) params.set('blog_id', bid);
            wgThemeBlocksRequests[key] = fetch(cfg.app + '/api/widget/blocks?' + params.toString(), { credentials: 'omit' })
                .then(function(r) { return r.ok ? r.json() : null; })
                .catch(function() { return null; });
        }
        return wgThemeBlocksRequests[key];
    }

    /** Thẻ sản phẩm do theme render: 1 request / tối đa batchLimit sản phẩm, cache theo id trong trang. */
    function wgFetchThemeCards(decl, ids) {
        var missing = ids.filter(function(id) { return !(id in wgThemeCardCache); });
        var batches = [];
        for (var i = 0; i < missing.length; i += decl.batchLimit) batches.push(missing.slice(i, i + decl.batchLimit));
        return Promise.all(batches.map(function(batch) {
            var query = 'filter=(((id:product in ' + batch.join(',') + ')))';
            var url = '/search?q=' + encodeURIComponent(query) + '&view=' + encodeURIComponent(decl.cardView);
            return fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function(r) { return r.ok ? r.text() : ''; })
                .catch(function() { return ''; })
                .then(function(html) {
                    var doc = new DOMParser().parseFromString(html || '', 'text/html');
                    var nodes = doc.querySelectorAll('[' + WG_THEME_CARD_ATTR + ']');
                    for (var n = 0; n < nodes.length; n++) {
                        var pid = String(nodes[n].getAttribute(WG_THEME_CARD_ATTR) || '');
                        if (pid) wgThemeCardCache[pid] = nodes[n];
                    }
                    batch.forEach(function(id) { if (!(id in wgThemeCardCache)) wgThemeCardCache[id] = null; });
                });
        }));
    }

    function wgBuildThemeBlock(block, cards) {
        wgEnsureThemeBlockStyle();
        var slider = block.display_type === 'slider';
        var wrap = document.createElement('div');
        wrap.className = 'emb-theme-block';
        wrap.setAttribute('data-emb-block', String(block.block_index));
        if (block.title) {
            var heading = document.createElement('h2');
            heading.className = 'emb-theme-block__title';
            heading.textContent = block.title;
            wrap.appendChild(heading);
        }
        var list = document.createElement('div');
        list.className = 'emb-theme-block__list' + (slider ? ' emb-theme-block__list--slider' : '');
        list.style.setProperty('--emb-cols-d', String(Number(slider ? block.slider_desktop_count : block.grid_desktop_cols) || 4));
        list.style.setProperty('--emb-cols-m', String(Number(slider ? block.slider_mobile_count : block.grid_mobile_cols) || 2));
        list.style.setProperty('--emb-gap', (Number(block.grid_gap_px) || 16) + 'px');
        cards.forEach(function(card) {
            var cell = document.createElement('div');
            cell.className = 'emb-theme-block__cell';
            cell.appendChild(document.importNode(card, true));
            list.appendChild(cell);
        });
        wrap.appendChild(list);
        return wrap;
    }

    /** Không render được theo theme → trả placeholder về cho luồng iframe ở lượt quét kế tiếp. */
    function wgThemeFallbackToIframe(ph) {
        ph.removeAttribute('data-wg-injected');
        ph.removeAttribute('data-wg-theme-pending');
        ph.removeAttribute('data-wg-slot-hidden');
        var orig = ph.getAttribute('data-wg-theme-orig-style');
        if (orig != null) ph.setAttribute('style', orig);
        else ph.removeAttribute('style');
        ph.setAttribute('data-wg-theme-failed', '1');
        wgScheduleInjectFromDom();
    }

    function wgMountThemeBlock(ph, blockEl, cfg, decl) {
        wgTrackRegisterThemeBlock(blockEl, cfg, decl);
        var anchor = (ph.closest && ph.closest('.wg-widget-embed')) || ph;
        if (!anchor.parentNode) return;
        anchor.parentNode.insertBefore(blockEl, anchor);
        wgRemovePlaceholderElement(ph);
    }

    /**
     * Theme khai báo hợp lệ + shop chọn "Theo theme" → chèn thẻ sản phẩm của theme thay cho iframe.
     * Đánh dấu placeholder ĐỒNG BỘ (data-wg-injected) để luồng iframe bỏ qua trong lúc chờ.
     */
    function wgThemeRenderPass() {
        var decl = wgReadThemeDeclaration();
        if (!decl) return;
        var phs = document.querySelectorAll('.wg-block-placeholder:not([data-wg-injected="1"]):not([data-wg-theme-failed="1"])');
        var jobs = [];
        for (var i = 0; i < phs.length; i++) {
            var cfg = wgReadPlaceholderConfig(phs[i]);
            if (!cfg || !cfg.ok) continue;
            var ph = phs[i];
            ph.setAttribute('data-wg-theme-orig-style', ph.getAttribute('style') || '');
            ph.setAttribute('data-wg-injected', '1');
            ph.setAttribute('data-wg-theme-pending', '1');
            wgHideSlotPlaceholder(ph);
            jobs.push({ ph: ph, cfg: cfg });
        }
        if (!jobs.length) return;

        Promise.all(jobs.map(function(job) { return wgFetchPublicBlocks(job.cfg); }))
            .then(function(payloads) {
                var themed = [];
                var ids = [];
                jobs.forEach(function(job, idx) {
                    var payload = payloads[idx];
                    if (payload && payload.config) wgTrackSetEnabled(payload.config.tracking_enabled);
                    var mode = payload && payload.config && payload.config.theme_render_mode;
                    var blockIndex = Number(job.cfg.blockIndex);
                    var block = payload && Array.isArray(payload.blocks)
                        ? payload.blocks.filter(function(b) { return Number(b.block_index) === blockIndex; })[0]
                        : null;
                    var productIds = block && Array.isArray(block.product_ids)
                        ? block.product_ids.map(String).filter(function(id) { return /^\d{1,20}$/.test(id); })
                        : [];
                    if (mode !== WG_THEME_RENDER_MODE || !productIds.length) {
                        wgThemeFallbackToIframe(job.ph);
                        return;
                    }
                    themed.push({ job: job, block: block, productIds: productIds });
                    productIds.forEach(function(id) { if (ids.indexOf(id) === -1) ids.push(id); });
                });
                if (!themed.length) return null;
                return wgFetchThemeCards(decl, ids).then(function() {
                    themed.forEach(function(entry) {
                        var cards = entry.productIds
                            .map(function(id) { return wgThemeCardCache[id]; })
                            .filter(Boolean);
                        if (!cards.length || !entry.job.ph.isConnected) {
                            wgThemeFallbackToIframe(entry.job.ph);
                            return;
                        }
                        wgMountThemeBlock(entry.job.ph, wgBuildThemeBlock(entry.block, cards), entry.job.cfg, decl);
                    });
                });
            })
            .catch(function() {
                jobs.forEach(function(job) {
                    if (job.ph.getAttribute('data-wg-theme-pending') === '1') wgThemeFallbackToIframe(job.ph);
                });
            });
    }

    function wgInjectIframesFromPlaceholders() {
        if (WG_SKIP_STOREFRONT_INJECT) return;
        wgFinalizeStorefrontWidgetDom();
        wgThemeRenderPass();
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
        wgHideUnresolvablePlaceholders();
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

    var WG_TRACK_PATH = '/api/t/events';
    var WG_TRACK_BATCH_MAX = 20;
    var WG_TRACK_FLUSH_MS = 1500;
    var WG_TRACK_CLICK_DEDUPE_MS = 1000;
    var WG_TRACK_INTENT_MS = 10000;
    var WG_TRACK_INTENT_VARIANT_MS = 60000;
    var WG_TRACK_INTENT_MAX = 20;
    var WG_TRACK_VISITOR_KEY = 'wg_vid';
    var WG_TRACK_PRODUCT_RE = /^\d{1,20}$/;
    var WG_TRACK_VARIANT_RE = /^\d{6,20}$/;
    var WG_TRACK_VISITOR_RE = /^[A-Za-z0-9_-]{8,64}$/;
    var WG_TRACK_CONTENT_TYPES = ['article', 'page', 'product'];
    var WG_TRACK_CONTROL_SELECTOR = 'button, [role="button"], input[type="submit"], input[type="button"], add-to-cart';
    var wgTrack = {
        enabled: false,
        flagKnown: false,
        queue: [],
        timer: 0,
        recentClicks: {},
        intents: [],
        suppress: {},
        lastCartRead: 0,
        cartReading: false,
        cartDirty: false,
        cartTimer: 0,
    };
    var wgThemeBlockContext = typeof WeakMap === 'function' ? new WeakMap() : null;

    function wgTrackSetEnabled(flag) {
        if (flag === true || flag === false) {
            wgTrack.enabled = flag;
            wgTrack.flagKnown = true;
        }
    }

    function wgTrackEligible() {
        if (!wgTrack.enabled || WG_SKIP_STOREFRONT_INJECT) return false;
        try { if (navigator.webdriver === true) return false; } catch (e) { return false; }
        try { if (document.prerendering) return false; } catch (e2) {}
        return true;
    }

    function wgTrackRandomId(length) {
        var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        var out = '';
        var bytes = null;
        try {
            if (window.crypto && window.crypto.getRandomValues) bytes = window.crypto.getRandomValues(new Uint8Array(length));
        } catch (e) { bytes = null; }
        for (var i = 0; i < length; i++) {
            var n = bytes ? bytes[i] : Math.floor(Math.random() * 256);
            out += alphabet.charAt(n % alphabet.length);
        }
        return out;
    }

    function wgTrackVisitorId() {
        try {
            var stored = window.localStorage.getItem(WG_TRACK_VISITOR_KEY);
            if (stored && WG_TRACK_VISITOR_RE.test(stored)) return stored;
            var created = wgTrackRandomId(22);
            window.localStorage.setItem(WG_TRACK_VISITOR_KEY, created);
            return window.localStorage.getItem(WG_TRACK_VISITOR_KEY) === created ? created : '';
        } catch (e) {
            return '';
        }
    }

    function wgTrackRecord(ctx, ev) {
        try {
            if (!ctx || !ev) return '';
            if (!(ev.assisted ? wgTrackPendingActive() : wgTrackEligible())) return '';
            if (!/^https?:\/\//.test(String(ctx.app || ''))) return '';
            var productId = String(ev.productId || '');
            if (!WG_TRACK_PRODUCT_RE.test(productId)) return '';
            var visitorId = wgTrackVisitorId();
            if (!visitorId) return '';
            var item = {
                event_id: ev.eventId || wgTrackRandomId(24),
                type: ev.type,
                org_id: String(ctx.org),
                content_type: String(ctx.ct),
                content_id: String(ctx.cid),
                block_index: Number(ctx.blockIndex) || 0,
                product_id: productId,
                visitor_id: visitorId,
                render_mode: ctx.renderMode,
                source: ev.source || 'block',
                method: ev.method || 'direct',
                occurred_at: Date.now(),
            };
            if (ev.variantId && WG_TRACK_VARIANT_RE.test(String(ev.variantId))) item.variant_id = String(ev.variantId);
            var qty = Number(ev.quantity);
            if (qty > 0 && qty % 1 === 0 && qty <= 999) item.quantity = qty;
            if (ctx.themeFamily) item.theme_family = String(ctx.themeFamily).slice(0, 40);
            wgTrack.queue.push({ app: String(ctx.app).replace(/\/$/, ''), payload: item });
            if (ev.flushNow || wgTrack.queue.length >= WG_TRACK_BATCH_MAX) wgTrackFlush();
            else if (!wgTrack.timer) wgTrack.timer = setTimeout(wgTrackFlush, WG_TRACK_FLUSH_MS);
            return item.event_id;
        } catch (e) {
            return '';
        }
    }
    function wgTrackSend(app, events) {
        try {
            var url = app + WG_TRACK_PATH;
            var body = JSON.stringify({ events: events });
            if (navigator.sendBeacon && navigator.sendBeacon(url, body)) return;
            if (typeof fetch === 'function') {
                fetch(url, {
                    method: 'POST',
                    body: body,
                    keepalive: true,
                    credentials: 'omit',
                    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                }).catch(function() {});
            }
        } catch (e) {}
    }

    function wgTrackFlush() {
        try {
            if (wgTrack.timer) { clearTimeout(wgTrack.timer); wgTrack.timer = 0; }
            var queue = wgTrack.queue;
            wgTrack.queue = [];
            var byApp = {};
            queue.forEach(function(entry) {
                (byApp[entry.app] = byApp[entry.app] || []).push(entry.payload);
            });
            Object.keys(byApp).forEach(function(app) {
                var list = byApp[app];
                for (var i = 0; i < list.length; i += WG_TRACK_BATCH_MAX) wgTrackSend(app, list.slice(i, i + WG_TRACK_BATCH_MAX));
            });
        } catch (e) {}
    }

    function wgTrackProductClick(ctx, productId, extra) {
        try {
            if (!ctx || !wgTrackEligible()) return;
            var now = Date.now();
            var key = [ctx.org, ctx.ct, ctx.cid, ctx.blockIndex, productId].join('|');
            var last = wgTrack.recentClicks[key];
            if (last && now - last < WG_TRACK_CLICK_DEDUPE_MS) return;
            wgTrack.recentClicks[key] = now;
            Object.keys(wgTrack.recentClicks).forEach(function(k) {
                if (now - wgTrack.recentClicks[k] > 5 * WG_TRACK_CLICK_DEDUPE_MS) delete wgTrack.recentClicks[k];
            });
            var clickId = wgTrackRecord(ctx, { type: 'product_click', productId: productId, source: 'block', method: 'direct', flushNow: true });
            if (clickId) wgTrackAddPending(ctx, productId, clickId, extra);
        } catch (e) {}
    }

    function wgTrackAtcDirect(ctx, info) {
        if (wgTrackEligible() && info.productId) wgTrackPendingDrop(String(info.productId));
        wgTrackRecord(ctx, {
            type: 'atc_direct',
            productId: info.productId,
            variantId: info.variantId,
            quantity: info.quantity,
            source: info.source || 'block',
            method: 'direct',
            flushNow: !!info.flushNow,
        });
    }

    function wgTrackFrameContext(source, origin) {
        try {
            if (!source) return null;
            var fr = findSourceIframe(source);
            var src = fr && fr.getAttribute('src');
            if (!src || src.indexOf('widget-frame.html') === -1) return null;
            var u = new URL(src, location.href);
            if (origin && origin !== u.origin) return null;
            var org = u.searchParams.get('org') || '';
            var ct = u.searchParams.get('ct') || '';
            var cid = u.searchParams.get('cid') || '';
            var bi = u.searchParams.get('bi') || '0';
            if (!/^\d{1,20}$/.test(org) || WG_TRACK_CONTENT_TYPES.indexOf(ct) === -1 || !cid || !/^\d{1,3}$/.test(bi)) return null;
            return { app: u.origin, org: org, ct: ct, cid: cid, blockIndex: bi, renderMode: 'iframe', themeFamily: '' };
        } catch (e) {
            return null;
        }
    }

    function wgTrackRegisterThemeBlock(blockEl, cfg, decl) {
        try {
            if (!wgThemeBlockContext || !blockEl || !cfg) return;
            wgThemeBlockContext.set(blockEl, {
                app: String(cfg.app || ''),
                org: String(cfg.org || ''),
                ct: String(cfg.ct || ''),
                cid: String(cfg.cid || ''),
                blockIndex: String(cfg.blockIndex || '0'),
                renderMode: 'theme',
                themeFamily: decl && decl.family ? String(decl.family) : '',
            });
        } catch (e) {}
    }

    function wgTrackOnFrameNavigate(e, d) {
        try {
            var ctx = wgTrackFrameContext(e.source, e.origin);
            if (ctx) {
                wgTrackProductClick(ctx, String(d.productId || ''), {
                    handle: wgTrackHandleOfUrl(d.url),
                    variantIds: d.variantIds,
                });
            }
        } catch (err) {}
    }

    function wgTrackIsProductHref(href) {
        try {
            return /^\/products\/[^\/]+/.test(new URL(String(href || ''), location.href).pathname);
        } catch (e) {
            return false;
        }
    }

    function wgTrackCollectVariantIds(cell) {
        var ids = [];
        function add(value) {
            var s = String(value == null ? '' : value).trim();
            if (WG_TRACK_VARIANT_RE.test(s) && ids.indexOf(s) === -1) ids.push(s);
        }
        function each(selector, fn) {
            var list = cell.querySelectorAll(selector);
            for (var i = 0; i < list.length; i++) fn(list[i]);
        }
        function addList(value) {
            var parts = String(value == null ? '' : value).split(',');
            for (var p = 0; p < parts.length; p++) add(parts[p]);
        }
        add(cell.getAttribute('data-variant-id'));
        addList(cell.getAttribute('data-variant-ids'));
        each('[data-variant-id]', function(el) { add(el.getAttribute('data-variant-id')); });
        each('[data-variant-ids]', function(el) { addList(el.getAttribute('data-variant-ids')); });
        each('input[name="id"]', function(el) { add(el.value || el.getAttribute('value')); });
        each('select[name="id"] option[value], select[name*="variant" i] option[value]', function(el) { add(el.getAttribute('value')); });
        each('add-to-cart', function(el) {
            for (var i = 0; i < el.attributes.length; i++) {
                if (/variant/i.test(el.attributes[i].name)) add(el.attributes[i].value);
            }
        });
        return ids;
    }

    function wgTrackPruneIntents(now) {
        wgTrack.intents = wgTrack.intents.filter(function(it) { return now - it.at <= it.windowMs; });
    }

    function wgTrackAddIntent(ctx, productId, variantIds) {
        var now = Date.now();
        wgTrackPruneIntents(now);
        wgTrack.intents.push({
            ctx: ctx,
            pid: productId,
            variantIds: variantIds,
            at: now,
            windowMs: variantIds.length ? WG_TRACK_INTENT_VARIANT_MS : WG_TRACK_INTENT_MS,
        });
        while (wgTrack.intents.length > WG_TRACK_INTENT_MAX) wgTrack.intents.shift();
    }

    function wgTrackOnThemeClick(e) {
        try {
            if (!e.isTrusted || !wgTrackEligible()) return;
            if (e.type === 'auxclick' && e.button !== 1) return;
            var t = e.target;
            if (!t || !t.closest) return;
            var cell = t.closest('[' + WG_THEME_CARD_ATTR + ']');
            var block = cell && cell.closest('.emb-theme-block');
            var ctx = block && wgThemeBlockContext ? wgThemeBlockContext.get(block) : null;
            if (!ctx) return;
            var productId = String(cell.getAttribute(WG_THEME_CARD_ATTR) || '');
            if (!WG_TRACK_PRODUCT_RE.test(productId)) return;
            var control = t.closest(WG_TRACK_CONTROL_SELECTOR);
            if (control && control.closest('[' + WG_THEME_CARD_ATTR + ']') === cell) {
                if (e.type === 'click') {
                    wgTrackSuppress(productId);
                    wgTrackAddIntent(ctx, productId, wgTrackCollectVariantIds(cell));
                }
                return;
            }
            var link = t.closest('a[href]');
            if (link && link.closest('[' + WG_THEME_CARD_ATTR + ']') === cell && wgTrackIsProductHref(link.getAttribute('href'))) {
                wgTrackProductClick(ctx, productId, {
                    handle: wgTrackHandleOfUrl(link.getAttribute('href')),
                    variantIds: wgTrackCollectVariantIds(cell),
                });
            }
        } catch (err) {}
    }

    function wgTrackParseCartAdded(detail) {
        var out = { variantIds: [], quantity: 0, quantityByVariant: {} };
        function cleanId(value) {
            var s = String(value == null ? '' : value).trim();
            return WG_TRACK_VARIANT_RE.test(s) ? s : '';
        }
        function readLine(o, allowPlainId) {
            if (!o || typeof o !== 'object') return;
            var id = cleanId(o.variantId) || cleanId(o.variant_id) || (allowPlainId ? cleanId(o.id) : '');
            var q = Number(o.quantity);
            var validQuantity = q > 0 && q % 1 === 0 && q <= 999;
            if (id && out.variantIds.indexOf(id) === -1) out.variantIds.push(id);
            if (id && validQuantity) out.quantityByVariant[id] = q;
            if (!out.quantity && validQuantity) out.quantity = q;
        }
        if (detail && typeof detail === 'object') {
            readLine(detail, false);
            readLine(detail.item, true);
            if (Array.isArray(detail.items)) {
                for (var i = 0; i < detail.items.length; i++) readLine(detail.items[i], true);
            }
        }
        return out;
    }

    function wgTrackFirstCommon(a, b) {
        for (var i = 0; i < a.length; i++) {
            if (b.indexOf(a[i]) !== -1) return a[i];
        }
        return '';
    }

    var WG_TRACK_PENDING_KEY = 'wg_pending';
    var WG_TRACK_PENDING_TTL_MS = 24 * 60 * 60 * 1000;
    var WG_TRACK_PENDING_MAX = 20;
    var WG_TRACK_CART_GAP_MS = 2000;
    var WG_TRACK_FORM_DELAY_MS = 1500;
    var WG_TRACK_SUPPRESS_MS = 15000;
    var WG_TRACK_VARIANTS_MAX = 50;
    var WG_TRACK_ASSISTED_SUFFIX = ':a';
    var WG_TRACK_CLICK_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;
    var WG_TRACK_PRODUCT_PATH_RE = /\/products\/([^\/?#]+)/;

    function wgTrackPendingActive() {
        if (WG_SKIP_STOREFRONT_INJECT) return false;
        if (wgTrack.flagKnown && !wgTrack.enabled) return false;
        try { if (navigator.webdriver === true) return false; } catch (e) { return false; }
        try { if (document.prerendering) return false; } catch (e2) {}
        return true;
    }

    function wgTrackCleanVariantIds(list) {
        var out = [];
        if (!Array.isArray(list)) return out;
        for (var i = 0; i < list.length && out.length < WG_TRACK_VARIANTS_MAX; i++) {
            var s = String(list[i] == null ? '' : list[i]).trim();
            if (WG_TRACK_VARIANT_RE.test(s) && out.indexOf(s) === -1) out.push(s);
        }
        return out;
    }

    function wgTrackHandleOfUrl(href) {
        try {
            var u = new URL(String(href || ''), location.href);
            if (u.origin !== location.origin) return '';
            var m = WG_TRACK_PRODUCT_PATH_RE.exec(u.pathname);
            return m ? decodeURIComponent(m[1]) : '';
        } catch (e) {
            return '';
        }
    }

    function wgTrackPendingEntryOk(it, now) {
        return !!it && typeof it === 'object'
            && WG_TRACK_CLICK_ID_RE.test(String(it.clickId || ''))
            && WG_TRACK_PRODUCT_RE.test(String(it.pid || ''))
            && /^https?:\/\//.test(String(it.app || ''))
            && /^\d{1,20}$/.test(String(it.org || ''))
            && WG_TRACK_CONTENT_TYPES.indexOf(String(it.ct)) !== -1
            && typeof it.clickedAt === 'number'
            && now - it.clickedAt <= WG_TRACK_PENDING_TTL_MS
            && Array.isArray(it.variantIds);
    }

    function wgTrackPendingSave(list) {
        try {
            if (list.length) window.localStorage.setItem(WG_TRACK_PENDING_KEY, JSON.stringify(list));
            else window.localStorage.removeItem(WG_TRACK_PENDING_KEY);
        } catch (e) {}
    }

    function wgTrackPendingLoad() {
        try {
            var raw = window.localStorage.getItem(WG_TRACK_PENDING_KEY);
            if (!raw) return [];
            var parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            var now = Date.now();
            var list = parsed.filter(function(it) { return wgTrackPendingEntryOk(it, now); });
            if (list.length !== parsed.length) wgTrackPendingSave(list);
            return list;
        } catch (e) {
            return [];
        }
    }

    function wgTrackAddPending(ctx, productId, clickId, extra) {
        try {
            var list = wgTrackPendingLoad().filter(function(it) { return it.pid !== productId; });
            list.push({
                clickId: clickId,
                pid: productId,
                handle: String((extra && extra.handle) || ''),
                variantIds: wgTrackCleanVariantIds(extra && extra.variantIds),
                app: String(ctx.app).replace(/\/$/, ''),
                org: String(ctx.org),
                ct: String(ctx.ct),
                cid: String(ctx.cid),
                blockIndex: String(Number(ctx.blockIndex) || 0),
                renderMode: ctx.renderMode,
                themeFamily: ctx.themeFamily ? String(ctx.themeFamily).slice(0, 40) : '',
                clickedAt: Date.now(),
                baseline: null,
            });
            while (list.length > WG_TRACK_PENDING_MAX) list.shift();
            wgTrackPendingSave(list);
        } catch (e) {}
    }

    function wgTrackPendingDrop(productId) {
        try {
            var list = wgTrackPendingLoad();
            var rest = list.filter(function(it) { return it.pid !== productId; });
            if (rest.length !== list.length) wgTrackPendingSave(rest);
        } catch (e) {}
    }

    function wgTrackSuppress(productId) {
        try {
            var pid = String(productId || '');
            if (WG_TRACK_PRODUCT_RE.test(pid)) wgTrack.suppress[pid] = Date.now() + WG_TRACK_SUPPRESS_MS;
        } catch (e) {}
    }

    function wgTrackSuppressed(productId) {
        var until = wgTrack.suppress[productId];
        return !!until && Date.now() < until;
    }

    function wgTrackFireAssisted(entry, method, info) {
        try {
            var list = wgTrackPendingLoad();
            var stillWaiting = list.some(function(it) { return it.clickId === entry.clickId; });
            if (!stillWaiting) return false;
            wgTrackPendingSave(list.filter(function(it) { return it.clickId !== entry.clickId; }));
            wgTrackRecord(entry, {
                type: 'atc_assisted',
                productId: entry.pid,
                variantId: info && info.variantId,
                quantity: info && info.quantity,
                source: 'block',
                method: method,
                eventId: entry.clickId + WG_TRACK_ASSISTED_SUFFIX,
                assisted: true,
                flushNow: true,
            });
            return true;
        } catch (e) {
            return false;
        }
    }

    function wgTrackApplyCart(cart) {
        try {
            var items = cart && Array.isArray(cart.items) ? cart.items : null;
            if (!items) return;
            var quantities = {};
            items.forEach(function(item) {
                var pid = String(item && item.product_id);
                var q = Number(item && item.quantity);
                if (WG_TRACK_PRODUCT_RE.test(pid) && q > 0) quantities[pid] = (quantities[pid] || 0) + q;
            });
            var list = wgTrackPendingLoad();
            var baselineChanged = false;
            var increased = [];
            list.forEach(function(entry) {
                if (wgTrackSuppressed(entry.pid)) return;
                var current = quantities[entry.pid] || 0;
                if (typeof entry.baseline !== 'number') {
                    entry.baseline = current;
                    baselineChanged = true;
                } else if (current > entry.baseline) {
                    increased.push({ entry: entry, quantity: current - entry.baseline });
                }
            });
            if (baselineChanged) wgTrackPendingSave(list);
            increased.forEach(function(hit) { wgTrackFireAssisted(hit.entry, 'cart_diff', { quantity: hit.quantity }); });
        } catch (e) {}
    }

    function wgTrackCartReadDone() {
        wgTrack.cartReading = false;
        if (wgTrack.cartDirty) {
            wgTrack.cartDirty = false;
            wgTrackCheckCart();
        }
    }

    function wgTrackCheckCart(fromTimer) {
        try {
            if (fromTimer) wgTrack.cartTimer = 0;
            if (!wgTrackPendingActive()) return;
            if (wgTrack.cartReading) {
                wgTrack.cartDirty = true;
                return;
            }
            if (!wgTrackPendingLoad().length) return;
            var wait = WG_TRACK_CART_GAP_MS - (Date.now() - wgTrack.lastCartRead);
            if (wait > 0 && !fromTimer) {
                if (!wgTrack.cartTimer) wgTrack.cartTimer = setTimeout(function() { wgTrackCheckCart(true); }, wait);
                return;
            }
            if (typeof fetch !== 'function') return;
            wgTrack.lastCartRead = Date.now();
            wgTrack.cartReading = true;
            fetch('/cart.js', { credentials: 'same-origin' })
                .then(function(r) { return r.json(); })
                .then(function(cart) {
                    wgTrackApplyCart(cart);
                    wgTrackCartReadDone();
                })
                .catch(wgTrackCartReadDone);
        } catch (e) {
            wgTrack.cartReading = false;
        }
    }

    function wgTrackPendingOnCartAdded(info) {
        try {
            if (!wgTrackPendingActive()) return;
            var list = wgTrackPendingLoad();
            if (!list.length) return;
            var unmatched = 0;
            list.forEach(function(entry) {
                var variantId = wgTrackSuppressed(entry.pid) ? '' : wgTrackFirstCommon(entry.variantIds, info.variantIds);
                if (!variantId) {
                    unmatched += 1;
                    return;
                }
                wgTrackFireAssisted(entry, 'cart_event', {
                    variantId: variantId,
                    quantity: info.quantityByVariant[variantId] || info.quantity,
                });
            });
            if (unmatched) wgTrackCheckCart();
        } catch (e) {}
    }

    function wgTrackOnFormSubmit(e) {
        try {
            if (!e.isTrusted || !wgTrackPendingActive()) return;
            var form = e.target;
            if (!form || typeof form.getAttribute !== 'function') return;
            if (String(form.getAttribute('action') || '').indexOf('/cart/add') === -1) return;
            var list = wgTrackPendingLoad();
            if (!list.length) return;
            var handle = wgTrackHandleOfUrl(location.href);
            var variantInput = form.querySelector('[name="id"]');
            var quantityInput = form.querySelector('[name="quantity"]');
            var variantId = variantInput ? String(variantInput.value || variantInput.getAttribute('value') || '').trim() : '';
            var quantity = quantityInput ? Number(quantityInput.value || quantityInput.getAttribute('value')) : 0;
            var fired = 0;
            list.forEach(function(entry) {
                if (!handle || entry.handle !== handle || wgTrackSuppressed(entry.pid)) return;
                if (wgTrackFireAssisted(entry, 'form_submit', { variantId: variantId, quantity: quantity })) fired += 1;
            });
            if (fired < list.length) setTimeout(wgTrackCheckCart, WG_TRACK_FORM_DELAY_MS);
        } catch (err) {}
    }

    function wgTrackPendingBoot() {
        try {
            if (wgTrackPendingActive() && wgTrackPendingLoad().length) wgTrackCheckCart();
        } catch (e) {}
    }

    function wgTrackConsumeIntent(info) {
        if (!wgTrackEligible() || !wgTrack.intents.length) return false;
        wgTrackPruneIntents(Date.now());
        for (var i = wgTrack.intents.length - 1; i >= 0; i--) {
            var intent = wgTrack.intents[i];
            var variantId = '';
            if (intent.variantIds.length) {
                variantId = wgTrackFirstCommon(intent.variantIds, info.variantIds);
                if (!variantId) continue;
            } else if (info.variantIds.length) {
                variantId = info.variantIds[0];
            }
            wgTrack.intents.splice(i, 1);
            wgTrackAtcDirect(intent.ctx, {
                productId: intent.pid,
                variantId: variantId,
                quantity: info.quantityByVariant[variantId] || info.quantity,
                source: 'block',
            });
            return true;
        }
        return false;
    }

    function wgTrackOnCartAdded(e) {
        try {
            var info = wgTrackParseCartAdded(e && e.detail);
            if (wgTrackConsumeIntent(info)) return;
            wgTrackPendingOnCartAdded(info);
        } catch (err) {}
    }
    function wgTrackBindListeners() {
        try {
            window.addEventListener('pagehide', wgTrackFlush);
            document.addEventListener('visibilitychange', function() {
                if (document.visibilityState === 'hidden') wgTrackFlush();
            });
            document.addEventListener('click', wgTrackOnThemeClick, { capture: true, passive: true });
            document.addEventListener('auxclick', wgTrackOnThemeClick, { capture: true, passive: true });
            window.addEventListener('cart:added', wgTrackOnCartAdded, { capture: true, passive: true });
            document.addEventListener('submit', wgTrackOnFormSubmit, { capture: true, passive: true });
            document.addEventListener('visibilitychange', function() {
                if (document.visibilityState === 'visible') wgTrackCheckCart();
            });
            wgTrackPendingBoot();
        } catch (e) {}
    }

    // ============================================================
    // THEME HỆ SINH THÁI — hợp đồng: src/shared/constants/themeContract.ts
    // ============================================================
    var WG_THEME_DECLARATION_ID = 'embedify-theme';
    var WG_THEME_CARD_ATTR = 'data-emb-product-id';
    var WG_THEME_SUPPORTED_CONTRACTS = [1];
    var WG_THEME_BATCH_MAX = 50;
    var WG_THEME_RENDER_MODE = 'theme';
    var wgThemeDeclarationCache;

    function wgReadThemeDeclaration() {
        if (wgThemeDeclarationCache !== undefined) return wgThemeDeclarationCache;
        var decl = null;
        try {
            var el = document.getElementById(WG_THEME_DECLARATION_ID);
            if (el) {
                var raw = JSON.parse(el.textContent || '{}');
                var contract = Number(raw.contract);
                var cardView = String(raw.cardView || '').trim();
                var limit = Number(raw.batchLimit);
                var cartApi = String(raw.cartApi || '').trim();
                if (WG_THEME_SUPPORTED_CONTRACTS.indexOf(contract) !== -1 && /^[a-z0-9_-]{1,40}$/.test(cardView)) {
                    decl = {
                        family: String(raw.family || ''),
                        version: String(raw.version || ''),
                        contract: contract,
                        cardView: cardView,
                        batchLimit: limit > 0 && limit % 1 === 0 ? Math.min(limit, WG_THEME_BATCH_MAX) : WG_THEME_BATCH_MAX,
                        cartApi: /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*){0,3}$/.test(cartApi) ? cartApi : '',
                    };
                }
            }
        } catch (eDecl) {
            decl = null;
        }
        if (decl || document.readyState !== 'loading') wgThemeDeclarationCache = decl;
        return decl;
    }

    /** Object giỏ hàng theme khai báo (vd. FOX.cartAction) — theme tự cập nhật số lượng, mở giỏ nhanh, áp khuyến mãi. */
    function wgThemeCartApi() {
        var decl = wgReadThemeDeclaration();
        if (!decl || !decl.cartApi) return null;
        var obj = window;
        var parts = decl.cartApi.split('.');
        for (var i = 0; i < parts.length; i++) {
            if (obj == null) return null;
            obj = obj[parts[i]];
        }
        return obj && typeof obj.addToCart === 'function' ? obj : null;
    }

    function handleCartAdd(e) {
        var d = e.data;
        var reqId = d.reqId;
        var variantId = d.variantId;
        var quantity = Math.max(1, Number(d.quantity) || 1);
        var title = d.title || '';
        var src = e.source;
        var trackCtx = wgTrackFrameContext(src, e.origin);
        var trackProductId = String(d.productId || '');
        wgTrackSuppress(trackProductId);
        if (!variantId) {
            wgPageToast('Thiếu variant ID', true);
            replyToFrame(src, { type: 'wg-add-to-cart-error', reqId: reqId, message: 'Thiếu variant ID' });
            return;
        }
        var themeCart = wgThemeCartApi();
        if (themeCart) {
            Promise.resolve()
                .then(function() { return themeCart.addToCart({ variantId: variantId, quantity: quantity }); })
                .then(function() {
                    replyToFrame(src, { type: 'wg-add-to-cart-success', reqId: reqId, quantity: quantity, title: title });
                    wgTrackAtcDirect(trackCtx, { productId: trackProductId, variantId: variantId, quantity: quantity, source: 'block' });
                })
                .catch(function(errTheme) {
                    var mt = (errTheme && errTheme.message) || 'Không thể thêm sản phẩm vào giỏ hàng';
                    wgPageToast(mt, true);
                    replyToFrame(src, { type: 'wg-add-to-cart-error', reqId: reqId, message: mt });
                });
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
                wgTrackAtcDirect(trackCtx, { productId: trackProductId, variantId: variantId, quantity: quantity, source: 'block' });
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
        var trackCtx = wgTrackFrameContext(WG_QV.sourceFrame, '');
        var trackProductId = String((WG_QV.state && WG_QV.state.id) || '');
        wgTrackSuppress(trackProductId);
        if (btn) {
            btn.classList.add('wg-loading');
            btn.disabled = true;
        }
        var themeCartQv = wgThemeCartApi();
        if (themeCartQv) {
            var useThemeBuyNow = redirect && typeof themeCartQv.buyNow === 'function';
            Promise.resolve()
                .then(function() {
                    var line = { variantId: variantId, quantity: qty };
                    return useThemeBuyNow ? themeCartQv.buyNow(line) : themeCartQv.addToCart(line);
                })
                .then(function() {
                    wgTrackAtcDirect(trackCtx, { productId: trackProductId, variantId: variantId, quantity: qty, source: 'quickview', flushNow: !!redirect });
                    if (btn) {
                        btn.classList.remove('wg-loading');
                        btn.disabled = false;
                    }
                    if (redirect && !useThemeBuyNow) {
                        window.location.href = '/checkout';
                        return;
                    }
                    if (!redirect) wgCloseQuickviewInPage();
                })
                .catch(function(errThemeQv) {
                    if (btn) {
                        btn.classList.remove('wg-loading');
                        btn.disabled = false;
                    }
                    wgPageToast((errThemeQv && errThemeQv.message) || 'Không thể thêm sản phẩm vào giỏ hàng', true);
                });
            return;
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
                wgTrackAtcDirect(trackCtx, { productId: trackProductId, variantId: variantId, quantity: qty, source: 'quickview', flushNow: !!redirect });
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

    if (!wgListenersBound) wgTrackBindListeners();

    // ============================================================
    // MESSAGE LISTENER
    // ============================================================
    if (!wgListenersBound) window.addEventListener('message', function(e) {
        var d = e.data;
        if (!d || typeof d !== 'object') return;

        if (d.type === 'wg-config') {
            wgApplyPublicTheme(d);
            wgTrackSetEnabled(d.trackingEnabled);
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
                wgTrackOnFrameNavigate(e, d);
                window.location.href = navUrl;
            }
            return;
        }

        if (d.type === 'wg-product-click') {
            wgTrackOnFrameNavigate(e, d);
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
        window.addEventListener('resize', pingAllFrames, { passive: true });
        window.addEventListener('orientationchange', function() {
            setTimeout(pingAllFrames, 100);
            setTimeout(pingAllFrames, 400);
        }, { passive: true });
    }

    function wgBootInject() {
        if (WG_SKIP_STOREFRONT_INJECT) return;
        wgEnsureStraySkinStyle();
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
    } catch (eWg) {}
})();