import {
  Bell,
  BookOpen,
  Clock,
  Eye,
  GalleryHorizontal,
  Hammer,
  HandCoins,
  History,
  House,
  IdCard,
  Images,
  Landmark,
  LayoutDashboard,
  Megaphone,
  MoonStar,
  Settings,
  Store,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon
} from 'lucide-react';
import { can, SECTIONS, type Access, type Section } from '@/features/auth/permissions';

type AdminLink = { href: string; icon: LucideIcon; key: string; isAllowed: (access: Access) => boolean };

const seen = (...sections: Section[]) => (access: Access) => sections.some((section) => can(access, section, 'view'));

export const adminLinks: AdminLink[] = [
  { href: '/admin', icon: LayoutDashboard, key: 'dashboard', isAllowed: () => true },
  { href: '/admin/prayer-times', icon: Clock, key: 'prayerTimes', isAllowed: seen('prayer-times') },
  { href: '/admin/income-records', icon: TrendingUp, key: 'incomeRecords', isAllowed: seen('income-records') },
  { href: '/admin/expense-records', icon: TrendingDown, key: 'expenseRecords', isAllowed: seen('expense-records') },
  { href: '/admin/madrasa-records', icon: BookOpen, key: 'madrasaRecords', isAllowed: seen('madrasa-records') },
  { href: '/admin/mosque-bedding', icon: Landmark, key: 'mosqueBedding', isAllowed: seen('mosque-bedding') },
  { href: '/admin/staff-records', icon: IdCard, key: 'staffRecords', isAllowed: seen('staff-records') },
  { href: '/admin/shop-records', icon: Store, key: 'shopRecords', isAllowed: seen('shop-records') },
  { href: '/admin/donations', icon: HandCoins, key: 'donations', isAllowed: seen('donations') },
  { href: '/admin/ramadan', icon: MoonStar, key: 'ramadan', isAllowed: seen('ramadan-donations', 'ramadan-expenses', 'fitrah-records') },
  { href: '/admin/projects', icon: Hammer, key: 'projects', isAllowed: seen('projects') },
  { href: '/admin/gallery', icon: Images, key: 'gallery', isAllowed: seen('gallery') },
  { href: '/admin/hero-slides', icon: GalleryHorizontal, key: 'heroSlides', isAllowed: seen('hero-slides') },
  { href: '/admin/announcements', icon: Megaphone, key: 'announcements', isAllowed: seen('announcements') },
  { href: '/admin/home-content', icon: House, key: 'homeContent', isAllowed: seen('home-content') },
  { href: '/admin/notifications', icon: Bell, key: 'notifications', isAllowed: seen('notifications') },
  { href: '/admin/settings', icon: Settings, key: 'settings', isAllowed: seen('settings') },
  { href: '/admin/deleted-records', icon: Trash2, key: 'deletedRecords', isAllowed: (access) => SECTIONS.some((section) => can(access, section, 'restore')) },
  { href: '/admin/history', icon: History, key: 'history', isAllowed: seen('history') },
  { href: '/admin/users', icon: Users, key: 'users', isAllowed: (access) => access.isSuper },
  { href: '/admin/donate-accounts', icon: Wallet, key: 'donateAccounts', isAllowed: (access) => access.isSuper },
  { href: '/admin/visibility', icon: Eye, key: 'visibility', isAllowed: (access) => access.isSuper }
];
