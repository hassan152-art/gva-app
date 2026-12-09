/**
 * GVA helper chatbot (Help tab in the app).
 *
 * Simple and free: it matches the question (English or Roman Urdu words) to a topic and answers
 * from the app's own rules. When the person is signed in it also uses their own data
 * (balance, months due, requests waiting, money handed over). When it cannot help it offers
 * a complaint, which goes to the team in the portal.
 *
 * Reply: { reply, chips: [question…], actions: [{ label, to, needsSignIn? }] }
 */
import { query, queryOne } from '../db/index.js';
import { KAFALAT } from './kafalat.js';
import { activePaymentAccount, donorOverview } from './donorApp.js';

const pkr = (n) => `PKR ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;

const MENU = ['How do I sponsor a child?', 'How do I pay?', 'Is my payment approved?', 'Did my money reach the child?', 'Talk to the team'];

/** Topic → words that point to it. Checked in this order; the first match wins. */
const TOPICS = [
  ['human', ['human', 'person', 'complaint', 'complain', 'shikayat', 'shikayet', 'call me', 'admin', 'baat', 'insaan', 'agent', 'talk']],
  ['status', ['approve', 'approved', 'pending', 'status', 'request', 'slip', 'reject', 'check', 'manzoor', 'verify']],
  ['reach', ['reach', 'received', 'receive', 'handover', 'hand over', 'proof', 'photo', 'pohncha', 'pohanch', 'mila', 'mil gaya', 'gaza team', 'deliver']],
  ['balance', ['balance', 'due', 'unpaid', 'baqaya', 'baki', 'owe', 'arrear', 'how many months', 'kitne mahine', 'remaining']],
  ['pay', ['pay', 'payment', 'bank', 'account', 'iban', 'transfer', 'jama', 'paise', 'paisay', 'deposit', 'jazzcash', 'easypaisa', 'send money']],
  ['amount', ['how much', 'amount', 'monthly', 'kitna', 'kitne', 'cost', 'price', 'fee', '30000', '30,000']],
  ['sponsor', ['sponsor', 'adopt', 'kafalat', 'kafala', 'child', 'children', 'orphan', 'bacha', 'bachay', 'bachi', 'yateem']],
  ['pin', ['pin', 'guardian', 'orphan code', 'code', 'login', 'sign in', 'password', 'forgot', 'bhool']],
  ['greeting', ['hi', 'hello', 'hey', 'salam', 'assalam', 'aoa', 'slam', 'good morning']],
  ['thanks', ['thank', 'thanks', 'shukriya', 'jazak', 'ok', 'okay', 'great', 'theek']],
];

function topicOf(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^\p{L}\p{N},\s]/gu, ' ').replace(/\s+/g, ' ')} `;
  for (const [topic, words] of TOPICS) {
    if (words.some((w) => (w.length <= 3 ? t.includes(` ${w} `) : t.includes(w)))) return topic;
  }
  return null;
}

async function userOf(userId) {
  if (!userId) return null;
  return queryOne('SELECT id, full_name, role, sponsor_code, orphan_id FROM users WHERE id = $1', [userId]);
}

const firstName = (u) => String(u?.full_name || '').split(' ')[0] || '';

