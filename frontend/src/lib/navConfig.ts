import {
  Activity,
  BadgeCheck,
  Building2,
  MessageSquareWarning,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  DollarSign,
  Heart,
  HandCoins,
  BarChart3,
  Settings,
  Table2,
  ClipboardList,
  Home as BankIcon,
  Landmark,
  ReceiptText,
  MessageCircle,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
};

export type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  children: NavItem[];
};

export type NavEntry = NavItem | NavGroup;

export function isNavGroup(entry: NavEntry): entry is NavGroup {
  return 'children' in entry;
}

/**
 * Sidebar, by what the team does:
 *   Dashboard
 *   This month ▸ Donation Collection · Gaza Handover · Sponsorship Approvals · Send Reminder
 *   Orphans    ▸ Orphans (data entry & Excel) · Orphan Table · Tasks · Organizations
 *   Donors     ▸ Sponsors · App Users · Complaints
 *   Reports    ▸ Monthly paid report · Donation Summary · Online Donation · Bank Details · Event Submissions
 *   Settings   ▸ Payment Accounts
 */
export const NAV_SECTION_TITLE = 'FOP Management';

/** The monthly cycle: invoices → money in → handed over in Gaza. */
export const MONTH_NAV: NavGroup = {
  id: 'this-month',
  label: 'This month',
  icon: CalendarDays,
  children: [
    { id: 'donation-collection', label: 'Donation Collection', to: '/fop/donation-collection', icon: ReceiptText },
    { id: 'gaza-handover', label: 'Gaza Handover', to: '/gaza/handover', icon: HandCoins },
    { id: 'app-approvals', label: 'Sponsorship Approvals', to: '/app/approvals', icon: BadgeCheck },
    { id: 'send-reminder', label: 'Send Reminder', to: '/fop/send-reminder', icon: MessageCircle },
  ],
};

export const ORPHANS_NAV: NavGroup = {
  id: 'orphans',
  label: 'Orphans',
  icon: Heart,
  children: [
    { id: 'profiles-orphans', label: 'Orphans (data entry)', to: '/organization/orphans', icon: Heart },
    { id: 'profiles-orphan-table', label: 'Orphan Table', to: '/organization/orphan-table', icon: Table2 },
    { id: 'profiles-tasks', label: 'Tasks', to: '/organization/tasks', icon: ClipboardList },
    { id: 'profiles-organizations', label: 'Organizations', to: '/organization/organizations', icon: Landmark },
  ],
};

export const DONORS_NAV: NavGroup = {
  id: 'donors',
  label: 'Donors',
  icon: Users,
  children: [
    { id: 'profiles-sponsors', label: 'Sponsors', to: '/fop/sponsors', icon: UserRound },
    { id: 'profiles-user', label: 'App Users & Gaza Team', to: '/organization/sponsors', icon: Users },
    { id: 'app-complaints', label: 'Complaints', to: '/app/complaints', icon: MessageSquareWarning },
  ],
};

export const REPORTS_NAV: NavGroup = {
  id: 'reports',
  label: 'Reports',
  icon: BarChart3,
  children: [
    { id: 'profiles-orphans-table', label: 'Monthly paid report', to: '/organization/kafalat', icon: ClipboardCheck },
    { id: 'donation-summary', label: 'Donation Summary', to: '/fop/donation-summary', icon: DollarSign },
    { id: 'online-donation', label: 'Online Donation', to: '/fop/online-donations', icon: CreditCard },
    { id: 'bank-details', label: 'Bank Details', to: '/fop/banks', icon: BankIcon },
    { id: 'event-submissions', label: 'Event Submissions', to: '/fop/events', icon: CalendarDays },
  ],
};

export const SETTINGS_NAV: NavGroup = {
  id: 'settings',
  label: 'Settings',
  icon: Settings,
  children: [{ id: 'app-payment-accounts', label: 'Payment Accounts', to: '/app/payment-accounts', icon: Building2 }],
};

/** Sidebar nav, top to bottom. */
export function getNavEntries(): NavEntry[] {
  return [
    { id: 'dashboard', label: 'Dashboard', to: '/', icon: Activity },
    MONTH_NAV,
    ORPHANS_NAV,
    DONORS_NAV,
    REPORTS_NAV,
    SETTINGS_NAV,
  ];
}

/** Flat list for search and legacy callers. */
export function getNavItems(): NavItem[] {
  const flat: NavItem[] = [];
  for (const entry of getNavEntries()) {
    if (isNavGroup(entry)) flat.push(...entry.children);
    else flat.push(entry);
  }
  return flat;
}

export function filterNavEntries(entries: NavEntry[], query: string): NavEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;

  const out: NavEntry[] = [];
  for (const entry of entries) {
    if (isNavGroup(entry)) {
      const groupMatch =
        entry.label.toLowerCase().includes(q) || entry.id.toLowerCase().includes(q);
      const matchedChildren = entry.children.filter((c) => c.label.toLowerCase().includes(q));
      if (groupMatch) out.push(entry);
      else if (matchedChildren.length > 0) out.push({ ...entry, children: matchedChildren });
    } else if (entry.label.toLowerCase().includes(q)) {
      out.push(entry);
    }
  }
  return out;
}

export function titleForPath(pathname: string): string {
  const staticTitles: Record<string, string> = {
    '/payments': 'Payments',
    '/profile': 'My Profile',
    '/profile/change-password': 'Change Password',
    '/chat': 'Chat',
    '/reports': 'Reports',
    '/organization/organizations': 'Organizations',
    '/organization/sponsors': 'App Users & Gaza Team',
    '/organization/orphans': 'Orphans',
    '/organization/students': 'Students',
    '/organization/kafalat': 'Monthly paid report',
    '/organization/orphan-table': 'Orphan Table',
    '/organization/tasks': 'Tasks',
    '/gaza/handover': 'Gaza Handover',
    '/fop/sponsors': 'Sponsors',
    '/fop/send-reminder': 'Send Reminder',
    '/fop/donation-summary': 'Donation Summary',
    '/fop/online-donations': 'Online Donation',
    '/fop/banks': 'Bank Details',
    '/fop/events': 'Event Submissions',
    '/app/approvals': 'Sponsorship Approvals',
    '/app/complaints': 'Complaints',
    '/app/payment-accounts': 'Payment Accounts',
  };
  if (staticTitles[pathname]) return staticTitles[pathname];

  if (pathname.startsWith('/organization/organizations/')) {
    return pathname.includes('/new') ? 'New organization' : 'Edit organization';
  }
  if (pathname.startsWith('/organization/sponsors/')) {
    return pathname.includes('/new') ? 'New app user' : 'Edit app user';
  }
  if (pathname.startsWith('/organization/orphans/')) {
    if (pathname.includes('/new')) return 'New orphan';
    return pathname.endsWith('/edit') ? 'Edit orphan' : 'Child profile';
  }
  if (pathname.startsWith('/organization/students/')) {
    if (pathname.includes('/new')) return 'New student';
    return pathname.endsWith('/edit') ? 'Edit student' : 'Student profile';
  }

  if (pathname.startsWith('/fop/sponsors/')) return 'Sponsor profile';

  const item = getNavItems().find((nav) => nav.to === pathname);
  if (item) return item.label;
  if (pathname.startsWith('/hub/')) {
    const slug = pathname.slice('/hub/'.length);
    return slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return 'Home';
}
