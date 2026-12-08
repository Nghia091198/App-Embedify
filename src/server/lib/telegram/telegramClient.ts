import { httpRequest, parseJson } from '../http/httpClient.js';

const TELEGRAM_API_BASE = 'https://api.telegram.org';
const TELEGRAM_SERVICE = 'telegram-api';
/** Telegram giới hạn tên chủ đề (forum topic) 128 ký tự. */
export const TELEGRAM_TOPIC_NAME_MAX = 128;
const THREAD_NOT_FOUND = 'thread not found';

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

interface TelegramCallResult<T> {
  ok: boolean;
  result: T | null;
  status: number;
  description: string;
}

async function callTelegram<T>(botToken: string, method: string, payload: Record<string, unknown>): Promise<TelegramCallResult<T>> {
  const res = await httpRequest(`${TELEGRAM_API_BASE}/bot${botToken}/${method}`, {
    service: TELEGRAM_SERVICE,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = parseJson<TelegramResponse<T>>(res);
  const ok = res.ok && data?.ok === true && data.result !== undefined;
  return { ok, result: ok ? (data?.result ?? null) : null, status: res.status, description: data?.description ?? '' };
}

export interface SendTelegramMessageInput {
  botToken: string;
  chatId: string;
  text: string;
  topicId?: number;
  replyToMessageId?: number;
}

export interface SendTelegramMessageResult {
  ok: boolean;
  messageId: number | null;
  status: number;
  /** Chủ đề đã bị xoá trên Telegram: cần tạo chủ đề mới. */
  topicMissing: boolean;
}

export async function sendTelegramMessage({ botToken, chatId, text, topicId, replyToMessageId }: SendTelegramMessageInput): Promise<SendTelegramMessageResult> {
  const r = await callTelegram<{ message_id?: number }>(botToken, 'sendMessage', {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
    ...(topicId ? { message_thread_id: topicId } : {}),
    ...(replyToMessageId ? { reply_parameters: { message_id: replyToMessageId, allow_sending_without_reply: true } } : {}),
  });
  const messageId = typeof r.result?.message_id === 'number' ? r.result.message_id : null;
  return {
    ok: r.ok && messageId !== null,
    messageId,
    status: r.status,
    topicMissing: !r.ok && r.description.toLowerCase().includes(THREAD_NOT_FOUND),
  };
}

export interface CreateForumTopicResult {
  ok: boolean;
  topicId: number | null;
  status: number;
}

export async function createForumTopic({ botToken, chatId, name }: { botToken: string; chatId: string; name: string }): Promise<CreateForumTopicResult> {
  const r = await callTelegram<{ message_thread_id?: number }>(botToken, 'createForumTopic', {
    chat_id: chatId,
    name: name.slice(0, TELEGRAM_TOPIC_NAME_MAX),
  });
  const topicId = typeof r.result?.message_thread_id === 'number' ? r.result.message_thread_id : null;
  return { ok: r.ok && topicId !== null, topicId, status: r.status };
}
