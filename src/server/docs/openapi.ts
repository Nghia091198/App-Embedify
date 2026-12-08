import { z } from 'zod';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { adminContentsParamSchema, adminContentsQuerySchema } from '../../shared/schemas/adminContents.js';
import { contentBlocksParamSchema, contentBlocksQuerySchema, saveBlocksBodySchema } from '../../shared/schemas/blocks.js';
import { adminHistoryQuerySchema } from '../../shared/schemas/history.js';
import { cartAddBodySchema, cartAddQuerySchema, publicBlocksQuerySchema } from '../../shared/schemas/publicApi.js';
import { opsCommandSchema } from '../../shared/schemas/opsHub.js';
import { confirmFeedbackBodySchema, sendSupportMessageBodySchema, supportMessagesQuerySchema } from '../../shared/schemas/support.js';
import { trackEventsBatchSchema } from '../../shared/schemas/trackEvents.js';
import {
  trackingEventLogQuerySchema,
  trackingEventsQuerySchema,
  trackingSummaryQuerySchema,
} from '../../shared/schemas/trackingReport.js';
import { SESSION_COOKIE } from '../haravan/auth/config.js';
import { telegramUpdateSchema } from '../support/telegramUpdate.js';

type HttpMethod = 'get' | 'post' | 'put';
type ParameterLocation = 'query' | 'path';

interface JsonObject {
  [key: string]: unknown;
}

interface OperationSpec {
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  admin: boolean;
  query?: z.ZodType;
  params?: z.ZodType;
  body?: z.ZodType;
  response?: string;
  noContent?: boolean;
  csv?: boolean;
}

const ERROR_REF = '#/components/schemas/Error';
const SESSION_SECURITY = 'sessionCookie';

const OPERATIONS: readonly OperationSpec[] = [
  { method: 'get', path: ApiRoute.WidgetBlocks, tag: 'Public', summary: 'Block hiển thị trên website (widget-snippet.js gọi)', admin: false, query: publicBlocksQuerySchema },
  { method: 'post', path: ApiRoute.StorefrontCartAdd, tag: 'Public', summary: 'Thêm sản phẩm vào giỏ qua máy chủ', admin: false, query: cartAddQuerySchema, body: cartAddBodySchema },
  { method: 'post', path: ApiRoute.TrackEvents, tag: 'Public', summary: 'Nhận lô sự kiện tracking (text/plain hoặc JSON, tối đa 20 sự kiện / 16 KB)', admin: false, body: trackEventsBatchSchema, noContent: true },
  { method: 'get', path: ApiRoute.AdminDashboard, tag: 'Tổng quan', summary: 'Số liệu, mục cần xử lý, hoạt động gần đây', admin: true },
  { method: 'get', path: ApiRoute.AdminPlan, tag: 'Gói dịch vụ', summary: 'Trạng thái gói và dùng thử của shop', admin: true },
  { method: 'get', path: ApiRoute.AdminHistory, tag: 'Lịch sử', summary: 'Lịch sử thay đổi block (phân trang bằng cursor)', admin: true, query: adminHistoryQuerySchema },
  { method: 'get', path: ApiRoute.AdminContentCounts, tag: 'Nội dung', summary: 'Số nội dung theo loại', admin: true },
  { method: 'get', path: ApiRoute.AdminContentsByType, tag: 'Nội dung', summary: 'Danh sách nội dung theo loại', admin: true, params: adminContentsParamSchema, query: adminContentsQuerySchema },
  { method: 'get', path: ApiRoute.AdminContentBlocks, tag: 'Block', summary: 'Đọc toàn bộ block của một nội dung', admin: true, params: contentBlocksParamSchema, query: contentBlocksQuerySchema },
  { method: 'put', path: ApiRoute.AdminContentBlocks, tag: 'Block', summary: 'Lưu toàn bộ block của một nội dung', admin: true, params: contentBlocksParamSchema, query: contentBlocksQuerySchema, body: saveBlocksBodySchema },
  { method: 'get', path: ApiRoute.AdminContentSuggestions, tag: 'Block', summary: 'Gợi ý sản phẩm cho một nội dung', admin: true, params: contentBlocksParamSchema, query: contentBlocksQuerySchema },
  { method: 'get', path: ApiRoute.AdminTrackingSummary, tag: 'Báo cáo tracking', summary: 'Tổng hợp theo khoảng thời gian: tổng, kỳ trước, cột biểu đồ, top sản phẩm, top nội dung', admin: true, query: trackingSummaryQuerySchema, response: 'TrackingSummary' },
  { method: 'get', path: ApiRoute.AdminTrackingEvents, tag: 'Báo cáo tracking', summary: 'Sự kiện gần nhất (phân trang bằng cursor)', admin: true, query: trackingEventsQuerySchema, response: 'TrackingEvents' },
  { method: 'get', path: ApiRoute.AdminTrackingEventLog, tag: 'Báo cáo tracking', summary: 'Nhật ký sự kiện: lọc, phân trang theo trang; format=csv để tải về', admin: true, query: trackingEventLogQuerySchema, response: 'TrackingEventLog', csv: true },
  { method: 'get', path: ApiRoute.AdminSupportMessages, tag: 'Chat hỗ trợ', summary: 'Tin nhắn hỗ trợ của shop (after = chỉ lấy tin mới hơn id này)', admin: true, query: supportMessagesQuerySchema },
  { method: 'post', path: ApiRoute.AdminSupportMessages, tag: 'Chat hỗ trợ', summary: 'Shop gửi tin nhắn; chuyển sang Telegram của đội hỗ trợ', admin: true, body: sendSupportMessageBodySchema },
  { method: 'post', path: ApiRoute.AdminSupportFeedbackConfirm, tag: 'Chat hỗ trợ', summary: 'Shop xác nhận góp ý đã ổn (resolved = true) hoặc vẫn còn lỗi', admin: true, body: confirmFeedbackBodySchema },
  { method: 'post', path: ApiRoute.OpsCommands, tag: 'Ops Hub', summary: 'Ops Hub gửi lệnh (khoá shop, gia hạn, miễn phí, trả lời góp ý); cần header X-Ops-App, X-Ops-Timestamp, X-Ops-Signature', admin: false, body: opsCommandSchema },
  { method: 'post', path: ApiRoute.TelegramWebhook, tag: 'Chat hỗ trợ', summary: 'Telegram gửi tin trả lời của đội hỗ trợ (cần header X-Telegram-Bot-Api-Secret-Token)', admin: false, body: telegramUpdateSchema },
];

