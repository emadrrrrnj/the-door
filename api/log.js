const { UAParser } = require('ua-parser-js');

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) { res.status(200).json({ ok: false, reason: 'not_configured' }); return; }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const { type, data } = body || {};
  const time = new Date().toLocaleString('fa-IR', { timeZone: 'Asia/Tehran', hour12: false });

  // --- استخراج اطلاعات دقیق دستگاه ---
  const uaString = req.headers['user-agent'] || '';
  const ua = new UAParser(uaString).getResult();
  
  // استفاده از Client Hints برای مرورگرهای مدرن (کروم، اج، اندروید)
  const chPlatform = req.headers['sec-ch-ua-platform']?.replace(/"/g, '');
  const chMobile = req.headers['sec-ch-ua-mobile'];
  
  let deviceStr = [ua.device.vendor, ua.device.model].filter(Boolean).join(' ');
  if (!deviceStr || deviceStr === 'undefined') {
    if (chMobile === '?1' || /Mobile|iP(hone|od|ad)/.test(uaString)) {
       deviceStr = chPlatform || ua.device.type || 'گوشی موبایل';
    } else {
       deviceStr = chPlatform || ua.device.type || 'کامپیوتر / نامشخص';
    }
  }

  const osName = chPlatform || ua.os.name || 'نامشخص';
  const osVersion = ua.os.version ? ` ${ua.os.version}` : '';
  const browser = `${ua.browser.name || 'نامشخص'} ${ua.browser.major || ''}`.trim();
  
  // IP
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'نامشخص').split(',')[0].trim();

  // اطلاعاتی که از سمت فرانت‌اند (HTML) می‌فرستیم (سایز صفحه و پلتفرم)
  const screen = data?.screen || 'نامشخص';
  const clientPlatform = data?.platform || 'نامشخص';

  const deviceInfo = `\n\n📱 <b>دستگاه:</b> ${esc(deviceStr)}`;
  const sysInfo = `\n💻 <b>سیستم:</b> ${esc(osName)}${esc(osVersion)} | ${esc(browser)}`;
  const screenInfo = `\n📐 <b>صفحه‌نمایش:</b> ${esc(screen)} (${esc(clientPlatform)})`;
  const ipInfo = `\n🌐 <b>IP:</b> <code>${esc(ip)}</code>`;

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
  text += deviceInfo + sysInfo + screenInfo + ipInfo;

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
