import { SUPPORT_MESSAGE_MAX_LENGTH, SupportSender } from '../../shared/constants/support.js';
import type { HaravanShopInfo } from '../../shared/lib/shopInfo.js';
import type { SupportMessage } from '../../shared/types/support.js';
import { findOrgIdByTelegramMessageId, insertSupportMessage } from '../db/supportMessages.js';
import { deleteTopicForOrg, findOrgIdByTopicId, findTopicIdByOrgId, saveTopicForOrg } from '../db/supportThreads.js';
import type { ShopContext } from '../hono/middleware/session.js';
import { createForumTopic, sendTelegramMessage } from '../lib/telegram/telegramClient.js';
import type { SupportChatConfig } from './config.js';
import { recordMerchantFeedback, recordSupportReply } from './feedback.js';
import type { TelegramUpdate } from './telegramUpdate.js';

const OPS_REPLY_PREFIX = '[Trả lời từ Ops Hub] ';

/** Mã lỗi Postgres khi trùng khoá duy nhất: Telegram gửi lại cùng một update. */
const UNIQUE_VIOLATION = '23505';

export const TELEGRAM_HINT = {
  OutsideTopic: 'Hãy trả lời trong chủ đề của shop (mỗi shop một chủ đề) để tin được gửi về app.',
  UnknownThread: 'Chủ đề này không gắn với shop nào. Hãy trả lời trong chủ đề do bot tạo cho shop.',
} as const;

export const TelegramUpdateOutcome = {
  Ignored: 'ignored',
  Saved: 'saved',
  OutsideTopic: 'outside_topic',
  UnknownThread: 'unknown_thread',
} as const;

export type TelegramUpdateOutcome = (typeof TelegramUpdateOutcome)[keyof typeof TelegramUpdateOutcome];

export class SupportChatUnavailableError extends Error {}

interface ShopIdentity {
  orgId: string;
  shopName: string | null;
  shopDomain: string | null;
}

function shopDomainOf(shopInfo: unknown): string | null {
  if (!shopInfo || typeof shopInfo !== 'object' || Array.isArray(shopInfo)) return null;
  const domain = (shopInfo as HaravanShopInfo).shop_domain;
  return typeof domain === 'string' && domain.trim() ? domain.trim() : null;
}

function identityOf(shop: ShopContext): ShopIdentity {
  return { orgId: shop.orgId, shopName: shop.session.orgname, shopDomain: shopDomainOf(shop.session.shop_info) };
}

export function topicName({ orgId, shopName, shopDomain }: ShopIdentity): string {
  return [shopName?.trim() || `Shop ${orgId}`, shopDomain].filter(Boolean).join(' · ');
}

export function topicIntroText({ orgId, shopName, shopDomain }: ShopIdentity): string {
  return `🏪 ${shopName?.trim() || 'Shop'}${shopDomain ? `\n🌐 ${shopDomain}` : ''}\n🆔 Org: ${orgId}\n\nTin của shop sẽ hiện trong chủ đề này. Gõ trả lời bình thường ở đây, shop sẽ thấy trong app.`;
}

const creatingTopics = new Map<string, Promise<number>>();

async function createTopicForShop(shop: ShopIdentity, config: SupportChatConfig): Promise<number> {
  const created = await createForumTopic({ botToken: config.botToken, chatId: config.chatId, name: topicName(shop) });
  if (!created.ok || created.topicId === null) throw new SupportChatUnavailableError(`telegram create topic failed: ${created.status}`);
  await saveTopicForOrg(shop.orgId, created.topicId);
  await sendTelegramMessage({ botToken: config.botToken, chatId: config.chatId, topicId: created.topicId, text: topicIntroText(shop) });
  return created.topicId;
}

/** Hai tin đầu tiên của cùng một shop gửi gần như cùng lúc vẫn chỉ tạo một chủ đề. */
function createTopicOnce(shop: ShopIdentity, config: SupportChatConfig): Promise<number> {
  const running = creatingTopics.get(shop.orgId);
  if (running) return running;
  const creating = createTopicForShop(shop, config).finally(() => creatingTopics.delete(shop.orgId));
  creatingTopics.set(shop.orgId, creating);
  return creating;
}

