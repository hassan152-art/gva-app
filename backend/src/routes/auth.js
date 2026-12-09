import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query, queryOne } from '../db/index.js';
import { signToken, requireAuth, asyncRoute } from '../lib/auth.js';
import { userDto } from '../lib/dto.js';
import { createTicket } from '../services/donorApp.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistration({ fullName, email, phone, password }) {
  const errors = {};
  if (!fullName || fullName.trim().length < 2) errors.fullName = 'Enter your full name';
  if (!email || !EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!phone || phone.replace(/\D/g, '').length < 10) errors.phone = 'Enter a valid phone number';
  if (!password || password.length < 8 || !/\d/.test(password)) {
    errors.password = 'At least 8 characters, with a number';
  }
  return errors;
}

/** POST /auth/register */
router.post(
  '/register',
  asyncRoute(async (req, res) => {
    const { fullName, email, phone, password } = req.body || {};
    const errors = validateRegistration({ fullName, email, phone, password });
    if (Object.keys(errors).length) {
      return res.status(422).json({ error: 'Please check the details you entered', errors });
    }

    const normalised = email.trim().toLowerCase();
    const existing = await queryOne('SELECT id FROM users WHERE email = $1', [normalised]);
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const hash = await bcrypt.hash(password, 10);
    const row = await queryOne(
      `INSERT INTO users (full_name, email, phone, password_hash, role, avatar_initial)
       VALUES ($1,$2,$3,$4,'sponsor',$5) RETURNING *`,
      [fullName.trim(), normalised, phone.trim(), hash, fullName.trim().charAt(0).toUpperCase()]
    );

    res.status(201).json({ token: signToken(row), user: userDto(row) });
  })
);

/**
 * POST /auth/login { email, password, portal? }
 * portal: 'admin' = the admin website, which only the GVA team (admin) may use.
 * Donors and the Gaza team sign in to the mobile app instead.
 */
router.post(
  '/login',
  asyncRoute(async (req, res) => {
    const { email, password, portal } = req.body || {};
    if (!email || !password) {
      return res.status(422).json({ error: 'Email and password are required' });
    }
    const row = await queryOne('SELECT * FROM users WHERE email = $1', [String(email).trim().toLowerCase()]);
    // Same message for unknown email and wrong password — do not leak which.
    // Orphan logins only work with code + PIN (that route limits wrong attempts).
    if (!row || row.role === 'orphan' || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ error: 'Incorrect email or password' });
    }
    if (portal === 'admin' && row.role !== 'admin') {
      return res.status(403).json({
        error: 'This website is only for the GVA team. Donors, please sign in to the GVA mobile app.',
        code: 'not_admin',
      });
    }
    res.json({ token: signToken(row), user: userDto(row) });
  })
);

/**
 * POST /auth/forgot-password { email, whatsapp? }
 * There is no email service, so a forgotten password goes to the team as a complaint
 * ("Forgot password") in the portal; admin sets a new password in App Users and sends it
 * on WhatsApp. The answer is the same whether or not the email has an account.
 */
const forgotAsked = new Map(); // email -> time of the last request (one per hour)
router.post(
  '/forgot-password',
  asyncRoute(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const whatsapp = String(req.body?.whatsapp || '').replace(/[^\d+]/g, '').slice(0, 20);
    if (!EMAIL_RE.test(email)) return res.status(422).json({ error: 'Enter the email you signed up with' });
    const done = { ok: true, message: 'Thank you. If this email has an account, our team will send you a new password on WhatsApp soon.' };
    const last = forgotAsked.get(email);
    if (last && Date.now() - last < 60 * 60 * 1000) return res.json(done);
    forgotAsked.set(email, Date.now());

    const row = await queryOne("SELECT id, phone FROM users WHERE email = $1 AND role IN ('sponsor', 'gaza_team')", [email]);
    if (row) {
      const open = await queryOne(
        `SELECT 1 FROM support_tickets WHERE user_id = $1 AND subject = 'Forgot password' AND status NOT IN ('resolved', 'closed')`,
        [row.id],
      );
      if (!open) {
        const phone = whatsapp || row.phone || 'not given';
        await createTicket(
          row.id,
          {
            category: 'account',
            subject: 'Forgot password',
            message: `I forgot my password. Please set a new one and send it to my WhatsApp: ${phone}.\n\n(Admin: App Users → this person → Edit → Password → Make new password → Send on WhatsApp.)`,
          },
          null,
        );
      }
    }
    res.json(done);
  }),
);

/**
 * POST /auth/google { idToken } — "Continue with Google" in the app.
 * Google checks the token; the email then signs in to its account, or a new
 * donor account is made. Staff / orphan accounts must use their own sign-in.
 * GOOGLE_CLIENT_IDS = the Web client ID(s) from Google Cloud, comma separated.
 */
