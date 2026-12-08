import { z } from 'zod';

/** Chỉ các trường cần dùng trong update Telegram gửi tới webhook. */
export const telegramUpdateSchema = z.object({
  message: z
    .object({
      message_id: z.number().int(),
      message_thread_id: z.number().int().optional(),
      is_topic_message: z.boolean().optional(),
      chat: z.object({ id: z.number().int() }),
      from: z.object({ is_bot: z.boolean().optional() }).optional(),
      text: z.string().optional(),
      reply_to_message: z.object({ message_id: z.number().int() }).optional(),
    })
    .optional(),
});

export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;