async function topicForShop(shop: ShopIdentity, config: SupportChatConfig): Promise<number> {
  return (await findTopicIdByOrgId(shop.orgId)) ?? createTopicOnce(shop, config);
}

export async function sendMerchantMessage({ shop, body, config }: { shop: ShopContext; body: string; config: SupportChatConfig }): Promise<SupportMessage> {
  const identity = identityOf(shop);
  const send = (topicId: number) => sendTelegramMessage({ botToken: config.botToken, chatId: config.chatId, topicId, text: body });

  let sent = await send(await topicForShop(identity, config));
  if (sent.topicMissing) {
    await deleteTopicForOrg(identity.orgId);
    sent = await send(await createTopicOnce(identity, config));
  }
  if (!sent.ok || sent.messageId === null) throw new SupportChatUnavailableError(`telegram send failed: ${sent.status}`);
  const message = await insertSupportMessage({ orgId: identity.orgId, sender: SupportSender.Merchant, body, telegramMessageId: sent.messageId });
  await recordMerchantFeedback(identity.orgId, message);
  return message;
}

export async function sendSupportReplyFromOps(orgId: string, body: string, config: SupportChatConfig): Promise<SupportMessage> {
  const text = body.slice(0, SUPPORT_MESSAGE_MAX_LENGTH);
  const message = await insertSupportMessage({ orgId, sender: SupportSender.Support, body: text, telegramMessageId: null });
  await recordSupportReply(orgId, message);
  if (config.enabled) {
    const topicId = await findTopicIdByOrgId(orgId).catch(() => null);
    if (topicId !== null) {
      await sendTelegramMessage({ botToken: config.botToken, chatId: config.chatId, topicId, text: `${OPS_REPLY_PREFIX}${text}` }).catch(() => null);
    }
  }
  return message;
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === UNIQUE_VIOLATION;
}

type TelegramMessage = NonNullable<TelegramUpdate['message']>;

async function orgIdForMessage(message: TelegramMessage): Promise<string | null> {
  if (message.message_thread_id !== undefined) {
    const byTopic = await findOrgIdByTopicId(message.message_thread_id);
    if (byTopic) return byTopic;
  }
  const repliedTo = message.reply_to_message?.message_id;
  return repliedTo === undefined ? null : findOrgIdByTelegramMessageId(repliedTo);
}

async function hint(config: SupportChatConfig, message: TelegramMessage, text: string): Promise<void> {
  await sendTelegramMessage({
    botToken: config.botToken,
    chatId: config.chatId,
    text,
    topicId: message.message_thread_id,
    replyToMessageId: message.message_id,
  });
}

export async function handleTelegramUpdate(update: TelegramUpdate, config: SupportChatConfig): Promise<TelegramUpdateOutcome> {
  const message = update.message;
  const text = message?.text?.trim() ?? '';
  if (!message || !text || message.from?.is_bot || String(message.chat.id) !== config.chatId) return TelegramUpdateOutcome.Ignored;

  const inTopic = message.is_topic_message === true && message.message_thread_id !== undefined;
  if (!inTopic && message.reply_to_message === undefined) {
    await hint(config, message, TELEGRAM_HINT.OutsideTopic);
    return TelegramUpdateOutcome.OutsideTopic;
  }

  const orgId = await orgIdForMessage(message);
  if (!orgId) {
    await hint(config, message, TELEGRAM_HINT.UnknownThread);
    return TelegramUpdateOutcome.UnknownThread;
  }

  try {
    const saved = await insertSupportMessage({
      orgId,
      sender: SupportSender.Support,
      body: text.slice(0, SUPPORT_MESSAGE_MAX_LENGTH),
      telegramMessageId: message.message_id,
    });
    await recordSupportReply(orgId, saved);
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
  }
  return TelegramUpdateOutcome.Saved;
}
