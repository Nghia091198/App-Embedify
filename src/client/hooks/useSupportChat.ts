import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupportMessages, sendSupportMessage } from '@/client/services/supportService';
import { lastMessageId, mergeMessages, readLastSeenId, storeLastSeenId, unreadSupportCount } from '@/client/utils/supportMessages';
import { SUPPORT_POLL_CLOSED_MS, SUPPORT_POLL_OPEN_MS } from '@/shared/constants/support';
import type { SupportMessage } from '@/shared/types/support';

export const SupportSendError = {
  RateLimited: 'Bạn gửi hơi nhanh, đợi một chút rồi gửi tiếp nhé.',
  Failed: 'Chưa gửi được tin nhắn. Kiểm tra mạng rồi thử lại.',
} as const;

const RATE_LIMITED_STATUS = 429;

export interface SupportChat {
  enabled: boolean;
  open: boolean;
  messages: SupportMessage[];
  unread: number;
  sending: boolean;
  sendError: string | null;
  setOpen: (open: boolean) => void;
  send: (body: string) => Promise<boolean>;
}

export function useSupportChat(): SupportChat {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpenState] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [lastSeenId, setLastSeenId] = useState(readLastSeenId);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const messagesRef = useRef(messages);
  const loadedRef = useRef(false);

  useEffect(() => {
    messagesRef.current = messages;
  });

  const refresh = useCallback(async () => {
    const after = loadedRef.current ? lastMessageId(messagesRef.current) : undefined;
    const r = await getSupportMessages(after);
    if (!r.ok || !r.data) return;
    loadedRef.current = true;
    setEnabled(r.data.enabled);
    const incoming = r.data.messages;
    setMessages((current) => mergeMessages(current, incoming));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, open ? SUPPORT_POLL_OPEN_MS : SUPPORT_POLL_CLOSED_MS);
    return () => window.clearInterval(timer);
  }, [enabled, open, refresh]);

  const newestId = lastMessageId(messages);
  useEffect(() => {
    if (!open || newestId === undefined || newestId <= lastSeenId) return;
    storeLastSeenId(newestId);
    setLastSeenId(newestId);
  }, [open, newestId, lastSeenId]);

  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      if (next) void refresh();
    },
    [refresh],
  );

  const send = useCallback(async (body: string) => {
    const text = body.trim();
    if (!text) return false;
    setSending(true);
    setSendError(null);
    const r = await sendSupportMessage(text);
    setSending(false);
    if (!r.ok || !r.data) {
      setSendError(r.status === RATE_LIMITED_STATUS ? SupportSendError.RateLimited : SupportSendError.Failed);
      return false;
    }
    const sent = r.data.message;
    setMessages((current) => mergeMessages(current, [sent]));
    return true;
  }, []);

  return {
    enabled,
    open,
    messages,
    unread: open ? 0 : unreadSupportCount(messages, lastSeenId),
    sending,
    sendError,
    setOpen,
    send,
  };
}
