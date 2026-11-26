import { NextRequest, NextResponse } from 'next/server';
import { handleTelegramUpdate } from '@/lib/telegram/handler';
import { TelegramApi } from '@/lib/telegram/telegram-api';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Launch processing in background so Telegram receives 200 OK immediately
    // preventing webhook timeout retries from duplicate submissions
    handleTelegramUpdate(body).catch((err) => {
      console.error('[Telegram Webhook Background Processing Error]:', err);
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('[Telegram Webhook Error]:', err);
    return NextResponse.json({ error: 'Failed to process update' }, { status: 500 });
  }
}

export async function GET() {
  const me = await TelegramApi.getMe();
  return NextResponse.json({
    status: 'online',
    service: 'ScanAble Telegram Bot Webhook Endpoint',
    bot: me.result?.username || 'WCAG_AUTOMATION_bot',
    verified: me.ok,
  });
}
