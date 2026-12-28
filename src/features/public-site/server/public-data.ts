import 'server-only';
import { unstable_cache } from 'next/cache';

import { connectToDatabase } from '@/server/db/connect';
import { isDatabaseConfigured } from '@/server/environment';
import { ACTIVE_FIRST } from '@/features/prayer-times/server/prayer-times-service';
import { getCurrentPeriod, getShopBalances, getShopRentPeriod, isInPeriod, sumBy } from '@/lib/calculations';
import { HeroSlide } from '@/features/content/models/HeroSlide';
import { MasjidSettings } from '@/features/settings/models/MasjidSettings';
import { parsePrayerTimeToMinutes, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { PrayerTimes } from '@/features/prayer-times/models/PrayerTimes';
import { getMaghribTime } from '@/features/prayer-times/server/aladhan-maghrib';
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
  madrasaName: string;
  address: string;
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
const fallbackSettings: SiteSettings = {
  masjidName: 'Jamia Masjid Noorani & Madrasa',
  madrasaName: 'Noorani Madrasa',
  address: 'Korangi No. 1, Karachi, Pakistan',
  phone: '',
  prayerMarquee: '',
  notice: 'Please give donation according to your ability and support the masjid and madrasa activities.'
};

/** Visitors only see that something is unavailable; the cause goes to the server log. */
function reportFailure(what: string, error: unknown) {
  console.error(`[public-data] ${what} could not be loaded:`, error instanceof Error ? error.message : error);
}

/**
 * Null means "cannot be read right now", which pages must show as unavailable.
 * It is never replaced by zeros or examples: a visitor would take them as real.
 */
async function loadOrNull<T>(what: string, load: () => Promise<T>): Promise<T | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    return await load();
  } catch (error) {
    reportFailure(what, error);
    return null;
  }
}

const getSiteSettingsCached = unstable_cache(async (): Promise<SiteSettings> => {
  await connectToDatabase();
  const settings = await MasjidSettings.findOne().sort({ updatedAt: -1 }).lean<SiteSettings | null>();
  return settings ? serialize(settings) : fallbackSettings;
}, ['public-site-settings'], { revalidate: 60, tags: ['public-site-settings'] });

export async function getSiteSettings(): Promise<SiteSettings> {
  return (await loadOrNull('Site settings', getSiteSettingsCached)) ?? fallbackSettings;
}

const getHeroSlidesCached = unstable_cache(async () => {
  await connectToDatabase();
  const slides = await HeroSlide.find({ active: { $ne: false } }).sort({ order: 1, createdAt: -1 }).select('title subtitle imageUrl linkUrl order').lean();
  return serialize(slides) as unknown as Array<{ title: string; subtitle?: string; imageUrl: string; linkUrl?: string }>;
}, ['public-hero-slides'], { revalidate: 60, tags: ['public-hero-slides'] });

export const getHeroSlides = () => loadOrNull('Hero slides', getHeroSlidesCached);

const getActivePrayerTimesCached = unstable_cache(async () => {
  await connectToDatabase();
  const active = await PrayerTimes.findOne().sort(ACTIVE_FIRST).select('fajr zohar asr maghrib isha juma').lean();
  return active ? (serialize(active) as unknown as Record<string, string>) : {};
}, ['public-prayer-times'], { revalidate: 60, tags: ['public-prayer-times'] });

export type PublicPrayerTimes = Record<PrayerKey, string>;

/** Times that are missing or cannot be read are empty, never 12:00 AM. */
export async function getTodayPrayerTimes(): Promise<PublicPrayerTimes> {
  const stored = (await loadOrNull('Prayer times', getActivePrayerTimesCached)) ?? {};
  // Midnight was the old stand-in for "not set"; no prayer starts then.
  const known = (value: string | undefined) => (value && parsePrayerTimeToMinutes(value) ? value : '');

  return {
    fajr: known(stored.fajr),
    zohar: known(stored.zohar),
    asr: known(stored.asr),
    // Maghrib always comes from the Aladhan API (Karachi). The stored value is only used while that is down.
    maghrib: known((await getMaghribTime(known(stored.maghrib))) ?? undefined),
    isha: known(stored.isha),
    juma: known(stored.juma)
  };
}

