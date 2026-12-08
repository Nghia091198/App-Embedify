import { SUPPORT_MESSAGES_LIMIT, type SupportSender } from '../../shared/constants/support.js';
import type { SupportMessage } from '../../shared/types/support.js';
import { getSupabaseAdmin } from './client.js';

const TABLE = 'support_messages';
const PUBLIC_COLUMNS = 'id,sender,body,created_at';

interface SupportMessageRow {
  id: number | string;
  sender: SupportSender;
  body: string;
  created_at: string;
}

function toMessage(row: SupportMessageRow): SupportMessage {
  return { id: Number(row.id), sender: row.sender, body: row.body, created_at: row.created_at };
}

export interface InsertSupportMessageInput {
  orgId: string;
  sender: SupportSender;
  body: string;
  telegramMessageId: number | null;
}

export async function insertSupportMessage({ orgId, sender, body, telegramMessageId }: InsertSupportMessageInput): Promise<SupportMessage> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .insert({ org_id: orgId, sender, body, telegram_message_id: telegramMessageId })
    .select(PUBLIC_COLUMNS)
    .single();
  if (error) throw error;
  return toMessage(data as SupportMessageRow);
}

/** Tin mới nhất của shop, xếp cũ → mới. `afterId` để chỉ lấy tin mới hơn tin đã có. */
export async function listSupportMessages(orgId: string, afterId?: number): Promise<SupportMessage[]> {
  let query = getSupabaseAdmin()
    .from(TABLE)
    .select(PUBLIC_COLUMNS)
    .eq('org_id', orgId)
    .order('id', { ascending: false })
    .limit(SUPPORT_MESSAGES_LIMIT);
  if (afterId !== undefined) query = query.gt('id', afterId);
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as SupportMessageRow[]).map(toMessage).reverse();
}

export async function findOrgIdByTelegramMessageId(telegramMessageId: number): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select('org_id')
    .eq('telegram_message_id', telegramMessageId)
    .maybeSingle();
  if (error) throw error;
  return data?.org_id ? String(data.org_id) : null;
}
