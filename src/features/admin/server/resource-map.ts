import { Announcement } from '@/features/announcements/models/Announcement';
import { AdminUser } from '@/features/auth/models/AdminUser';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { IncomeRecord } from '@/features/finance/models/IncomeRecord';
import { ExpenseRecord } from '@/features/finance/models/ExpenseRecord';
import { MadrasaRecord } from '@/features/madrasa/models/MadrasaRecord';
import { MosqueBedding } from '@/features/mosque-history/models/MosqueBedding';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { StaffRecord } from '@/features/staff/models/StaffRecord';
import { Donation } from '@/features/finance/models/Donation';
import { RamadanDonation } from '@/features/ramadan/models/RamadanDonation';
import { RamadanExpense } from '@/features/ramadan/models/RamadanExpense';
import { FitrahRecord } from '@/features/ramadan/models/FitrahRecord';
import { Project } from '@/features/content/models/Project';
import { GalleryItem } from '@/features/content/models/GalleryItem';
import { HeroSlide } from '@/features/content/models/HeroSlide';
import { MasjidSettings } from '@/features/settings/models/MasjidSettings';
import { adminLoginSchema, announcementSchema, donationSchema, expenseRecordSchema, fitrahRecordSchema, galleryItemSchema, heroSlideSchema, incomeRecordSchema, madrasaRecordSchema, mosqueBeddingSchema, prayerTimesSchema, projectSchema, ramadanDonationSchema, ramadanExpenseSchema, settingsSchema, shopRecordSchema, staffRecordSchema } from '@/features/admin/validators';

export const resourceMap = {
  'prayer-times': { model: PrayerTimes, schema: prayerTimesSchema, title: 'Prayer Times' },
  'income-records': { model: IncomeRecord, schema: incomeRecordSchema, title: 'Income Records' },
  'expense-records': { model: ExpenseRecord, schema: expenseRecordSchema, title: 'Expense Records' },
  'madrasa-records': { model: MadrasaRecord, schema: madrasaRecordSchema, title: 'Madrasa Records' },
  'mosque-bedding': { model: MosqueBedding, schema: mosqueBeddingSchema, title: 'Mosque History' },
  'staff-records': { model: StaffRecord, schema: staffRecordSchema, title: 'Imam / Muazzin & Staff' },
  'shop-records': { model: ShopRecord, schema: shopRecordSchema, title: 'Shop Records' },
  donations: { model: Donation, schema: donationSchema, title: 'Donations' },
  'ramadan-donations': { model: RamadanDonation, schema: ramadanDonationSchema, title: 'Ramadan Donations' },
  'ramadan-expenses': { model: RamadanExpense, schema: ramadanExpenseSchema, title: 'Ramadan Expenses' },
  'fitrah-records': { model: FitrahRecord, schema: fitrahRecordSchema, title: 'Ramadan Records' },
  projects: { model: Project, schema: projectSchema, title: 'Projects' },
  gallery: { model: GalleryItem, schema: galleryItemSchema, title: 'Gallery' },
  'hero-slides': { model: HeroSlide, schema: heroSlideSchema, title: 'Hero Slides' },
  announcements: { model: Announcement, schema: announcementSchema, title: 'Announcements' },
  settings: { model: MasjidSettings, schema: settingsSchema, title: 'Settings' }
} as const;

export const authResource = {
  model: AdminUser,
  schema: adminLoginSchema,
  title: 'Admin Login'
} as const;

export type ResourceKey = keyof typeof resourceMap;
