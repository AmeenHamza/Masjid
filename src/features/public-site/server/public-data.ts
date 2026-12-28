import 'server-only';
import { unstable_cache } from 'next/cache';

import { connectToDatabase } from '@/server/db/connect';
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

function getDateKeyForTimeZone(timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const parts = formatter.formatToParts(new Date());
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    return new Date().toISOString().slice(0, 10);
  }

  return `${year}-${month}-${day}`;
}

function getCurrentDateKey() {
  const appTimeZone = process.env.APP_TIME_ZONE || 'Asia/Karachi';
  return getDateKeyForTimeZone(appTimeZone);
}

function isDatabaseConfigured() {
  return Boolean(process.env.MONGO_URI);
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
  } catch {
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
  } catch {
    return fallbackSlides;
  }
}

export async function getTodayPrayerTimes(): Promise<Record<string, string>> {
  const todayKey = getCurrentDateKey();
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
        const latestPrayerTimes = await PrayerTimes.findOne().sort({ dateKey: -1, createdAt: -1 }).lean();
        return latestPrayerTimes ? (serialize(latestPrayerTimes) as Record<string, string>) : fallbackPrayerTimes;
      },
      ['public-prayer-times', todayKey],
      { revalidate: 60, tags: ['public-prayer-times'] }
    );
    try {
      baseTimes = await getTodayPrayerTimesCached();
    } catch {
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
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const previousMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear;

    const [expenseAgg, donationAgg, projectCount, shopCount, shopAgg, shopRecordsForBalance, fitrahAgg] = await Promise.all([
      ExpenseRecord.aggregate([{ $match: { month: currentMonth, year: currentYear } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Donation.aggregate([{ $match: { month: currentMonth, year: currentYear } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Project.countDocuments(),
      ShopRecord.countDocuments({ month: previousMonth, year: previousMonthYear }),
      // Rent actually received across every shop for that one-month-behind
      // (settled) month - a plain sum, since it's inherently period-specific.
      ShopRecord.aggregate([
        { $match: { month: previousMonth, year: previousMonthYear } },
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
          { year: { $lt: previousMonthYear } },
          { year: previousMonthYear, month: { $lte: previousMonth } }
        ]
      }).select('shopName ownerName month year debtAmount').lean(),
      // FitrahRecord has no month field (Fitrah/Zakat are tracked per year only).
      FitrahRecord.aggregate([{ $match: { year: currentYear } }, { $group: { _id: null, total: { $sum: '$amount' } } }])
    ]);

    const shopRentReceived = shopAgg[0]?.totalReceived ?? 0;

    const latestBalanceByShop = new Map<string, { rank: number; debtAmount: number }>();
    for (const record of shopRecordsForBalance as Array<Record<string, unknown>>) {
      const key = `${String(record.shopName ?? '').trim()}|${String(record.ownerName ?? '').trim()}`;
      const rank = Number(record.year ?? 0) * 12 + Number(record.month ?? 0);
      const existing = latestBalanceByShop.get(key);
      if (!existing || rank > existing.rank) {
        latestBalanceByShop.set(key, { rank, debtAmount: Number(record.debtAmount ?? 0) });
      }
    }
    const totalShopBalance = Array.from(latestBalanceByShop.values()).reduce((sum, entry) => sum + entry.debtAmount, 0);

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
  } catch {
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
  } catch {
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
  } catch {
    return [];
  }
}

export async function getIncomeRecords() {
  if (!isDatabaseConfigured()) return [];

  const getIncomeRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await IncomeRecord.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-income-records'], { revalidate: 60, tags: ['public-income-records'] });

  try {
    return await getIncomeRecordsCached();
  } catch {
    return [];
  }
}

export async function getExpenseRecords() {
  if (!isDatabaseConfigured()) return [];

  const getExpenseRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await ExpenseRecord.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-expense-records'], { revalidate: 60, tags: ['public-expense-records'] });

  try {
    return await getExpenseRecordsCached();
  } catch {
    return [];
  }
}

export async function getShopRecords() {
  if (!isDatabaseConfigured()) return [];

  const getShopRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await ShopRecord.find().sort({ year: -1, month: -1, date: -1, createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-shop-records'], { revalidate: 60, tags: ['public-shop-records'] });

  try {
    return await getShopRecordsCached();
  } catch {
    return [];
  }
}

export async function getDonationRecords() {
  if (!isDatabaseConfigured()) return [];

  const getDonationRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await Donation.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-donation-records'], { revalidate: 60, tags: ['public-donation-records'] });

  try {
    return await getDonationRecordsCached();
  } catch {
    return [];
  }
}

export async function getRamadanDonationRecords() {
  if (!isDatabaseConfigured()) return [];

  const getRamadanDonationRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await RamadanDonation.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-ramadan-donation-records'], { revalidate: 60, tags: ['public-ramadan-donation-records'] });

  try {
    return await getRamadanDonationRecordsCached();
  } catch {
    return [];
  }
}

export async function getRamadanExpenseRecords() {
  if (!isDatabaseConfigured()) return [];

  const getRamadanExpenseRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await RamadanExpense.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-ramadan-expense-records'], { revalidate: 60, tags: ['public-ramadan-expense-records'] });

  try {
    return await getRamadanExpenseRecordsCached();
  } catch {
    return [];
  }
}

export async function getFitrahRecords() {
  if (!isDatabaseConfigured()) return [];

  const getFitrahRecordsCached = unstable_cache(async () => {
    await connectToDatabase();
    const records = await FitrahRecord.find().sort({ createdAt: -1 }).limit(200).lean();
    return serialize(records);
  }, ['public-fitrah-records'], { revalidate: 60, tags: ['public-fitrah-records'] });

  try {
    return await getFitrahRecordsCached();
  } catch {
    return [];
  }
}
