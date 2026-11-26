/**
 * Telegram Bot API HTTP Client
 * Uses native fetch and native FormData (no external packages required)
 */

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const BASE_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

export interface SendMessageOptions {
  parse_mode?: 'Markdown' | 'HTML' | 'MarkdownV2';
  reply_to_message_id?: number;
  disable_web_page_preview?: boolean;
}

export interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

export const TelegramApi = {
  /**
   * Verify bot token and fetch bot identity
   */
  async getMe(): Promise<{ ok: boolean; result?: TelegramUser; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/getMe`);
      return await res.json();
    } catch (err: any) {
      return { ok: false, description: err.message };
    }
  },

  /**
   * Send a text message to a chat
   */
  async sendMessage(
    chatId: number | string,
    text: string,
    options: SendMessageOptions = {}
  ): Promise<{ ok: boolean; result?: TelegramMessage; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: options.parse_mode ?? 'Markdown',
          reply_to_message_id: options.reply_to_message_id,
          disable_web_page_preview: options.disable_web_page_preview ?? true,
        }),
      });
      return await res.json();
    } catch (err: any) {
      console.error('[TelegramApi sendMessage Error]:', err);
      return { ok: false, description: err.message };
    }
  },

  /**
   * Send chat action indicator (typing, upload_document, etc.)
   */
  async sendChatAction(
    chatId: number | string,
    action: 'typing' | 'upload_document' | 'find_location' | 'record_video' = 'typing'
  ): Promise<boolean> {
    try {
      const res = await fetch(`${BASE_URL}/sendChatAction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, action }),
      });
      const data = await res.json();
      return data.ok;
    } catch {
      return false;
    }
  },

  /**
   * Edit an existing message text
   */
  async editMessageText(
    chatId: number | string,
    messageId: number,
    text: string,
    options: SendMessageOptions = {}
  ): Promise<{ ok: boolean; result?: TelegramMessage; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/editMessageText`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          message_id: messageId,
          text,
          parse_mode: options.parse_mode ?? 'Markdown',
          disable_web_page_preview: options.disable_web_page_preview ?? true,
        }),
      });
      return await res.json();
    } catch (err: any) {
      return { ok: false, description: err.message };
    }
  },

  /**
   * Send a file / document (PDF, HTML, etc.) to Telegram
   */
  async sendDocument(
    chatId: number | string,
    fileBuffer: Buffer | Uint8Array,
    fileName: string,
    caption?: string,
    contentType = 'application/octet-stream'
  ): Promise<{ ok: boolean; result?: TelegramMessage; description?: string }> {
    try {
      const formData = new FormData();
      formData.append('chat_id', String(chatId));

      const blob = new Blob([fileBuffer as any], { type: contentType });
      formData.append('document', blob, fileName);

      if (caption) {
        formData.append('caption', caption);
        formData.append('parse_mode', 'Markdown');
      }

      const res = await fetch(`${BASE_URL}/sendDocument`, {
        method: 'POST',
        body: formData,
      });

      return await res.json();
    } catch (err: any) {
      console.error('[TelegramApi sendDocument Error]:', err);
      return { ok: false, description: err.message };
    }
  },

  /**
   * Set webhook URL for Telegram
   */
  async setWebhook(url: string): Promise<{ ok: boolean; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      return await res.json();
    } catch (err: any) {
      return { ok: false, description: err.message };
    }
  },

  /**
   * Delete existing webhook (required before switching to long-polling)
   */
  async deleteWebhook(): Promise<{ ok: boolean; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/deleteWebhook`);
      return await res.json();
    } catch (err: any) {
      return { ok: false, description: err.message };
    }
  },

  /**
   * Fetch updates via long polling
   */
  async getUpdates(
    offset = 0,
    limit = 100,
    timeout = 30
  ): Promise<{ ok: boolean; result?: TelegramUpdate[]; description?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/getUpdates?offset=${offset}&limit=${limit}&timeout=${timeout}`);
      return await res.json();
    } catch (err: any) {
      return { ok: false, description: err.message };
    }
  },
};