const getSummaryMetricsCached = unstable_cache(async () => {
  await connectToDatabase();

  // Everything is for the current month, except shops: rent for a month is
  // collected during the next one, so shop figures are one month behind.
  const current = getCurrentPeriod();
  const settled = getShopRentPeriod(current);

  const [expenseAgg, donationAgg, projectCount, shopRecords, fitrahAgg] = await Promise.all([
    ExpenseRecord.aggregate([{ $match: current }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Donation.aggregate([{ $match: current }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Project.countDocuments(),
    ShopRecord.find().select('shopName ownerName month year paymentAmount debtAmount vacated').lean(),
    // FitrahRecord has no month field (Fitrah/Zakat are tracked per year only).
    FitrahRecord.aggregate([{ $match: { year: current.year } }, { $group: { _id: null, total: { $sum: '$amount' } } }])
  ]);

  const shops = shopRecords as unknown as Array<Record<string, unknown>>;
  const shopRentReceived = sumBy(shops.filter((record) => isInPeriod(record, settled)), 'paymentAmount');
  const balances = getShopBalances(shops, settled);
  const donations = donationAgg[0]?.total ?? 0;

  return {
    // Donations plus shop rent; the separate Income Records are deliberately not included.
    totalIncome: donations + shopRentReceived,
    yearlyExpense: expenseAgg[0]?.total ?? 0,
    totalDonation: donations,
    activeProjects: projectCount,
    totalShopRentReceived: shopRentReceived,
    monthlyShopIncome: shopRentReceived,
    totalShopBalance: balances.total,
    vacatedShopBalance: balances.vacated,
    shopsWithoutEntry: balances.withoutEntry.length,
    shopPeriod: settled,
    totalFitrah: fitrahAgg[0]?.total ?? 0
  };
}, ['public-summary-metrics'], { revalidate: 60, tags: ['public-summary-metrics'] });

export type SummaryMetricsData = Awaited<ReturnType<typeof getSummaryMetricsCached>>;

export const getSummaryMetrics = () => loadOrNull('Home page figures', getSummaryMetricsCached);

const getProjectsCached = unstable_cache(async () => {
  await connectToDatabase();
  return serialize(await Project.find().sort({ createdAt: -1 }).lean()) as unknown as PublicProject[];
}, ['public-projects'], { revalidate: 90, tags: ['public-projects'] });

export type PublicProject = { _id: string; title: string; description: string; status: string; imageUrl?: string; collectedAmount?: number; targetAmount?: number };

export const getProjects = () => loadOrNull('Projects', getProjectsCached);

const getGalleryCached = unstable_cache(async () => {
  await connectToDatabase();
  return serialize(await GalleryItem.find().sort({ order: 1, createdAt: -1 }).lean()) as unknown as PublicGalleryItem[];
}, ['public-gallery'], { revalidate: 90, tags: ['public-gallery'] });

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
  }, [tag, 'all'], { revalidate: 60, tags: [tag] });

  return () => loadOrNull(`${name} records`, load);
}

export const getIncomeRecords = createRecordLoader('income', IncomeRecord, 'title source date amount month year note');
export const getExpenseRecords = createRecordLoader('expense', ExpenseRecord, 'title category date amount month year note');
export const getShopRecords = createRecordLoader(
  'shop',
  ShopRecord,
  'serialNumber shopName ownerName buyDate date month year monthlyRent paymentAmount previousBalance debtAmount vacated note',
  { year: -1, month: -1, date: -1, createdAt: -1 }
);
export const getDonationRecords = createRecordLoader('donation', Donation, 'donorName type date amount month year note');
export const getRamadanDonationRecords = createRecordLoader('ramadan-donation', RamadanDonation, 'donorName date amount month year note');
export const getRamadanExpenseRecords = createRecordLoader('ramadan-expense', RamadanExpense, 'title date amount month year note');
export const getFitrahRecords = createRecordLoader('fitrah', FitrahRecord, 'familyName type membersCount amount year note');
