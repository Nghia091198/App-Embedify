/**
 * Supabase keep-alive — trigger 15 phút.
 *
 * BẮT BUỘC cấu hình một trong hai cách:
 * 1) Sửa CONFIG bên dưới (dán URL + anon key), hoặc
 * 2) Script Properties: SUPABASE_URL, SUPABASE_ANON_KEY
 *
 * Script Properties ghi đè CONFIG nếu có.
 *
 * App Embedify dùng service role server-side — KHÔNG set KEEPALIVE_TABLE
 * trừ khi bạn tự mở RLS cho anon. Chỉ auth-health + storage status là đủ anti-pause.
 *
 * Chạy một lần: testPingOnce() → installKeepAliveTrigger()
 */

/** ← Chỉnh tại đây rồi Save (hoặc dùng Script Properties). */
var CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  /** Để trống. Chỉ dùng nếu có bảng + policy cho anon SELECT. */
  KEEPALIVE_TABLE: '',
};

var TRIGGER_HANDLER = 'pingSupabase';
var TRIGGER_MINUTES = 15;
var LOCK_WAIT_MS = 5000;
var FETCH_TIMEOUT_MS = 10000;

function pingSupabase() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT_MS)) {
    throw new Error('Không lấy được lock keepalive, bỏ qua run này để tránh overlap');
  }
  try {
    var baseUrl = getConfig_('SUPABASE_URL');
    baseUrl = assertAndNormalizeSupabaseUrl_(baseUrl);
    var anonKey = getConfig_('SUPABASE_ANON_KEY');
    var table = getConfig_('KEEPALIVE_TABLE');
    assertSafeTableName_(table);
    var results = [];
    var apiHeaders = anonKey ? supabaseApiHeaders_(anonKey) : {};

    results.push(
      fetchPing_('auth-health', baseUrl + '/auth/v1/health', apiHeaders)
    );

    if (anonKey) {
      results.push(
        fetchPing_('storage-status', baseUrl + '/storage/v1/bucket', apiHeaders)
      );
      results.push(
        fetchPing_('rest-root', baseUrl + '/rest/v1/', apiHeaders)
      );

      if (table) {
        results.push(
          fetchPing_(
            'rest-table',
            baseUrl +
              '/rest/v1/' +
              encodeURIComponent(table) +
              '?select=id&limit=1',
            Object.assign({ Accept: 'application/json' }, apiHeaders)
          )
        );
      }
    }

    logAndAssert_(results);
  } finally {
    lock.releaseLock();
  }
}

function getConfig_(key) {
  var fromProps = PropertiesService.getScriptProperties().getProperty(key);
  if (fromProps != null && String(fromProps).trim() !== '') {
    if (key === 'SUPABASE_URL') {
      return normalizeSupabaseUrl(fromProps);
    }
    return String(fromProps).trim();
  }
  var fromConfig = CONFIG[key];
  if (key === 'SUPABASE_URL') {
    return normalizeSupabaseUrl(fromConfig);
  }
  return fromConfig != null ? String(fromConfig).trim() : '';
}

function supabaseApiHeaders_(anonKey) {
  return {
    apikey: anonKey,
    Authorization: 'Bearer ' + anonKey,
  };
}

function fetchPing_(name, url, headers) {
  var response = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true,
    followRedirects: false,
    validateHttpsCertificates: true,
    escaping: true,
    timeout: FETCH_TIMEOUT_MS,
  });

  var status = response.getResponseCode();
  var body = response.getContentText();
  var bodySnippet = body.length > 120 ? body.substring(0, 120) + '…' : body;

  return {
    name: name,
    status: status,
    ok: status >= 200 && status < 500,
    bodySnippet: bodySnippet.replace(/\s+/g, ' '),
  };
}

function logAndAssert_(results) {
  var summary = results
    .map(function (r) {
      return r.name + '=' + r.status + (r.ok ? '' : '(' + r.bodySnippet + ')');
    })
    .join(' | ');

  console.log('[keepalive] ' + new Date().toISOString() + ' ' + summary);

  var any2xx = results.some(function (r) {
    return r.status >= 200 && r.status < 300;
  });
  if (!any2xx) {
    throw new Error(
      'Không có endpoint nào trả 2xx — project có thể pause hoặc key sai: ' + summary
    );
  }
}

function normalizeSupabaseUrl(url) {
  if (!url) return '';
  return String(url).trim().replace(/\/+$/, '');
}

function assertAndNormalizeSupabaseUrl_(url) {
  var normalized = normalizeSupabaseUrl(url);
  if (!normalized) {
    throw new Error(
      'Chưa có SUPABASE_URL — sửa CONFIG trong Code.gs hoặc Script Properties'
    );
  }

  if (!/^https:\/\//i.test(normalized)) {
    throw new Error('SUPABASE_URL phải là HTTPS');
  }

  var hostMatch = normalized.match(/^https:\/\/([^\/?#]+)/i);
  if (!hostMatch) {
    throw new Error('SUPABASE_URL không hợp lệ');
  }

  var host = String(hostMatch[1]).toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host)) {
    throw new Error('Host trong SUPABASE_URL chứa ký tự không hợp lệ');
  }

  if (!host.endsWith('.supabase.co')) {
    throw new Error(
      'SUPABASE_URL phải thuộc domain *.supabase.co để tránh rò rỉ key'
    );
  }

  return normalized;
}

function assertSafeTableName_(tableName) {
  if (!tableName) return;
  if (!/^[a-zA-Z0-9_]+$/.test(String(tableName))) {
    throw new Error(
      'KEEPALIVE_TABLE chỉ cho phép chữ/số/underscore (vd: widget_blocks)'
    );
  }
}

/** Ghi Script Properties từ CONFIG (chạy 1 lần sau khi đã sửa CONFIG). */
function syncConfigToScriptProperties() {
  var props = PropertiesService.getScriptProperties();
  var batch = {};
  if (CONFIG.SUPABASE_URL) batch.SUPABASE_URL = CONFIG.SUPABASE_URL;
  if (CONFIG.SUPABASE_ANON_KEY) batch.SUPABASE_ANON_KEY = CONFIG.SUPABASE_ANON_KEY;
  if (CONFIG.KEEPALIVE_TABLE) batch.KEEPALIVE_TABLE = CONFIG.KEEPALIVE_TABLE;
  if (Object.keys(batch).length === 0) {
    throw new Error('CONFIG đang trống — điền SUPABASE_URL và SUPABASE_ANON_KEY trước');
  }
  props.setProperties(batch);
  console.log('Đã sync CONFIG → Script Properties: ' + Object.keys(batch).join(', '));
}

function installKeepAliveTrigger() {
  if (!getConfig_('SUPABASE_URL')) {
    throw new Error('Cấu hình SUPABASE_URL trước khi cài trigger');
  }
  uninstallKeepAliveTrigger();
  ScriptApp.newTrigger(TRIGGER_HANDLER)
    .timeBased()
    .everyMinutes(TRIGGER_MINUTES)
    .create();
  console.log('Trigger mỗi ' + TRIGGER_MINUTES + ' phút → ' + TRIGGER_HANDLER);
}

function uninstallKeepAliveTrigger() {
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === TRIGGER_HANDLER) {
      ScriptApp.deleteTrigger(t);
      removed++;
    }
  });
  console.log('Đã xóa ' + removed + ' trigger(s)');
}

function testPingOnce() {
  pingSupabase();
}
