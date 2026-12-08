import { SupportSender } from '@/shared/constants/support';
import type { SupportMessage } from '@/shared/types/support';

const LAST_SEEN_KEY = 'embedify.support.lastSeenId';

export function mergeMessages(current: readonly SupportMessage[], incoming: readonly SupportMessage[]): SupportMessage[] {
  if (incoming.length === 0) return [...current];
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export function lastMessageId(messages: readonly SupportMessage[]): number | undefined {
  return messages.at(-1)?.id;
}

export function unreadSupportCount(messages: readonly SupportMessage[], lastSeenId: number): number {
  return messages.filter((message) => message.sender === SupportSender.Support && message.id > lastSeenId).length;
}

export function readLastSeenId(): number {
  try {
    const value = Number(window.localStorage.getItem(LAST_SEEN_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function storeLastSeenId(id: number): void {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, String(id));
  } catch {
    return;
  }
}
