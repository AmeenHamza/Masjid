import 'server-only';
import { unstable_cache } from 'next/cache';

import { connectToDatabase } from '@/server/db/connect';
import { loadOrNull } from '@/features/public-site/server/load-or-null';
import { publicCache } from '@/features/public-site/server/public-cache';
import { getCurrentPeriod, getIncome, getShopBalances, getShopRentPeriod, getTodayKey } from '@/lib/calculations';
import { HeroSlide } from '@/features/content/models/HeroSlide';
import { MasjidSettings } from '@/features/settings/models/MasjidSettings';
import { buildPrayerTimes, readActiveTimes, type PublicPrayerTimes } from '@/features/prayer-times/server/shown-times';
import { getSiteOptions } from '@/features/site-options/server/site-options';
import { Project } from '@/features/content/models/Project';
import { GalleryItem } from '@/features/content/models/GalleryItem';
import { IncomeRecord } from '@/features/finance/models/IncomeRecord';
import { ExpenseRecord } from '@/features/finance/models/ExpenseRecord';
import { Donation } from '@/features/finance/models/Donation';
import { RamadanDonation } from '@/features/ramadan/models/RamadanDonation';
import { RamadanExpense } from '@/features/ramadan/models/RamadanExpense';
import { ShopRecord } from '@/features/shops/models/ShopRecord';
import { FitrahRecord } from '@/features/ramadan/models/FitrahRecord';

// Serialization helper to convert MongoDB objects to plain JSON
function serialize<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

export type SiteSettings = {
  masjidName: string;
  masjidNameUr?: string;
  madrasaName: string;
  madrasaNameUr?: string;
  address: string;
  addressUr?: string;
  phone: string;
  email?: string;
  prayerMarquee: string;
  notice?: string;
  logoUrl?: string;
  heroHeading?: string;
  heroSubheading?: string;
  paperSize?: 'A4' | 'Letter' | 'Legal' | 'A5' | 'Custom';
  paperWidth?: number;
  paperHeight?: number;
};

/** Used while the settings cannot be read. Contact details are left out rather than guessed. */
export const fallbackSettings: SiteSettings = {
  masjidName: 'Jamia Masjid Noorani & Madrasa',
  madrasaName: 'Noorani Madrasa',
  address: 'Korangi No. 1, Karachi, Pakistan',
  phone: '',
  prayerMarquee: '',
  notice: 'Please give donation according to your ability and support the masjid and madrasa activities.'
};

const getSiteSettingsCached = unstable_cache(async (): Promise<SiteSettings> => {
  await connectToDatabase();
  const settings = await MasjidSettings.findOne().sort({ updatedAt: -1 }).lean<SiteSettings | null>();
  return settings ? serialize(settings) : fallbackSettings;
}, ['public-site-settings'], publicCache('public-site-settings'));

export async function getSiteSettings(): Promise<SiteSettings> {
  return (await loadOrNull('Site settings', getSiteSettingsCached)) ?? fallbackSettings;
}

const getHeroSlidesCached = unstable_cache(async () => {
  await connectToDatabase();
  const slides = await HeroSlide.find({ active: { $ne: false } }).sort({ order: 1, createdAt: -1 }).select('title subtitle imageUrl linkUrl order').lean();
  return serialize(slides) as unknown as Array<{ title: string; subtitle?: string; imageUrl: string; linkUrl?: string }>;
}, ['public-hero-slides'], publicCache('public-hero-slides'));

export const getHeroSlides = () => loadOrNull('Hero slides', getHeroSlidesCached);

const getActivePrayerTimesCached = unstable_cache(readActiveTimes, ['public-prayer-times'], publicCache('public-prayer-times'));

export type { PublicPrayerTimes };

/** The times shown everywhere today. Maghrib is worked out from the sun unless a super admin sets it by hand. */
export async function getTodayPrayerTimes(): Promise<PublicPrayerTimes> {
  const [stored, options] = await Promise.all([loadOrNull('Prayer times', getActivePrayerTimesCached), getSiteOptions()]);
  return buildPrayerTimes(stored ?? {}, options?.maghrib, getTodayKey());
}