export async function helpReply({ message, userId = null }) {
  const u = await userOf(userId);
  const topic = topicOf(message);
  const signIn = { label: 'Sign in', to: '/sign-in' };
  const complaint = { label: 'Make a complaint', to: '/tickets/new', needsSignIn: true };

  switch (topic) {
    case 'greeting':
      return {
        reply: `Assalam o Alaikum${u ? ` ${firstName(u)}` : ''}! I'm the GVA helper. Ask me about sponsoring a child, paying, or your payments — or pick a question below.`,
        chips: MENU,
      };

    case 'thanks':
      return { reply: 'You are welcome! Anything else I can help with?', chips: MENU };

    case 'sponsor':
      return {
        reply:
          `Sponsoring a child is simple:\n1. Open the Children tab and pick a child.\n2. Tap “Sponsor now” and pay the monthly kafalat of ${pkr(KAFALAT.monthlyPkr)} to our bank account.\n3. Upload the payment slip.\n\nOur team checks the slip, then the child appears under your children and you can follow every month.`,
        chips: ['How do I pay?', 'How much is it?', 'Did my money reach the child?'],
        actions: [{ label: 'See children', to: '/orphans/all' }],
      };

    case 'amount':
      return {
        reply: `The monthly kafalat is ${pkr(KAFALAT.monthlyPkr)} per child. It covers food, schooling and care. You can pay one month or several months at once.`,
        chips: ['How do I pay?', 'How do I sponsor a child?'],
      };

    case 'pay': {
      const a = await activePaymentAccount();
      const bank = a
        ? `\n\nPay into:\n${[a.bankName || a.label, `Title: ${a.accountTitle}`, `Account: ${a.accountNumber}`, a.iban ? `IBAN: ${a.iban}` : null].filter(Boolean).join('\n')}`
        : '';
      return {
        reply: `Send the money to our bank account, then upload a photo or screenshot of the slip in the app (Donations → Pay now). If you pay more than one month, the extra first pays older unpaid months, then the next months.${bank}`,
        chips: ['Is my payment approved?', 'How many months do I owe?'],
        actions: [u?.role === 'sponsor' ? { label: 'Pay now', to: '/give?kind=payment' } : { label: 'See children', to: '/orphans/all' }],
      };
    }

    case 'status': {
      if (!u) return { reply: 'Please sign in so I can check your payment slips.', chips: MENU, actions: [signIn] };
      const rows = await query(
        `SELECT kind, status, amount_pkr, created_at, admin_note FROM donor_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 3`,
        [u.id],
      );
      if (!rows.length) {
        return { reply: 'You have not sent any payment slip yet. Use Donations → Pay now, or sponsor a child from the Children tab.', chips: MENU };
      }
      const label = { pending: 'waiting for our team to check', approved: 'approved ✔', rejected: 'not approved' };
      const lines = rows.map((r) => {
        const d = new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
        const note = r.status === 'rejected' && r.admin_note ? ` — “${r.admin_note}”` : '';
        return `• ${d}: ${pkr(r.amount_pkr)} (${r.kind === 'sponsorship' ? 'new sponsorship' : 'monthly payment'}) — ${label[r.status] || r.status}${note}`;
      });
      const waiting = rows.some((r) => r.status === 'pending');
      return {
        reply: `Your latest slips:\n${lines.join('\n')}${waiting ? '\n\nOur team usually checks slips within 1–2 working days.' : ''}`,
        chips: ['How many months do I owe?', 'Talk to the team'],
        actions: [{ label: 'My requests', to: '/requests' }],
      };
    }

    case 'balance': {
      if (!u) return { reply: 'Please sign in so I can see your months and balance.', chips: MENU, actions: [signIn] };
      if (u.role !== 'sponsor') break;
      const o = await donorOverview(u.id);
      if (!o.sponsorCode) {
        return { reply: 'You are not sponsoring a child yet, so nothing is due.', chips: ['How do I sponsor a child?'], actions: [{ label: 'See children', to: '/orphans/all' }] };
      }
      const due = o.children.filter((c) => c.monthsPending > 0);
      const lines = due.map((c) => `• ${c.name} (${c.code}): ${c.monthsPending} month${c.monthsPending === 1 ? '' : 's'} — ${pkr(c.balancePkr)}`);
      return {
        reply: o.totals?.balancePkr
          ? `You owe ${pkr(o.totals.balancePkr)} in total:\n${lines.join('\n')}`
          : `Nothing is due — all your months are paid. JazakAllah! You have given ${pkr(o.totals?.paidPkr)} so far.`,
        chips: ['How do I pay?', 'Did my money reach the child?'],
        actions: o.totals?.balancePkr ? [{ label: 'Pay now', to: '/give?kind=payment' }] : [],
      };
    }

    case 'reach': {
      const how =
        'After your payment is approved, our Gaza team hands the money to the child’s family and uploads a photo as proof. The month then shows “Received” with the photo.';
      if (!u) return { reply: how, chips: MENU };
      if (u.role === 'orphan') {
        return {
          reply: 'Open “My months”:\n• Received — the team handed it over (with photo)\n• On the way — your sponsor paid, the team will hand it over soon\n• Not paid yet — your sponsor has not paid this month',
          chips: ['Talk to the team'],
          actions: [{ label: 'My months', to: '/my-payments' }],
        };
      }
      if (!u.sponsor_code) return { reply: how, chips: MENU };
      const rows = await query(
        `SELECT o.code, coalesce(o.name_en, o.name_ar, o.code) AS name, max(d.year * 12 + d.month - 1) AS last
           FROM orphans o LEFT JOIN orphan_disbursements d ON d.orphan_id = o.id
          WHERE o.roster_sponsor_code = $1 GROUP BY o.id ORDER BY o.code`,
        [u.sponsor_code],
      );
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const lines = rows.map((r) =>
        r.last == null ? `• ${r.name} (${r.code}): no hand-over photo yet` : `• ${r.name} (${r.code}): last handed over ${months[r.last % 12]} ${Math.floor(r.last / 12)}`,
      );
      return {
        reply: `${how}${lines.length ? `\n\nYour children:\n${lines.join('\n')}` : ''}`,
        chips: ['How many months do I owe?', 'Talk to the team'],
        actions: [{ label: 'My donations', to: '/donations' }, complaint],
      };
    }

    case 'pin':
      return {
        reply:
          'Donors sign in with email and password (or Google).\n\nChildren and guardians sign in with the orphan code (like OR575) and a 6-digit PIN. The PIN is sent by our team on WhatsApp.\n\nForgot your password? Tap “Forgot password?” on the sign-in screen — our team will send you a new one on WhatsApp. Lost the PIN? Ask the team.',
        chips: ['Talk to the team'],
        actions: [u ? complaint : { label: 'Forgot password', to: '/forgot-password' }],
      };

    case 'human':
      return {
        reply: u
          ? 'Tell our team about it in a complaint — they reply in the app, usually within 1–2 working days.'
          : 'Please sign in first, then make a complaint — our team replies in the app.',
        chips: MENU,
        actions: [u ? complaint : signIn],
      };

    default:
      break;
  }
  return {
    reply: "Sorry, I didn't understand that. Try one of these questions, or tell our team in a complaint.",
    chips: MENU,
    actions: [u ? complaint : signIn],
  };
}

export const HELP_MENU = MENU;
