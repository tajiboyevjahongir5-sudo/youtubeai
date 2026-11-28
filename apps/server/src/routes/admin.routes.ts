import { Router, Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service';
import { youtubeService } from '../services/youtube.service';
import { telegramUserService } from '../services/telegram-user.service';
import crypto from 'crypto';

const router = Router();

// In-memory security stores
interface AttemptRecord {
  count: number;
  lockedUntil: number;
}
const ipAttempts = new Map<string, AttemptRecord>();
const activeSessions = new Map<string, { createdAt: number; expiresAt: number }>();
let pending2FA: { code: string; expiresAt: number; ip: string } | null = null;

// Helper: Get Client IP
const getClientIp = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown_ip';
};

// Helper: Send Telegram OTP
async function sendTelegramOtp(botToken: string, chatId: string, code: string, ip: string) {
  try {
    const text = `🚨 *Jpilot Admin Panel Kirish Tasdiqi*\n\nBir martalik xavfsizlik kodi: \`${code}\`\n\n🕒 Amal qilish muddati: 2 daqiqa\n🌐 IP: ${ip}\n\n⚠️ Agar bu siz bo'lmasangiz, darhol parolingizni o'zgartiring!`;
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'Markdown',
      }),
    });
  } catch (err) {
    console.error('Telegram OTP yuborishda xatolik:', err);
  }
}

// Session & Authentication Middleware
const requireAdminAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '') || (req.headers['x-admin-token'] as string) || (req.headers['x-admin-pin'] as string);

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Avtorizatsiya talab qilinadi. Kirish uchun avval tizimga kiring.',
    });
  }

  // Check if it's an active valid session token
  const session = activeSessions.get(token);
  if (session && session.expiresAt > Date.now()) {
    return next();
  }

  // Fallback for direct backend API calls (scripts/CI) only when ADMIN_PASSWORD is
  // explicitly configured. The default PIN never works as a bearer credential.
  const masterSecret = process.env.ADMIN_PASSWORD;
  if (masterSecret && masterSecret.length >= 8 && token.length === masterSecret.length &&
      crypto.timingSafeEqual(Buffer.from(token), Buffer.from(masterSecret))) {
    return next();
  }

  return res.status(401).json({
    success: false,
    error: 'Sessiya eskirgan yoki ruxsat etilmagan. Qaytadan kiring.',
  });
};

/**
 * STEP 1: Admin Login with Brute-Force Rate Limiting & Lockout
 */
router.post('/login', async (req: Request, res: Response) => {
  const { password, pin } = req.body;
  const attemptedKey = (password || pin || '').trim();
  const clientIp = getClientIp(req);
  const now = Date.now();

  // 1. Check if IP is currently locked out
  const attempt = ipAttempts.get(clientIp);
  if (attempt && attempt.lockedUntil > now) {
    const remainingMinutes = Math.ceil((attempt.lockedUntil - now) / (60 * 1000));
    return res.status(429).json({
      success: false,
      error: `🚫 XAVFSIZLIK: Juda ko'p noto'g'ri urinishlar! Kirish ${remainingMinutes} daqiqaga bloklandi.`,
    });
  }

  const settings = paymentService.getSettings();
  const validPassword = process.env.ADMIN_PASSWORD || settings.adminPin || '7777';

  // 2. Validate password
  // Only the configured admin password is accepted (no hidden universal PIN).
  if (!attemptedKey || attemptedKey !== validPassword) {
    const currentAttempts = (attempt?.count || 0) + 1;
    if (currentAttempts >= 5) {
      // Lockout for 15 minutes
      ipAttempts.set(clientIp, { count: currentAttempts, lockedUntil: now + 15 * 60 * 1000 });
      return res.status(429).json({
        success: false,
        error: '🚫 XAVFSIZLIK: 5 marta noto\'g\'ri parol kiritildi. Tizim 15 daqiqaga bloklandi.',
      });
    } else {
      ipAttempts.set(clientIp, { count: currentAttempts, lockedUntil: 0 });
      const left = 5 - currentAttempts;
      return res.status(401).json({
        success: false,
        error: `Parol noto'g'ri. Qolgan urinishlar: ${left} ta.`,
      });
    }
  }

  // Reset failed attempts on correct password
  ipAttempts.delete(clientIp);

  // 3. Check if Telegram 2FA is configured
  if (settings.tgBotToken && settings.tgAdminChatId) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    pending2FA = {
      code: otp,
      expiresAt: now + 2 * 60 * 1000, // 2 minutes
      ip: clientIp,
    };

    console.log(`🔐 [2FA] Telegram orqali kirish kodi yuborilmoqda (${otp})...`);
    await sendTelegramOtp(settings.tgBotToken, settings.tgAdminChatId, otp, clientIp);

    return res.json({
      success: true,
      requires2FA: true,
      message: 'Telegram hisobingizga 6 xonali tasdiqlash kodi yuborildi.',
    });
  }

  // 4. If no Telegram configured yet, issue secure session token directly
  const sessionToken = 'admin_sess_' + crypto.randomBytes(32).toString('hex');
  activeSessions.set(sessionToken, {
    createdAt: now,
    expiresAt: now + 12 * 60 * 60 * 1000, // 12 hours
  });

  return res.json({
    success: true,
    requires2FA: false,
    sessionToken,
    message: 'Muvaffaqiyatli kirdingiz.',
  });
});

