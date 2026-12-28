import 'server-only';
import { unstable_cache } from 'next/cache';

import { connectToDatabase } from '@/server/db/connect';
import { isDatabaseConfigured } from '@/server/environment';
import { ACTIVE_FIRST } from '@/features/prayer-times/server/prayer-times-service';
import { getCurrentPeriod, getShopRentPeriod, getTodayKey, sumLatestBalances } from '@/lib/calculations';
import { HeroSlide } from '@/features/content/models/HeroSlide';
import { MasjidSettings } from '@/features/settings/models/MasjidSettings';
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

const fallbackSettings: SiteSettings = {
  masjidName: 'Jamia Masjid Noorani & Madrasa',
  madrasaName: 'Noorani Madrasa',
  address: 'Korangi No. 1, Karachi, Pakistan',
  phone: '+92 300 1234567',
  email: 'info@jamiamasjidnoorani.com',
  prayerMarquee: 'Prayer times are managed live from the admin panel.',
  notice: 'Please give donation according to your ability and support the masjid and madrasa activities.'
};

/** Pages fall back to safe content when the database is unavailable; without this the cause would be invisible. */
function reportFailure(what: string, error: unknown) {
  console.error(`[public-data] ${what} could not be loaded:`, error instanceof Error ? error.message : error);
}

const getSiteSettingsCached = unstable_cache(async (): Promise<SiteSettings> => {
  await connectToDatabase();
  const settings = await MasjidSettings.findOne().sort({ updatedAt: -1 }).lean<SiteSettings | null>();
  return settings ? serialize(settings) : fallbackSettings;
}, ['public-site-settings'], { revalidate: 60, tags: ['public-site-settings'] });

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isDatabaseConfigured()) {
    return fallbackSettings;
  }

  try {
    return await getSiteSettingsCached();
  } catch (error) {
    reportFailure('Site settings', error);
    // Only used for this one request; a failed revalidation never overwrites
    // the cache entry with fallback data.
    return fallbackSettings;
  }
}

export async function getHeroSlides() {
  const fallbackSlides = [
    {
      title: 'جامع مسجد نورانی و مدرسہ',
      subtitle: 'کورنگی نمبر-1، کراچی',
      imageUrl: 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1600&q=80',
      order: 1,
      active: true
    }
  ];

  if (!isDatabaseConfigured()) {
    return fallbackSlides;
  }

  const getHeroSlidesCached = unstable_cache(async () => {
    await connectToDatabase();
    const slides = await HeroSlide.find({ active: true }).sort({ order: 1, createdAt: -1 }).lean();
    return slides.length > 0 ? serialize(slides) : fallbackSlides;
  }, ['public-hero-slides'], { revalidate: 60, tags: ['public-hero-slides'] });

  try {
    return await getHeroSlidesCached();
  } catch (error) {
    reportFailure('Hero slides', error);
    return fallbackSlides;
  }
}

export async function getTodayPrayerTimes(): Promise<Record<string, string>> {
  const todayKey = getTodayKey();
  const fallbackPrayerTimes: Record<string, string> = {
    dateKey: todayKey,
    fajr: '00:00',
    zohar: '00:00',
    asr: '00:00',
    maghrib: '00:00',
    isha: '00:00',
    juma: '00:00'
  };

  let baseTimes: Record<string, string> = fallbackPrayerTimes;

  if (isDatabaseConfigured()) {
    const getTodayPrayerTimesCached = unstable_cache(
      async (): Promise<Record<string, string>> => {
        await connectToDatabase();
        const latestPrayerTimes = await PrayerTimes.findOne().sort(ACTIVE_FIRST).lean();
        return latestPrayerTimes ? (serialize(latestPrayerTimes) as Record<string, string>) : fallbackPrayerTimes;
      },
      ['public-prayer-times', todayKey],
      { revalidate: 60, tags: ['public-prayer-times'] }
    );
    try {
      baseTimes = await getTodayPrayerTimesCached();
    } catch (error) {
      reportFailure('Prayer times', error);
      baseTimes = fallbackPrayerTimes;
    }
  }

  // Maghrib is ALWAYS sourced from the Aladhan API (Karachi). The previously
  // stored value is only used as a fallback if the API is unreachable.
  const apiMaghrib = await getMaghribTime(baseTimes.maghrib);
  return {
    ...baseTimes,
    maghrib: apiMaghrib ?? baseTimes.maghrib ?? '00:00'
  };
}

