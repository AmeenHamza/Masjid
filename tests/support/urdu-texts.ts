import type { Model } from 'mongoose';
import { Announcement } from '../../src/features/announcements/models/Announcement';
import { GalleryItem } from '../../src/features/content/models/GalleryItem';
import { Project } from '../../src/features/content/models/Project';
import { Donation } from '../../src/features/finance/models/Donation';
import { ExpenseRecord } from '../../src/features/finance/models/ExpenseRecord';
import { IncomeRecord } from '../../src/features/finance/models/IncomeRecord';
import { HomeContent } from '../../src/features/home-content/models/HomeContent';
import { SAMPLE_CONTENT } from '../../src/features/home-content/sample-content';
import { FitrahRecord } from '../../src/features/ramadan/models/FitrahRecord';
import { RamadanDonation } from '../../src/features/ramadan/models/RamadanDonation';
import { RamadanExpense } from '../../src/features/ramadan/models/RamadanExpense';
import { MasjidSettings } from '../../src/features/settings/models/MasjidSettings';
import { ShopRecord } from '../../src/features/shops/models/ShopRecord';
import { StaffRecord } from '../../src/features/staff/models/StaffRecord';
import { SAMPLE_NOTICE } from './sample-data';

/** Made-up Urdu texts for scripts/check-urdu-letters.mjs: words with the highest and the lowest strokes, marks and emoji. */
type Kind = 'short' | 'long';

const TITLES = {
  short: ['🕌 گنجینے کیجیے!', 'تکمیل', 'گھر کی چھت', '⚠️ کچھ'],
  long: ['🕌 اللہ کے گھر کی تعمیر و تکمیل میں حصہ لیجیے اور اپنے بچوں کو بھی ساتھ لے کر آئیے!', 'مسجد کی دوسری منزل، وضو خانہ اور مدرسہ کی توسیع کا منصوبہ برائے طلبہ و طالبات کورنگی', '⚠️ بجلی، گیس اور پانی کے بقایاجات کی ادائیگی کے لیے تمام نمازی حضرات سے گزارش ہے 🚨']
};
const NOTICE_TEXT = `🕌 مسجد کا حق ادا کیجیے!\nمسجد کی دکانوں کے کرایہ اور بقایاجات کی رقم\n⚠️ 13 لاکھ روپے ⚠️\nسے تجاوز کر چکی ہے\nمحترم کرایہ دار حضرات!\nیہ رقم کسی فرد کی نہیں بلکہ اللہ کے گھر کی امانت ہے۔ اس کی ادائیگی میں تاخیر سے مسجد کے اخراجات متاثر ہوتے ہیں۔`;
const TEXTS = {
  short: ['گنجینے کیجیے۔', 'جمعہ مبارک 🌙'],
  long: [NOTICE_TEXT, 'کیجیے یہ رقم کسی فرد کی نہیں بلکہ اللہ کے گھر کی امانت ہے، لہٰذا تمام نمازیوں سے گزارش ہے کہ تعمیر کے کام میں بڑھ چڑھ کر حصہ لیجیے، 13 لاکھ روپے کی ضرورت ہے۔ '.repeat(5).trim()]
};
const NAMES = { short: 'مسجد گنجینے کیجیے', long: 'جامع مسجد نورانی و مدرسہ تعلیم القرآن والحدیث برائے طلبہ و طالبات کورنگی کراچی' };

const FIELDS: Array<[Model<any>, titles: string[], texts: string[]]> = [
  [Project, ['title'], ['description']],
  [GalleryItem, ['title'], ['caption']],
  [Donation, ['donorName'], ['note']],
  [IncomeRecord, ['title', 'source'], ['note']],
  [ExpenseRecord, ['title', 'category'], ['note']],
  [RamadanDonation, ['donorName'], ['note']],
  [RamadanExpense, ['title'], ['note']],
  [FitrahRecord, ['familyName'], ['note']],
  [ShopRecord, ['shopName', 'ownerName'], ['note']],
  [StaffRecord, ['staffName'], ['note']]
];

/** Writes Urdu into every field an admin types. Only for the temporary database of dev-memory.ts, after its sample data. */
export async function writeUrduTexts(kind: Kind) {
  for (const [model, titles, texts] of FIELDS) {
    const groups = new Map<string, number>();
    for (const record of await model.find().lean()) {
      // Records of the same shop or person keep the same name.
      const key = String(record.shopName ?? record.staffName ?? record._id);
      const index = groups.get(key) ?? groups.set(key, groups.size).size - 1;
      const pick = (list: string[]) => list[index % list.length];
      const number = groups.size > TITLES[kind].length ? ` ${index + 1}` : '';
      await model.collection.updateOne({ _id: record._id as never }, { $set: Object.fromEntries([...titles.map((name) => [name, pick(TITLES[kind]) + number]), ...texts.map((name) => [name, pick(TEXTS[kind])])]) });
    }
  }
  const name = NAMES[kind];
  await MasjidSettings.deleteMany({});
  await MasjidSettings.create({ masjidName: name, masjidNameUr: name, address: TITLES[kind][0], addressUr: TITLES[kind][0], phone: '0300 0000000' });
  for (const [part, values] of Object.entries(SAMPLE_CONTENT)) {
    const urdu = Object.entries(values).map(([field, value]) => [field, /(En|Ur)$/.test(field) ? (/^event/.test(field) ? TITLES : TEXTS)[kind].at(-1) : /(Title|Name)$/.test(field) ? TITLES[kind][1] : value]);
    await HomeContent.create({ _id: part, values: Object.fromEntries(urdu) });
  }
  const written = { titleEn: TITLES[kind][0], titleUr: TITLES[kind][0], textEn: TEXTS[kind][0], textUr: TEXTS[kind][0], buttonEn: 'کیجیے', buttonUr: 'کیجیے' };
  await Announcement.collection.updateMany({ style: { $ne: 'Important' } }, { $set: written });
  if (kind === 'long') await Announcement.collection.updateMany({ style: 'Important' }, { $set: Object.fromEntries(Object.entries(SAMPLE_NOTICE).map(([field, value]) => [field, field === 'titleUr' || field === 'bigUr' ? value : `${value} ${value}`])) });
  // On Home the banner's long text is the newest announcement, as on the live site in December 2026.
  await Announcement.collection.updateMany({ style: 'Banner' }, { $set: { createdAt: new Date(Date.now() + 60_000) } });
}