// The month is part of the key, so the figures of last month are never shown as this month's.
const getSummaryMetricsCached = unstable_cache(async (month: number, year: number) => {
  await connectToDatabase();

  // Everything is for the current month, except shops: rent for a month is
  // collected during the next one, so shop figures are one month behind.
  const current = { month, year };
  const settled = getShopRentPeriod(current);

  const [expenseAgg, donations, otherIncome, projectCount, shopRecords, fitrahAgg] = await Promise.all([
    ExpenseRecord.aggregate([{ $match: current }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Donation.find(current).select('month year amount').lean(),
    IncomeRecord.find(current).select('month year amount').lean(),
    Project.countDocuments(),
    ShopRecord.find().select('shopName ownerName month year paymentAmount debtAmount vacated').lean(),
    // FitrahRecord has no month field (Fitrah/Zakat are tracked per year only).
    FitrahRecord.aggregate([{ $match: { year: current.year } }, { $group: { _id: null, total: { $sum: '$amount' } } }])
  ]);

  const shops = shopRecords as unknown as Array<Record<string, unknown>>;
  const income = getIncome(current, { donations: donations as object[], shopRecords: shops, otherIncome: otherIncome as object[] });
  const balances = getShopBalances(shops, settled);

  return {
    totalIncome: income.total,
    otherIncome: income.other,
    yearlyExpense: expenseAgg[0]?.total ?? 0,
    totalDonation: income.donations,
    activeProjects: projectCount,
    totalShopRentReceived: income.shopRent,
    monthlyShopIncome: income.shopRent,
    totalShopBalance: balances.total,
    vacatedShopBalance: balances.vacated,
    shopsWithoutEntry: balances.withoutEntry.length,
    shopPeriod: settled,
    totalFitrah: fitrahAgg[0]?.total ?? 0
  };
}, ['public-summary-metrics'], publicCache('public-summary-metrics'));

export type SummaryMetricsData = Awaited<ReturnType<typeof getSummaryMetricsCached>>;

export const getSummaryMetrics = () => loadOrNull('Home page figures', () => {
  const { month, year } = getCurrentPeriod();
  return getSummaryMetricsCached(month, year);
});

const getProjectsCached = unstable_cache(async () => {
  await connectToDatabase();
  return serialize(await Project.find().sort({ createdAt: -1 }).lean()) as unknown as PublicProject[];
}, ['public-projects'], publicCache('public-projects'));

export type PublicProject = { _id: string; title: string; description: string; status: string; imageUrl?: string; collectedAmount?: number; targetAmount?: number };

export const getProjects = () => loadOrNull('Projects', getProjectsCached);

const getGalleryCached = unstable_cache(async () => {
  await connectToDatabase();
  return serialize(await GalleryItem.find().sort({ order: 1, createdAt: -1 }).lean()) as unknown as PublicGalleryItem[];
}, ['public-gallery'], publicCache('public-gallery'));

export type PublicGalleryItem = { _id: string; mediaType: 'image' | 'video'; url: string; thumbnailUrl?: string; title: string; caption?: string; order?: number };

export const getGallery = () => loadOrNull('Gallery', getGalleryCached);

/**
 * Every record of one type, for the public pages, totals and PDFs.
 * Only the listed fields are read: these records are sent to the visitor's
 * browser, and the shorter rows keep a long history inside the 2 MB that
 * Next.js can cache.
 */
function createRecordLoader(name: string, model: { find: () => any }, fields: string, sort: Record<string, 1 | -1> = { createdAt: -1 }) {
  const tag = `public-${name}-records`;
  const load = unstable_cache(async () => {
    await connectToDatabase();
    return serialize(await model.find().sort(sort).select(fields).lean()) as Array<Record<string, any>>;
  }, [tag, 'all'], publicCache(tag));

  return () => loadOrNull(`${name} records`, load);
}

export const getIncomeRecords = createRecordLoader('income', IncomeRecord, 'title source date amount month year note');
export const getExpenseRecords = createRecordLoader('expense', ExpenseRecord, 'title category date amount month year note');
export const getShopRecords = createRecordLoader(
  'shop',
  ShopRecord,
  'serialNumber shopName ownerName buyDate date month year monthlyRent paymentAmount previousBalance debtAmount creditAmount vacated note',
  { year: -1, month: -1, date: -1, createdAt: -1 }
);
export const getDonationRecords = createRecordLoader('donation', Donation, 'donorName type date amount month year note');
export const getRamadanDonationRecords = createRecordLoader('ramadan-donation', RamadanDonation, 'donorName date amount month year note');
export const getRamadanExpenseRecords = createRecordLoader('ramadan-expense', RamadanExpense, 'title date amount month year note');
export const getFitrahRecords = createRecordLoader('fitrah', FitrahRecord, 'familyName type membersCount amount year note');
