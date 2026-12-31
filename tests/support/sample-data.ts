import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { Announcement } from '../../src/features/announcements/models/Announcement';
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
import { ATTENDANCE_FIELDS } from '../../src/features/staff/attendance';
import { StaffRecord } from '../../src/features/staff/models/StaffRecord';
import { calculateRentMonth, getClosingBalance, getCurrentPeriod, getPreviousPeriod, getTodayKey, splitBalance, type Period } from '../../src/lib/calculations';

export const SAMPLE_ADMIN = { email: 'admin@example.test', password: 'local-sample-only' };

const dateIn = ({ year, month }: Period, day = 5) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** The poster the masjid's committee drew, typed as in the admin panel. */
export const SAMPLE_NOTICE = {
  titleUr: '🚨 اہم اعلان و تنبیہ 🚨',
  subtitleUr: '🕌 مسجد کا حق ادا کیجیے!',
  leadUr: 'مسجد کی دکانوں کے کرایہ اور بقایاجات کی رقم',
  bigUr: '⚠️ 13 لاکھ روپے ⚠️',
  afterUr: 'سے تجاوز کر چکی ہے',
  greetingUr: 'محترم کرایہ دار حضرات!',
  textUr: 'یہ رقم کسی فرد کی نہیں بلکہ *اللہ کے گھر کی امانت* ہے۔ اس کی ادائیگی میں تاخیر سے مسجد کے اخراجات اور انتظامات متاثر ہوتے ہیں۔',
  quoteUr: '*📖 ارشادِ باری تعالیٰ ہے:*\n"بے شک اللہ تمہیں حکم دیتا ہے کہ امانتیں ان کے حق داروں کو پہنچا دو۔"',
  sourceUr: '(سورۃ النساء: 58)',
  requestUr: '❗ تمام نادہندگان سے گزارش ہے کہ اپنے بقایاجات فوری طور پر جمع کروائیں اور رسید ضرور حاصل کریں۔',
  warningUr: '⛔ بصورتِ دیگر انتظامیہ ضابطے کے مطابق کارروائی کرنے پر مجبور ہوگی۔',
  signatureUr: 'منجانب: انتظامیہ جامع مسجد نورانی'
};

const daysFromNow = (days: number) => new Date(Date.parse(getTodayKey()) + days * 86_400_000).toISOString().slice(0, 10);

/** Collections insertSampleData writes to. */
export const SAMPLE_MODELS = [ShopRecord, Donation, IncomeRecord, ExpenseRecord, PrayerTimes];

/** Sample records of the first version, which named pictures that no longer exist. */
export const REPLACED_SAMPLES: Array<{ model: Model<any>; old: Record<string, string>; fresh: Record<string, string> }> = [
  { model: Project, old: { title: 'Sample: new wudu area', imageUrl: '/sample/courtyard.jpg' }, fresh: { imageUrl: '/sample/sample-courtyard.jpg' } },
  { model: Project, old: { title: 'Sample: madrasa books', imageUrl: '/sample/madrasa-books.jpg' }, fresh: { imageUrl: '/sample/sample-madrasa.jpg' } },
  { model: GalleryItem, old: { title: 'Sample: masjid by day', url: '/sample/masjid-day.jpg' }, fresh: { title: 'Sample: prayer hall', url: '/sample/sample-prayer-hall.jpg' } },
  { model: GalleryItem, old: { title: 'Sample: masjid in the evening', url: '/sample/masjid-evening.jpg' }, fresh: { title: 'Sample: madrasa', url: '/sample/sample-madrasa.jpg' } },
  { model: GalleryItem, old: { title: 'Sample: courtyard', url: '/sample/courtyard.jpg' }, fresh: { url: '/sample/sample-courtyard.jpg' } }
];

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
      { title: 'Sample: new wudu area', description: 'Made-up project with a target.', status: 'Incomplete', targetAmount: 100000, collectedAmount: 40000, imageUrl: '/sample/sample-courtyard.jpg' },
      { title: 'Sample: madrasa books', description: 'Made-up project that reached its target.', status: 'Complete', targetAmount: 25000, collectedAmount: 26500, imageUrl: '/sample/sample-madrasa.jpg' },
      { title: 'Sample: roof repair', description: 'Made-up project without a target yet.', status: 'Upcoming', targetAmount: 0, collectedAmount: 5000 }
    ]
  },
  {
    model: GalleryItem,
    records: () => [
      { title: 'Sample: courtyard', mediaType: 'image', url: '/sample/sample-courtyard.jpg', caption: 'Made-up picture', order: 1 },
      { title: 'Sample: prayer hall', mediaType: 'image', url: '/sample/sample-prayer-hall.jpg', caption: 'Made-up picture', order: 2 },
      { title: 'Sample: madrasa', mediaType: 'image', url: '/sample/sample-madrasa.jpg', caption: 'Made-up picture', order: 3 }
    ]
  },
  {
    model: StaffRecord,
    records: () => [
      { staffName: 'Sample Imam', role: 'Imam', absent: '' },
      { staffName: 'Sample Muazzin', role: 'Muazzin', absent: 'asrAttendance' },
      { staffName: 'Sample Khadim', role: 'Khadim', absent: '' }
    ].map(({ absent, ...member }) => ({
      ...member,
      dateKey: getTodayKey(),
      note: 'Made-up attendance',
      ...Object.fromEntries(Object.values(ATTENDANCE_FIELDS).map((field) => [field, field === absent ? 'Absent' : 'Present']))
    }))
  },
  {
    model: Announcement,
    records: () => {
      const shown = { startDate: getTodayKey(), endDate: daysFromNow(60), active: true };
      return [
        { style: 'Banner', titleEn: 'Sample banner', titleUr: 'نمونہ بینر', textEn: 'This is made-up text.', textUr: 'یہ فرضی متن ہے۔', buttonEn: 'See projects', buttonUr: 'منصوبے دیکھیں', buttonLink: '/projects', ...shown },
        { style: 'Popup', titleEn: 'Sample announcement', titleUr: 'نمونہ اعلان', textEn: 'This is made-up text to show how an announcement looks.', textUr: 'یہ فرضی متن ہے تاکہ دیکھا جا سکے کہ اعلان کیسا نظر آتا ہے۔', amount: 25000, buttonEn: 'See donations', buttonUr: 'عطیات دیکھیں', buttonLink: '/donations', ...shown },
        { style: 'Important', ...SAMPLE_NOTICE, ...shown }
      ];
    }
  }
];

/** Made-up data only, without a login. Four shops over the last four months, plus some income and expenses. */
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
    { shopName: 'Sample Shop 3', ownerName: 'Tenant Three', monthlyRent: 6000, payments: [2000, 6000] },
    { shopName: 'Sample Shop 4', ownerName: 'Tenant Four', monthlyRent: 3000, payments: [3000, 3000, 3000, 7000] }
  ];
  let serial = 1;
  for (const { payments, ...shop } of shops) {
    let brought = splitBalance(0);
    for (const [index, paymentAmount] of payments.entries()) {
      const result = calculateRentMonth({ ...brought, monthlyRent: shop.monthlyRent, paymentAmount });
      await ShopRecord.create({
        ...shop,
        ...months[index],
        buyDate: dateIn(months[0], 1),
        date: dateIn(months[index]),
        paymentAmount,
        ...brought,
        debtAmount: result.debtAmount,
        creditAmount: result.creditAmount,
        paymentStatus: result.paymentStatus,
        serialNumber: `SR-${String(serial++).padStart(6, '0')}`
      });
      brought = splitBalance(getClosingBalance(result));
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
