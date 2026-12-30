import type { LucideIcon } from 'lucide-react';
import { church } from '@churchos/church-config';
import {
  LayoutDashboard,
  Users,
  HeartHandshake,
  GraduationCap,
  CalendarDays,
  HandCoins,
  Settings,
} from 'lucide-react';

export interface NavLink {
  href: string;
  label: string;
  roles?: string[];
  // Extra words people might type into search to find this page.
  keywords?: string;
  // Label comes from the church's Ministry names (Admin > Settings).
  nameKey?: 'fellowship' | 'department' | 'community';
  // Only shown to people with this duty (from /me/duties), e.g. Ushers for attendance.
  duty?: 'attendance' | 'serviceChecks' | 'giftCheck';
}

export interface NavGroup {
  label: string;
  icon: LucideIcon;
  href?: string; // a group with no children is a plain link
  links?: NavLink[];
  roles?: string[];
}

const FINANCE = ['FINANCE_ADMIN', 'SUPER_ADMIN'];
const PASTORS = ['SUPER_ADMIN'];
// Pastoral care and reports: Super Admins only where the church asks (church-config superAdminsOnly).
const PASTORAL_CARE = church.superAdminsOnly?.pastoralCare ? PASTORS : undefined;
const REPORTS = church.superAdminsOnly?.reports ? PASTORS : undefined;

// The admin menu, grouped so the list stays short. Each group opens to show
// its pages. The same list feeds the search box.
export const ADMIN_NAV: NavGroup[] = [
  { label: 'Dashboard', icon: LayoutDashboard, href: '/admin' },
  {
    label: 'People',
    icon: Users,
    links: [
      { href: '/admin/people', label: 'All people', keywords: 'members contacts directory search person' },
      { href: '/admin/people?pastoralStatus=NEW', label: 'New members', keywords: 'first timers visitors newcomers' },
      { href: '/admin/people/new', label: 'Add a person', keywords: 'create contact new member add' },
      { href: '/admin/families', label: 'Families', keywords: 'households children' },
      { href: '/admin/families/new', label: 'Add a family', keywords: 'create household' },
      { href: '/admin/vulnerable', label: 'Vulnerable', roles: PASTORS, keywords: 'safeguarding care' },
      { href: '/admin/gifts', label: 'Gift check', keywords: 'welcome gift code' },
      { href: '/admin/referrals', label: 'Invitations', keywords: 'invite friends referrals' },
    ],
  },
  {
    label: 'Pastoral care',
    icon: HeartHandshake,
    roles: PASTORAL_CARE,
    links: [
      { href: '/admin/assistant', label: "Pastor's Assistant", keywords: 'whatsapp ai agent inbox chat receptionist handover' },
      { href: '/admin/prayer', label: 'Prayer requests', keywords: 'pray' },
      { href: '/admin/appointments', label: 'Appointments', keywords: 'book meeting pastor availability times' },
      { href: '/admin/testimonies', label: 'Testimonies', keywords: 'testimony praise report' },
      { href: '/admin/feedback', label: 'Feedback', keywords: 'suggestions complaints' },
    ],
  },
  {
    label: 'Growth',
    icon: GraduationCap,
    links: [
      { href: '/admin/training', label: 'Training', keywords: 'courses foundation class baptism class invite' },
      { href: '/admin/certificates', label: 'Certificates', keywords: 'approve certificate' },
      { href: '/admin/departments', label: 'Department', nameKey: 'department', keywords: 'ministry team departments head of department hod unit leader minister in charge' },
      { href: '/admin/fellowships', label: 'Fellowship', nameKey: 'fellowship', keywords: 'ministry team fellowships men women youth head minister in charge' },
      { href: '/admin/community-outreach', label: 'Community Outreach', nameKey: 'community', keywords: 'ministry team community outreach coordinator minister in charge' },
    ],
  },
  {
    label: 'Church life',
    icon: CalendarDays,
    links: [
      { href: '/admin/events', label: 'Events', keywords: 'calendar services revival clean carlisle' },
      { href: '/admin/sermons', label: 'Sermons', keywords: 'youtube video watch' },
      { href: '/portal/attendance', label: 'Attendance', keywords: 'head count service ushers protocol numbers weekly' },
      { href: '/admin/thanksgiving', label: 'Family thanksgiving', keywords: 'thanksgiving family sunday january february march list' },
      { href: '/admin/communications', label: 'Messages', keywords: 'communications email sms broadcast announcement send' },
    ],
  },
  {
    label: 'Finance',
    icon: HandCoins,
    roles: FINANCE,
    links: [{ href: '/admin/giving', label: 'Giving', roles: FINANCE, keywords: 'donations tithe offering gift aid stewardship' }],
  },
  {
    label: 'Admin',
    icon: Settings,
    links: [
      { href: '/admin/reports', label: 'Reports', roles: REPORTS, keywords: 'gone quiet attendance activity statistics' },
      { href: '/admin/settings', label: 'Settings', keywords: 'bank details church address configuration' },
    ],
  },
];

export const allowed = (roles: string[] | undefined, mine: readonly string[] | undefined) => !roles || roles.some((r) => mine?.includes(r));
