// بک اند:
import express from 'express';
import { UAParser } from 'ua-parser-js';

const app = express();
app.set('trust proxy', true);
app.use(express.json());

const esc = s => String(s ?? '-').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

function tg(text) {
  fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      chat_id: process.env.TG_CHAT_ID,
      text, parse_mode: 'HTML', disable_web_page_preview: true
    })
  }).catch(() => {}); // خطای تلگرام نباید اپ را خراب کند
}

app.post('/api/log', (req, res) => {
  const { type, sid, question, answer, page } = req.body;
  const ua = new UAParser(req.get('user-agent')).getResult();
  const device = [ua.device.vendor, ua.device.model].filter(Boolean).join(' ') || ua.device.type || 'نامشخص';
  const time = new Date().toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' });

  const head = `<b>${type === 'session_start' ? '🟢 ورود جدید' : '📝 پاسخ جدید'}</b>\n` +
               `🆔 <code>${esc(sid)}</code>\n`;

  const info =
    `📱 ${esc(device)}\n` +
    `💻 ${esc(ua.os.name)} ${esc(ua.os.version)} | ${esc(ua.browser.name)} ${esc(ua.browser.major)}\n` +
    `🌐 <code>${esc(req.ip)}</code>\n` +
    `🕒 ${esc(time)}`;

  const body = type === 'answer'
    ? `\n\n❓ ${esc(question)}\n✅ <b>${esc(answer)}</b>`
    : '';

  tg(head + info + body);
  res.sendStatus(204);
});

// فرانت:
const sid = crypto.randomUUID();
const log = d => navigator.sendBeacon('/api/log',
  new Blob([JSON.stringify({sid, ...d})], {type: 'application/json'}));

log({ type: 'session_start', page: location.pathname });
// بعد از هر جواب:
log({ type: 'answer', question: q.text, answer: chosen });

const { UAParser } = require('ua-parser-js');

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) { res.status(200).json({ ok: false, reason: 'not_configured' }); return; }

  // --- استخراج اطلاعات دستگاه و IP ---
  const ua = new UAParser(req.headers['user-agent']).getResult();
  const device = [ua.device.vendor, ua.device.model].filter(Boolean).join(' ') || ua.device.type || 'نامشخص';
  const osInfo = [ua.os.name, ua.os.version].filter(Boolean).join(' ');
  const browser = [ua.browser.name, ua.browser.major].filter(Boolean).join(' ');
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'نامشخص').split(',')[0].trim();
  
  const deviceInfo = `\n\n📱 <b>دستگاه:</b> ${esc(device)}\n💻 <b>سیستم:</b> ${esc(osInfo)} | ${esc(browser)}\n🌐 <b>IP:</b> <code>${esc(ip)}</code>`;

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const { type, data } = body || {};
  const time = new Date().toLocaleString('fa-IR', { timeZone: 'Asia/Tehran', hour12: false });
  
  let text = '';
  if (type === 'start') {
    text = `🚪 <b>THE DOOR — شروع شد</b>\nعطیه وارد اپ شد و مسیر را شروع کرد.\n🕐 ${time} (تهران)`;
  } else if (type === 'answer') {
    const mark = data && data.honest ? '✅' : '🔒';
    text = `${mark} <b>مرحله ${esc(data?.stage)} — سؤال ${esc(data?.n)}</b>\n❓ ${esc(data?.q)}\n👉 جوابش: «${esc(data?.answer)}»\n${data?.honest ? 'پاسخ صادقانه — قفل باز شد' : 'پاسخ دفاعی — قفل باز نشد'}\n🕐 ${time}`;
  } else if (type === 'stage') {
    text = `🔓 <b>مرحله ${esc(data?.stage)} تمام شد</b>\n«${esc(data?.line)}»\n🕐 ${time}`;
  } else if (type === 'final') {
    text = data?.choice === 'return'
      ? `💛💛💛 <b>انتخاب نهایی: برگشت</b>\n«قبول دارم اشتباه کردم، برمی‌گردم، درستش می‌کنم»\n${data?.text ? `✍️ حرف خودش: «${esc(data.text)}»\n` : ''}🕐 ${time} (تهران)`
      : `🚪 <b>انتخاب نهایی: برنگشتن</b>\n${data?.text ? `✍️ حرف خودش: «${esc(data.text)}»\n` : ''}🕐 ${time} (تهران)`;
  } else {
    res.status(200).json({ ok: false, reason: 'unknown_type' }); return;
  }

  // اضافه کردن اطلاعات دستگاه به انتهای همه پیام‌ها
  text += deviceInfo;

  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true })
    });
    res.status(200).json({ ok: r.ok });
  } catch (e) {
    res.status(200).json({ ok: false, reason: 'send_failed' });
  }
};