/**
 * STEP 2: Verify Telegram 2FA Code
 */
router.post('/verify-2fa', (req: Request, res: Response) => {
  const { code } = req.body;
  const clientIp = getClientIp(req);
  const now = Date.now();

  if (!pending2FA || pending2FA.expiresAt < now) {
    return res.status(400).json({
      success: false,
      error: 'Tasdiqlash kodi muddati o\'tgan. Iltimos, qaytadan kiring.',
    });
  }

  if (pending2FA.code !== (code || '').trim()) {
    return res.status(401).json({
      success: false,
      error: 'Telegram kodi noto\'g\'ri kiritildi.',
    });
  }

  // 2FA Verified! Clear pending code and issue session token
  pending2FA = null;
  const sessionToken = 'admin_sess_' + crypto.randomBytes(32).toString('hex');
  activeSessions.set(sessionToken, {
    createdAt: now,
    expiresAt: now + 12 * 60 * 60 * 1000, // 12 hours
  });

  return res.json({
    success: true,
    sessionToken,
    message: '2FA muvaffaqiyatli tasdiqlandi!',
  });
});

// All routes below require valid session token or master secret
router.use(requireAdminAuth);

/**
 * Get all users with Gmail and channel info
 */
router.get('/users', (req: Request, res: Response) => {
  try {
    const users = paymentService.getAllUsersWithDetails();
    res.json({ success: true, users });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get detailed YouTube channel info for a specific workspace
 */
router.get('/users/:workspaceId/channel', async (req: Request, res: Response) => {
  try {
    const { workspaceId } = req.params;
    let channel = youtubeService.loadChannelInfo(workspaceId);
    
    if (!channel && youtubeService.isAuthenticated(workspaceId)) {
      try {
        channel = await youtubeService.getChannelInfo(workspaceId);
      } catch (e) {}
    }

    if (!channel) {
      return res.json({
        success: false,
        message: 'Bu foydalanuvchi hali YouTube kanalini ulamagan.',
        channel: null,
      });
    }

    res.json({
      success: true,
      channel: {
        id: channel.id,
        title: channel.snippet?.title || 'Noma\'lum',
        description: channel.snippet?.description || '',
        customUrl: channel.snippet?.customUrl || '',
        publishedAt: channel.snippet?.publishedAt || '',
        thumbnailUrl: channel.snippet?.thumbnails?.high?.url || channel.snippet?.thumbnails?.default?.url || '',
        subscriberCount: channel.statistics?.subscriberCount || 0,
        viewCount: channel.statistics?.viewCount || 0,
        videoCount: channel.statistics?.videoCount || 0,
        hiddenSubscriberCount: channel.statistics?.hiddenSubscriberCount || false,
        youtubeUrl: channel.snippet?.customUrl ? `https://youtube.com/${channel.snippet.customUrl}` : `https://youtube.com/channel/${channel.id}`,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Manually activate or extend subscription (+30 days or custom)
 */
router.post('/users/:workspaceId/activate', (req: Request, res: Response) => {
  try {
    const { workspaceId } = req.params;
    const days = Number(req.body.days) || 30;
    const sub = paymentService.activateSubscription(workspaceId, days);
    res.json({
      success: true,
      message: `Workspace [${workspaceId}] uchun obuna ${days} kunga faollashtirildi!`,
      subscription: sub,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Multi-Card Pool Management
 */
router.get('/cards', (req: Request, res: Response) => {
  const data = paymentService.getCardsWithStats();
  res.json({ success: true, ...data });
});

router.post('/cards', (req: Request, res: Response) => {
  try {
    const { cardNumber, cardHolder, dailyLimit, bankName } = req.body;
    if (!cardNumber || !cardHolder) {
      return res.status(400).json({ success: false, error: 'Karta raqami va egasining ismi kiritilishi shart.' });
    }
    const card = paymentService.addCard({
      cardNumber,
      cardHolder,
      dailyLimit: Number(dailyLimit) || 40,
      bankName,
    });
    res.json({ success: true, card, message: 'Yangi karta qo\'shildi!' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/cards/:id', (req: Request, res: Response) => {
  try {
    const updated = paymentService.updateCard(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Karta topilmadi' });
    }
    res.json({ success: true, card: updated, message: 'Karta ma\'lumotlari yangilandi!' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/cards/:id', (req: Request, res: Response) => {
  try {
    const success = paymentService.deleteCard(req.params.id);
    res.json({ success, message: 'Karta o\'chirildi!' });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * Get admin card and Telegram settings
 */
router.get('/settings', (req: Request, res: Response) => {
  const settings = paymentService.getSettings();
  res.json({ success: true, settings });
});

/**
 * Update admin card and Telegram settings
 */
router.post('/settings', (req: Request, res: Response) => {
  try {
    const updated = paymentService.saveSettings(req.body);
    res.json({ success: true, settings: updated, message: 'Sozlamalar saqlandi!' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});



/**
 * Get all payment invoices (pending & paid)
 */
router.get('/invoices', (req: Request, res: Response) => {
  const invoices = paymentService.getAllInvoices();
  res.json({ success: true, invoices });
});

/**
 * Simulate CardXabar / HumoCard notification parsing
 */
router.post('/simulate-notification', (req: Request, res: Response) => {
  const { text } = req.body;
  const result = paymentService.parseAndProcessNotification(text);
  res.json(result);
});

/**
 * Telegram Bot Webhook handler for CardXabar / HumoCard SMS messages
 */
router.post('/telegram/webhook', (req: Request, res: Response) => {
  try {
    const update = req.body;
    const message = update?.message?.text || update?.channel_post?.text;

    if (message) {
      console.log('📩 Telegram webhook orqali xabar keldi:', message);
      const result = paymentService.parseAndProcessNotification(message);
      return res.json({ ok: true, result });
    }

    res.json({ ok: true, ignored: true });
  } catch (error: any) {
    console.error('Telegram webhook error:', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/**
 * TELEGRAM USER ACCOUNT (USERBOT) ROUTES FOR CARDXABAR & HUMOCARD
 */

// Get live status of Telegram user account connection
router.get('/telegram-user/status', (req: Request, res: Response) => {
  const status = telegramUserService.getStatus();
  res.json({ success: true, ...status });
});

// Step 1: Send Telegram code to phone number (+998...)
router.post('/telegram-user/send-code', async (req: Request, res: Response) => {
  try {
    const { phoneNumber, apiId, apiHash } = req.body;
    if (!phoneNumber) {
      return res.status(400).json({ success: false, error: 'Telefon raqam kiritilishi shart (masalan: +998901234567).' });
    }
    const result = await telegramUserService.sendLoginCode(phoneNumber, apiId ? Number(apiId) : undefined, apiHash);
    res.json(result);
  } catch (error: any) {
    console.error('Send Telegram code error:', error);
    res.status(500).json({ success: false, error: error.message || 'Telegramga kod yuborishda xatolik' });
  }
});

// Step 2: Sign in with the code received in Telegram
router.post('/telegram-user/sign-in', async (req: Request, res: Response) => {
  try {
    const { code, password } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, error: 'Telegram kodi kiritilishi shart.' });
    }
    const result = await telegramUserService.signInWithCode(code, password);
    res.json(result);
  } catch (error: any) {
    console.error('Sign in with code error:', error);
    res.status(500).json({ success: false, error: error.message || 'Kodni tasdiqlashda xatolik' });
  }
});

// Step 2b: Connect directly with StringSession
router.post('/telegram-user/connect-session', async (req: Request, res: Response) => {
  try {
    const { sessionString, apiId, apiHash } = req.body;
    if (!sessionString) {
      return res.status(400).json({ success: false, error: 'Sessiya matni (StringSession) kiritilmadi.' });
    }
    const result = await telegramUserService.connectWithStringSession(sessionString, apiId ? Number(apiId) : undefined, apiHash);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Sessiya orqali ulanishda xatolik' });
  }
});

// Disconnect Telegram user account
router.post('/telegram-user/disconnect', async (req: Request, res: Response) => {
  const result = await telegramUserService.disconnect();
  res.json(result);
});

// Clear telegram logs
router.post('/telegram-user/clear-logs', (req: Request, res: Response) => {
  const result = telegramUserService.clearLogs();
  res.json(result);
});

// Cleanup test and unnecessary data
router.post('/cleanup-test-data', (req: Request, res: Response) => {
  const result = paymentService.cleanupUnnecessaryData();
  res.json(result);
});

/**
 * CRITICAL SECURITY: Purge leaked YouTube tokens/channels from ALL non-owner workspaces.
 * The old fallback bug had copied the owner's channel data to stranger workspaces.
 * This endpoint removes those leaked files so strangers can no longer see/control the owner's channel.
 */
router.post('/purge-leaked-channels', (req: Request, res: Response) => {
  try {
    const OWNER_WORKSPACE_ID = 'ws_j7ktjxw0';
    const dataDir = process.env.DATA_PATH || require('path').resolve(process.cwd(), 'data');
    const tokensDir = require('path').join(dataDir, 'tokens');
    const channelsDir = require('path').join(dataDir, 'channels');
    const fs = require('fs');

    const purged: string[] = [];

    // Purge leaked token files for non-owner workspaces
    if (fs.existsSync(tokensDir)) {
      for (const file of fs.readdirSync(tokensDir)) {
        if (!file.endsWith('.json')) continue;
        const wsId = file.replace('.json', '');
        if (wsId === OWNER_WORKSPACE_ID) continue; // Keep owner's tokens
        
        // Check if this workspace's token references the owner's refresh token
        try {
          const tokenData = JSON.parse(fs.readFileSync(require('path').join(tokensDir, file), 'utf-8'));
          // If this token was saved from fallback (same refresh_token as owner), purge it
          const ownerTokenPath = require('path').join(tokensDir, `${OWNER_WORKSPACE_ID}.json`);
          if (fs.existsSync(ownerTokenPath)) {
            const ownerToken = JSON.parse(fs.readFileSync(ownerTokenPath, 'utf-8'));
            if (tokenData.refresh_token && tokenData.refresh_token === ownerToken.refresh_token) {
              fs.unlinkSync(require('path').join(tokensDir, file));
              purged.push(`token:${wsId}`);
              console.log(`🗑️ [SECURITY] Purged leaked token file for workspace: ${wsId}`);
            }
          }
        } catch (e) {}
      }
    }

    // Purge leaked channel files for non-owner workspaces
    if (fs.existsSync(channelsDir)) {
      for (const file of fs.readdirSync(channelsDir)) {
        if (!file.endsWith('.json')) continue;
        const wsId = file.replace('.json', '');
        if (wsId === OWNER_WORKSPACE_ID) continue; // Keep owner's channel

        try {
          const channelData = JSON.parse(fs.readFileSync(require('path').join(channelsDir, file), 'utf-8'));
          // If this channel data matches the owner's channel ID, it's leaked
          const ownerChannelPath = require('path').join(channelsDir, `${OWNER_WORKSPACE_ID}.json`);
          if (fs.existsSync(ownerChannelPath)) {
            const ownerChannel = JSON.parse(fs.readFileSync(ownerChannelPath, 'utf-8'));
            if (channelData.id && channelData.id === ownerChannel.id) {
              fs.unlinkSync(require('path').join(channelsDir, file));
              purged.push(`channel:${wsId}`);
              console.log(`🗑️ [SECURITY] Purged leaked channel file for workspace: ${wsId}`);
            }
          }
        } catch (e) {}
      }
    }

    // Also remove legacy fallback files to prevent future leaks
    const legacyToken = require('path').join(dataDir, 'youtube_token.json');
    const legacyChannel = require('path').join(dataDir, 'youtube_channel.json');
    if (fs.existsSync(legacyToken)) {
      fs.unlinkSync(legacyToken);
      purged.push('legacy:youtube_token.json');
    }
    if (fs.existsSync(legacyChannel)) {
      fs.unlinkSync(legacyChannel);
      purged.push('legacy:youtube_channel.json');
    }

    res.json({
      success: true,
      purgedCount: purged.length,
      purgedItems: purged,
      message: purged.length > 0
        ? `${purged.length} ta leaked fayl muvaffaqiyatli o'chirildi! Sizning kanalingiz endi faqat ${OWNER_WORKSPACE_ID} workspace'da ko'rinadi.`
        : 'Hech qanday leaked fayl topilmadi — tizim toza.',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Force disconnect a specific workspace's YouTube channel (admin only)
 */
router.post('/users/:workspaceId/disconnect-youtube', (req: Request, res: Response) => {
  try {
    const { workspaceId } = req.params;
    youtubeService.clearTokens(workspaceId);
    res.json({
      success: true,
      message: `${workspaceId} uchun YouTube kanal ulanishi uzildi va tokenlar o'chirildi.`
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