router.post(
  '/google',
  asyncRoute(async (req, res) => {
    const allowed = String(process.env.GOOGLE_CLIENT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.length) return res.status(503).json({ error: 'Google sign-in is not switched on yet. Please use your email.' });
    const idToken = String(req.body?.idToken || '');
    if (!idToken) return res.status(422).json({ error: 'Google sign-in failed. Please try again.' });

    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    const g = r.ok ? await r.json() : null;
    const verified = g && (g.email_verified === true || g.email_verified === 'true');
    if (!g || !allowed.includes(g.aud) || !verified || !EMAIL_RE.test(String(g.email || '')) || Number(g.exp) * 1000 < Date.now()) {
      return res.status(401).json({ error: 'Google sign-in failed. Please try again.' });
    }

    const email = String(g.email).trim().toLowerCase();
    let row = await queryOne('SELECT * FROM users WHERE email = $1', [email]);
    if (row && row.role !== 'sponsor') {
      return res.status(403).json({ error: 'This account cannot use Google sign-in. Please sign in with your password.' });
    }
    let created = false;
    if (!row) {
      const name = String(g.name || email.split('@')[0]).trim().slice(0, 120);
      // No password: a random one nobody knows (they can still use "Forgot password" later).
      const hash = await bcrypt.hash(`google:${crypto.randomUUID()}:${crypto.randomUUID()}`, 10);
      row = await queryOne(
        `INSERT INTO users (full_name, email, phone, password_hash, role, avatar_initial)
         VALUES ($1,$2,NULL,$3,'sponsor',$4) RETURNING *`,
        [name, email, hash, name.charAt(0).toUpperCase() || 'G'],
      );
      created = true;
    }
    res.status(created ? 201 : 200).json({ token: signToken(row), user: userDto(row), created });
  }),
);

/**
 * Orphan login: orphan code (OR740, "or 740") + the 6-digit PIN the admin gave.
 * Five wrong PINs for a code lock that code for 15 minutes.
 */
const pinFails = new Map(); // code -> { n, until }
const normCode = (c) => String(c || '').toUpperCase().replace(/[\s_-]+/g, '');

router.post(
  '/orphan-login',
  asyncRoute(async (req, res) => {
    const code = normCode(req.body?.code);
    const pin = String(req.body?.pin || '').replace(/\D/g, '');
    if (!code || pin.length < 4) return res.status(422).json({ error: 'Enter your orphan code and PIN' });
    const f = pinFails.get(code);
    if (f && f.until > Date.now()) {
      const mins = Math.ceil((f.until - Date.now()) / 60000);
      return res.status(429).json({ error: `Too many wrong PINs. Try again in ${mins} minute${mins === 1 ? '' : 's'}.` });
    }
    const row = await queryOne(
      `SELECT u.* FROM users u JOIN orphans o ON o.id = u.orphan_id
        WHERE u.role = 'orphan' AND upper(regexp_replace(o.code, '[\\s_-]+', '', 'g')) = $1`,
      [code],
    );
    if (!row || !(await bcrypt.compare(pin, row.password_hash))) {
      // Count again from zero once an earlier 15-minute lock has run out.
      const n = (f?.until && f.until <= Date.now() ? 0 : f?.n || 0) + 1;
      pinFails.set(code, { n, until: n >= 5 ? Date.now() + 15 * 60 * 1000 : 0 });
      return res.status(401).json({ error: 'Incorrect orphan code or PIN' });
    }
    pinFails.delete(code);
    res.json({ token: signToken(row), user: userDto(row) });
  }),
);

/** GET /auth/me */
router.get(
  '/me',
  requireAuth,
  asyncRoute(async (req, res) => {
    const row = await queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!row) return res.status(404).json({ error: 'Account not found' });
    res.json({ user: userDto(row) });
  })
);

/** POST /auth/change-password */
router.post(
  '/change-password',
  requireAuth,
  asyncRoute(async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(422).json({ error: 'Current and new password are required' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(422).json({ error: 'The new passwords do not match' });
    }
    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      return res.status(422).json({ error: 'At least 8 characters, with a number' });
    }

    const row = await queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!row) return res.status(404).json({ error: 'Account not found' });
    if (!(await bcrypt.compare(currentPassword, row.password_hash))) {
      return res.status(401).json({ error: 'Your current password is incorrect' });
    }
    if (await bcrypt.compare(newPassword, row.password_hash)) {
      return res.status(422).json({ error: 'Choose a password you have not used before' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
    res.json({ ok: true, message: 'Password updated' });
  })
);

/** POST /auth/forgot-password — acknowledged without revealing account existence. */
router.post(
  '/forgot-password',
  asyncRoute(async (req, res) => {
    const { email } = req.body || {};
    if (!email || !EMAIL_RE.test(String(email).trim())) {
      return res.status(422).json({ error: 'Enter a valid email address' });
    }
    // Deliberately uniform: no account enumeration. Email delivery is out of
    // scope for this build — wire a mail provider where this comment is.
    res.json({ ok: true, message: 'If that email is registered, a reset link is on its way.' });
  })
);

export default router;