export async function getSummaryMetrics() {
  if (!isDatabaseConfigured()) {
    return {
      totalIncome: 65000,
      yearlyExpense: 21000,
      totalDonation: 12000,
      activeProjects: 1,
      totalShop: 0,
      totalShopRentReceived: 0,
      monthlyShopIncome: 0,
      totalShopBalance: 0,
      totalFitrah: 0
    };
  }

  const getSummaryMetricsCached = unstable_cache(async () => {
    await connectToDatabase();

    // Every metric here reflects the current month, EXCEPT shop, which is
    // kept a consistent one month behind everywhere it appears (viewed in
    // September, every shop figure reflects August) - rent for a given
    // month is only ever collected the month after. This may show a
    // partial figure early in the month while that month's payments are
    // still being entered - that's expected, not a bug: it's live data.
    const current = getCurrentPeriod();
    const settled = getShopRentPeriod(current);

    const [expenseAgg, donationAgg, projectCount, shopCount, shopAgg, shopRecordsForBalance, fitrahAgg] = await Promise.all([
      ExpenseRecord.aggregate([{ $match: current }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Donation.aggregate([{ $match: current }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Project.countDocuments(),
      ShopRecord.countDocuments(settled),
      // Rent actually received across every shop for that one-month-behind
      // (settled) month - a plain sum, since it's inherently period-specific.
      ShopRecord.aggregate([
        { $match: settled },
        { $group: { _id: null, totalReceived: { $sum: '$paymentAmount' } } }
      ]),
      // Every shop's balance as of that same settled month, for the total
      // balance figure below - fetched raw and grouped in JS rather than
      // matched by exact month, since a shop's most recent record (its
      // current balance) may predate the settled month if it's fallen
      // behind or gone quiet, and a plain month-match would silently drop
      // it from "every shop's balance" entirely.
      ShopRecord.find({
        $or: [
          { year: { $lt: settled.year } },
          { year: settled.year, month: { $lte: settled.month } }
        ]
      }).select('shopName ownerName month year debtAmount').lean(),
      // FitrahRecord has no month field (Fitrah/Zakat are tracked per year only).
      FitrahRecord.aggregate([{ $match: { year: current.year } }, { $group: { _id: null, total: { $sum: '$amount' } } }])
    ]);

    const shopRentReceived = shopAgg[0]?.totalReceived ?? 0;

    const totalShopBalance = sumLatestBalances(shopRecordsForBalance as Array<Record<string, unknown>>);

    // The dashboard's "Income" figure is this month's donations plus that
    // same one-month-behind shop rent received above. It deliberately does
    // not include the separate Income Records total.
    const combinedIncome = (donationAgg[0]?.total ?? 0) + shopRentReceived;

    return serialize({
      totalIncome: combinedIncome,
      yearlyExpense: expenseAgg[0]?.total ?? 0,
      totalDonation: donationAgg[0]?.total ?? 0,
      activeProjects: projectCount,
      totalShop: shopCount,
      totalShopRentReceived: shopRentReceived,
      monthlyShopIncome: shopRentReceived,
      totalShopBalance,
      totalFitrah: fitrahAgg[0]?.total ?? 0
    });
  }, ['public-summary-metrics'], { revalidate: 60, tags: ['public-summary-metrics'] });

  try {
    return await getSummaryMetricsCached();
  } catch (error) {
    reportFailure('Home page figures', error);
    // Only used for this one request; a failed revalidation never overwrites
    // the cache entry with placeholder numbers.
    return {
      totalIncome: 65000,
      yearlyExpense: 21000,
      totalDonation: 12000,
      activeProjects: 1,
      totalShop: 0,
      totalShopRentReceived: 0,
      monthlyShopIncome: 0,
      totalShopBalance: 0,
      totalFitrah: 0
    };
  }
}

export async function getProjects() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const getProjectsCached = unstable_cache(async () => {
    await connectToDatabase();
    const projects = await Project.find().sort({ createdAt: -1 }).lean();
    return serialize(projects);
  }, ['public-projects'], { revalidate: 90, tags: ['public-projects'] });

  try {
    return await getProjectsCached();
  } catch (error) {
    reportFailure('Projects', error);
    return [];
  }
}

export async function getGallery() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const getGalleryCached = unstable_cache(async () => {
    await connectToDatabase();
    const items = await GalleryItem.find().sort({ order: 1, createdAt: -1 }).lean();
    return serialize(items);
  }, ['public-gallery'], { revalidate: 90, tags: ['public-gallery'] });

  try {
    return await getGalleryCached();
  } catch (error) {
    reportFailure('Gallery', error);
    return [];
  }
}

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

  return async () => {
    if (!isDatabaseConfigured()) return [];
    try {
      return await load();
    } catch (error) {
      reportFailure(`${name} records`, error);
      return [];
    }
  };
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
