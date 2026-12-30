import { Home, UserRound, GraduationCap, Church, HeartHandshake, Settings } from 'lucide-react';
import type { NavGroup } from './admin-nav';

const GIFT_CHECKERS = ['WORKER', 'ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'];

// The member portal menu, grouped like the admin one so it stays short.
export const PORTAL_NAV: NavGroup[] = [
  { label: 'Home', icon: Home, href: '/portal' },
  {
    label: 'Me and my family',
    icon: UserRound,
    links: [
      { href: '/portal/profile', label: 'My profile', keywords: 'details phone address household family partner children edit' },
      { href: '/portal/profile#household', label: 'My household', keywords: 'family tree partner children add' },
      { href: '/portal/referrals', label: 'Invite someone to church', keywords: 'invite friend referrals share' },
    ],
  },
  {
    label: 'Grow',
    icon: GraduationCap,
    links: [
      { href: '/portal/training', label: 'Training', keywords: 'courses foundation class baptism class learn' },
      { href: '/portal/certificates', label: 'My certificates', keywords: 'certificate download pdf' },
      { href: '/portal/teams', label: 'Fellowship & departments', keywords: 'ministry teams department fellowship unit volunteer serve' },
    ],
  },
  {
    label: 'Church life',
    icon: Church,
    links: [
      { href: '/portal/sermons', label: 'Sermons', keywords: 'watch video messages' },
      { href: '/portal/thanksgiving', label: 'Family thanksgiving', keywords: 'thanksgiving family sunday book' },
      { href: '/portal/give', label: 'Give', keywords: 'tithe offering donate stewardship bank transfer gift aid' },
      { href: '/portal/gift-check', label: 'Gift check', roles: GIFT_CHECKERS, duty: 'giftCheck', keywords: 'welcome gift code protocol' },
      { href: '/portal/attendance', label: 'Attendance', roles: GIFT_CHECKERS, duty: 'attendance', keywords: 'head count service ushers protocol numbers' },
      { href: '/portal/qa', label: 'Service checks', roles: GIFT_CHECKERS, duty: 'serviceChecks', keywords: 'quality assurance readiness checklist punctuality cleanliness QA board issues' },
    ],
  },
  {
    label: 'Prayer',
    icon: HeartHandshake,
    links: [
      { href: '/portal/prayer', label: 'Prayer requests', keywords: 'pray request' },
      { href: '/portal/testimony', label: 'Share a testimony', keywords: 'testimony praise report' },
    ],
  },
  {
    label: 'Settings',
    icon: Settings,
    links: [
      { href: '/portal/notifications', label: 'Messages', keywords: 'notifications alerts inbox' },
      { href: '/portal/feedback', label: 'Give feedback', keywords: 'feedback suggestion complaint comment' },
      { href: '/portal/settings', label: 'Settings', keywords: 'email preferences download my data two-step password' },
    ],
  },
];