function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

function jsonSchemaOf(schema: z.ZodType): JsonObject {
  const converted = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as JsonObject;
  delete converted.$schema;
  return converted;
}

function parametersOf(schema: z.ZodType, location: ParameterLocation): JsonObject[] {
  const converted = jsonSchemaOf(schema);
  const properties = (converted.properties ?? {}) as Record<string, JsonObject>;
  const required = new Set((converted.required ?? []) as string[]);
  return Object.entries(properties).map(([name, propertySchema]) => ({
    name,
    in: location,
    required: location === 'path' ? true : required.has(name),
    schema: propertySchema,
  }));
}

function operationOf(spec: OperationSpec): JsonObject {
  const parameters = [
    ...(spec.params ? parametersOf(spec.params, 'path') : []),
    ...(spec.query ? parametersOf(spec.query, 'query') : []),
  ];
  const responses: Record<string, JsonObject> = {};
  if (spec.noContent) {
    responses['204'] = { description: 'Đã nhận (hoặc tracking đang tắt)' };
  } else if (spec.response) {
    const content: Record<string, JsonObject> = { 'application/json': { schema: { $ref: `#/components/schemas/${spec.response}` } } };
    if (spec.csv) content['text/csv'] = { schema: { type: 'string' } };
    responses['200'] = { description: 'Thành công', content };
  } else {
    responses['200'] = { description: 'Thành công', content: { 'application/json': { schema: { type: 'object' } } } };
  }
  responses['400'] = { description: 'Tham số sai', content: { 'application/json': { schema: { $ref: ERROR_REF } } } };
  if (spec.admin) responses['401'] = { description: 'Chưa đăng nhập', content: { 'application/json': { schema: { $ref: ERROR_REF } } } };

  const operation: JsonObject = {
    tags: [spec.tag],
    summary: spec.summary,
    responses,
  };
  if (parameters.length > 0) operation.parameters = parameters;
  if (spec.body) {
    operation.requestBody = { required: true, content: { 'application/json': { schema: jsonSchemaOf(spec.body) } } };
  }
  operation.security = spec.admin ? [{ [SESSION_SECURITY]: [] }] : [];
  return operation;
}

