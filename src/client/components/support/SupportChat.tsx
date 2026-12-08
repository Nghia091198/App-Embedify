import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { FeedbackStatusBar } from '@/client/components/support/FeedbackStatusBar';
import { FloatingActionButton } from '@/client/components/ui/FloatingActionButton';
import { Icon } from '@/client/components/ui/Icon';
import { useSupportChat } from '@/client/hooks/useSupportChat';
import { cn } from '@/client/lib/cn';
import { SUPPORT_MESSAGE_MAX_LENGTH, SupportSender } from '@/shared/constants/support';
import type { SupportMessage } from '@/shared/types/support';

const MAX_UNREAD_BADGE = 9;

function timeLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function MessageBubble({ message }: { message: SupportMessage }) {
  const mine = message.sender === SupportSender.Merchant;
  return (
    <li data-sender={message.sender} className={cn('flex flex-col gap-0.5', mine ? 'items-end' : 'items-start')}>
      <p
        className={cn(
          'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm',
          mine ? 'rounded-br-md bg-primary text-on-primary' : 'rounded-bl-md bg-subtle text-on-surface',
        )}
      >
        {message.body}
      </p>
      <span className="px-1 text-[11px] text-on-surface-variant">
        {mine ? '' : 'Hỗ trợ · '}
        {timeLabel(message.created_at)}
      </span>
    </li>
  );
}

const STACK_CLASS = 'fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3';

export function SupportChat({ stackedAbove }: { stackedAbove?: ReactNode }) {
  const chat = useSupportChat();
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const lastId = chat.messages.at(-1)?.id;

  useEffect(() => {
    if (!chat.open) return;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.open, lastId]);

  if (!chat.enabled) return stackedAbove ? <div className={STACK_CLASS}>{stackedAbove}</div> : null;

  const submit = async () => {
    if (chat.sending || !draft.trim()) return;
    if (await chat.send(draft)) setDraft('');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <div className={STACK_CLASS}>
      {chat.open ? (
        <section
          role="dialog"
          aria-label="Chat hỗ trợ"
          className="flex h-[480px] max-h-[70vh] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-lg"
        >
          <header className="flex items-center gap-3 bg-sidebar px-4 py-3 text-on-sidebar-active">
            <Icon name="support_agent" className="text-[24px]" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold">Hỗ trợ Embedify</h2>
              <p className="text-xs text-on-sidebar">Trả lời ngay tại đây trong giờ làm việc</p>
            </div>
            <button
              type="button"
              aria-label="Đóng chat"
              onClick={() => chat.setOpen(false)}
              className="inline-flex size-8 items-center justify-center rounded-full hover:bg-sidebar-active"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </header>
          {chat.feedback ? (
            <FeedbackStatusBar feedback={chat.feedback} confirming={chat.confirming} onConfirm={(resolved) => void chat.confirmFeedback(resolved)} />
          ) : null}
          <ol ref={listRef} aria-label="Tin nhắn" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
            {chat.messages.length === 0 ? (
              <li className="m-auto max-w-[260px] text-center text-sm text-on-surface-variant">
                Chào bạn 👋 Bạn cần hỗ trợ gì? Gửi tin nhắn, đội hỗ trợ sẽ trả lời ngay trong khung chat này.
              </li>
            ) : (
              chat.messages.map((message) => <MessageBubble key={message.id} message={message} />)
            )}
          </ol>
          <form onSubmit={onSubmit} className="flex flex-col gap-1.5 border-t border-outline-variant p-3">
            {chat.sendError ? (
              <p role="alert" className="text-xs text-danger">
                {chat.sendError}
              </p>
            ) : null}
            <div className="flex items-end gap-2">
              <textarea
                aria-label="Nội dung tin nhắn"
                value={draft}
                maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
                rows={2}
                placeholder="Nhập tin nhắn… (Enter để gửi)"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface outline-none focus:border-primary"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                disabled={chat.sending || !draft.trim()}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Icon name="send" className="text-[20px]" />
              </button>
            </div>
          </form>
        </section>
      ) : (
        stackedAbove
      )}
      <FloatingActionButton
        icon={chat.open ? 'close' : 'chat'}
        filled
        label="Chat với chúng tôi"
        showLabel={!chat.open}
        attention={!chat.open}
        enterDelayMs={120}
        ariaLabel={chat.open ? 'Thu gọn chat hỗ trợ' : 'Mở chat hỗ trợ'}
        ariaExpanded={chat.open}
        onClick={() => chat.setOpen(!chat.open)}
        badge={
          chat.unread > 0 ? (
            <span
              aria-label={`${chat.unread} tin mới`}
              className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-on-danger"
            >
              {chat.unread > MAX_UNREAD_BADGE ? `${MAX_UNREAD_BADGE}+` : chat.unread}
            </span>
          ) : null
        }
      />
    </div>
  );
}
