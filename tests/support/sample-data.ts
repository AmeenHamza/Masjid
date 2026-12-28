import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { AdminUser } from '../../src/features/auth/models/AdminUser';
import { GalleryItem } from '../../src/features/content/models/GalleryItem';
import { Project } from '../../src/features/content/models/Project';
import { Donation } from '../../src/features/finance/models/Donation';
import { ExpenseRecord } from '../../src/features/finance/models/ExpenseRecord';
import { IncomeRecord } from '../../src/features/finance/models/IncomeRecord';
import { PrayerTimes } from '../../src/features/prayer-times/models/PrayerTimes';
import { FitrahRecord } from '../../src/features/ramadan/models/FitrahRecord';
import { RamadanDonation } from '../../src/features/ramadan/models/RamadanDonation';
import { RamadanExpense } from '../../src/features/ramadan/models/RamadanExpense';
import { ShopRecord } from '../../src/features/shops/models/ShopRecord';
import { calculateRentMonth, getCurrentPeriod, getPreviousPeriod, getTodayKey, type Period } from '../../src/lib/calculations';

export const SAMPLE_ADMIN = { email: 'admin@example.test', password: 'local-sample-only' };

const dateIn = ({ year, month }: Period, day = 5) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** Collections insertSampleData writes to. */
export const SAMPLE_MODELS = [ShopRecord, Donation, IncomeRecord, ExpenseRecord, PrayerTimes];

/** One collection each, so the Preview setup can fill any that is still empty. */
export const SAMPLE_COLLECTIONS: Array<{ model: Model<any>; records: () => object[] }> = [
  {
    model: RamadanDonation,
    records: () => [
      { donorName: 'Sample Donor A', date: getTodayKey(), amount: 8000, note: 'Iftar', ...getCurrentPeriod() },
      { donorName: 'Sample Donor B', date: getTodayKey(), amount: 4500, ...getCurrentPeriod() }
    ]
  },
  {
    model: RamadanExpense,
    records: () => [
      { title: 'Sample Iftar food', date: getTodayKey(), amount: 6200, ...getCurrentPeriod() },
      { title: 'Sample carpet cleaning', date: getTodayKey(), amount: 1500, ...getCurrentPeriod() }
    ]
  },
  {
    model: FitrahRecord,
    records: () => [
      { familyName: 'Sample Family 1', type: 'Fitrah', membersCount: 5, amount: 1500, year: getCurrentPeriod().year },
      { familyName: 'Sample Family 2', type: 'Fitrah', membersCount: 3, amount: 900, year: getCurrentPeriod().year },
      { familyName: 'Sample Family 3', type: 'Zakat', membersCount: 1, amount: 10000, year: getCurrentPeriod().year }
    ]
  },
  {
    model: Project,
    records: () => [
      { title: 'Sample: new wudu area', description: 'Made-up project with a target.', status: 'Incomplete', targetAmount: 100000, collectedAmount: 40000, imageUrl: '/sample/courtyard.jpg' },
      { title: 'Sample: madrasa books', description: 'Made-up project that reached its target.', status: 'Complete', targetAmount: 25000, collectedAmount: 26500, imageUrl: '/sample/madrasa-books.jpg' },
      { title: 'Sample: roof repair', description: 'Made-up project without a target yet.', status: 'Upcoming', targetAmount: 0, collectedAmount: 5000 }
    ]
  },
  {
    model: GalleryItem,
    records: () => [
      { title: 'Sample: masjid by day', mediaType: 'image', url: '/sample/masjid-day.jpg', caption: 'Made-up picture', order: 1 },
      { title: 'Sample: masjid in the evening', mediaType: 'image', url: '/sample/masjid-evening.jpg', caption: 'Made-up picture', order: 2 },
      { title: 'Sample: courtyard', mediaType: 'image', url: '/sample/courtyard.jpg', caption: 'Made-up picture', order: 3 }
    ]
  }
];

/** Made-up data only, without a login. Three shops over the last four months, plus some income and expenses. */
export async function insertSampleData() {
  const current = getCurrentPeriod();
  const months: Period[] = [];
  let period = getPreviousPeriod(current);
  for (let index = 0; index < 4; index += 1) {
    months.unshift(period);
    period = getPreviousPeriod(period);
  }

  const shops = [
    { shopName: 'Sample Shop 1', ownerName: 'Tenant One', monthlyRent: 5000, payments: [5000, 5000, 5000, 5000] },
    { shopName: 'Sample Shop 2', ownerName: 'Tenant Two', monthlyRent: 4000, payments: [4000, 0, 3000, 0] },
    { shopName: 'Sample Shop 3', ownerName: 'Tenant Three', monthlyRent: 6000, payments: [2000, 6000] }
  ];
  let serial = 1;
  for (const { payments, ...shop } of shops) {
    let previousBalance = 0;
    for (const [index, paymentAmount] of payments.entries()) {
      const result = calculateRentMonth({ previousBalance, monthlyRent: shop.monthlyRent, paymentAmount });
      await ShopRecord.create({
        ...shop,
        ...months[index],
        buyDate: dateIn(months[0], 1),
        date: dateIn(months[index]),
        paymentAmount,
        previousBalance,
        debtAmount: result.debtAmount,
        paymentStatus: result.paymentStatus,
        serialNumber: `SR-${String(serial++).padStart(6, '0')}`
      });
      previousBalance = result.debtAmount;
    }
  }

  await Donation.create({ donorName: 'Sample Donor', type: 'Friday', date: getTodayKey(), amount: 12500, ...current });
  await IncomeRecord.create({ title: 'Sample Income', source: 'Hall', date: getTodayKey(), amount: 1000, ...current });
  await ExpenseRecord.create({ title: 'Sample Expense', category: 'Electricity', date: getTodayKey(), amount: 3500, ...current });
  await PrayerTimes.create({ dateKey: getTodayKey(), fajr: '05:15', zohar: '13:30', asr: '17:00', maghrib: '18:45', isha: '20:30', juma: '13:45' });
}

/** Only for the temporary database on this computer: the password is public. */
export async function insertSampleAdmin() {
  await AdminUser.create({ name: 'Sample Admin', email: SAMPLE_ADMIN.email, passwordHash: await bcrypt.hash(SAMPLE_ADMIN.password, 10), role: 'admin' });
}