const COUNTS = {
  type: 'object',
  properties: { clicks: { type: 'integer' }, atc_direct: { type: 'integer' }, atc_assisted: { type: 'integer' } },
};

const EVENT_ITEM = {
  type: 'object',
  properties: {
    event_id: { type: 'string', description: 'Sự kiện thêm giỏ sau khi bấm có dạng click_event_id + ":a"' },
    type: { type: 'string', enum: ['product_click', 'atc_direct', 'atc_assisted'] },
    occurred_at: { type: 'string', format: 'date-time' },
    clicked_at: { type: 'string', format: 'date-time', nullable: true, description: 'Giờ bấm, chỉ có với atc_assisted' },
    source: { type: 'string', enum: ['block', 'quickview'] },
    method: { type: 'string', enum: ['direct', 'cart_diff', 'form_submit', 'cart_event'] },
    quantity: { type: 'integer', nullable: true },
    block_index: { type: 'integer' },
    content_type: { type: 'string', enum: ['article', 'page', 'product'] },
    content_id: { type: 'string' },
    content_title: { type: 'string', nullable: true },
    content_blog_id: { type: 'string', nullable: true },
    product_id: { type: 'string' },
    product_title: { type: 'string', nullable: true },
    variant_title: { type: 'string', nullable: true },
  },
};

const COMPONENT_SCHEMAS: Record<string, JsonObject> = {
  Error: {
    type: 'object',
    properties: { error: { type: 'string' }, request_id: { type: 'string' } },
  },
  TrackingCounts: COUNTS,
  TrackingEventItem: EVENT_ITEM,
  TrackingSummary: {
    type: 'object',
    properties: {
      tracking_enabled: { type: 'boolean' },
      range: { type: 'string', enum: ['today', '7d', '30d', '6m'] },
      bucket: { type: 'string', enum: ['hour', 'day', 'week'] },
      time_zone: { type: 'string' },
      from: { type: 'string', format: 'date-time' },
      to: { type: 'string', format: 'date-time' },
      totals: { $ref: '#/components/schemas/TrackingCounts' },
      previous: { $ref: '#/components/schemas/TrackingCounts' },
      buckets: { type: 'array', items: { type: 'object' } },
      top_products: { type: 'array', items: { type: 'object' } },
      top_contents: { type: 'array', items: { type: 'object' } },
    },
  },
  TrackingEvents: {
    type: 'object',
    properties: {
      tracking_enabled: { type: 'boolean' },
      time_zone: { type: 'string' },
      items: { type: 'array', items: { $ref: '#/components/schemas/TrackingEventItem' } },
      next_cursor: { type: 'string', nullable: true },
    },
  },
  TrackingEventLog: {
    type: 'object',
    properties: {
      tracking_enabled: { type: 'boolean' },
      range: { type: 'string' },
      time_zone: { type: 'string' },
      from: { type: 'string', format: 'date-time' },
      to: { type: 'string', format: 'date-time' },
      page: { type: 'integer' },
      page_size: { type: 'integer' },
      total: { type: 'integer' },
      counts: { $ref: '#/components/schemas/TrackingCounts' },
      items: { type: 'array', items: { $ref: '#/components/schemas/TrackingEventItem' } },
      contents: { type: 'array', items: { type: 'object' } },
    },
  },
};

export function buildOpenApiDocument(): JsonObject {
  const paths: Record<string, Record<string, JsonObject>> = {};
  for (const spec of OPERATIONS) {
    const key = toOpenApiPath(spec.path);
    paths[key] = { ...paths[key], [spec.method]: operationOf(spec) };
  }
  return {
    openapi: '3.0.3',
    info: {
      title: 'Embedify API',
      version: '1.0.0',
      description: 'Tài liệu nội bộ. API admin dùng cookie phiên đăng nhập; API public do widget trên website gọi.',
    },
    servers: [{ url: '/' }],
    tags: [...new Set(OPERATIONS.map((spec) => spec.tag))].map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: { [SESSION_SECURITY]: { type: 'apiKey', in: 'cookie', name: SESSION_COOKIE } },
      schemas: COMPONENT_SCHEMAS,
    },
  };
}
