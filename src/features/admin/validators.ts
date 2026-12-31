import { z } from 'zod';
import { ANNOUNCEMENT_STYLES } from '@/features/announcements/announcement';
import { NOTICE_ONLY_FIELDS } from '@/features/announcements/notice';
import { getTodayKey } from '@/lib/calculations';

export const prayerTimesSchema = z.object({
  dateKey: z.string().min(1),
  fajr: z.string().min(1),
  zohar: z.string().min(1),
  asr: z.string().min(1),
  maghrib: z.string().optional(),
  isha: z.string().min(1),
  juma: z.string().optional(),
  notes: z.string().optional()
});

export const incomeRecordSchema = z.object({
  title: z.string().min(1),
  source: z.string().min(1),
  date: z.string().optional(),
  amount: z.number().min(0),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  note: z.string().optional()
});

export const expenseRecordSchema = z.object({
  title: z.string().min(1),
  category: z.string().min(1),
  date: z.string().optional(),
  amount: z.number().min(0),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  note: z.string().optional()
});

export const madrasaRecordSchema = z.object({
  studentName: z.string().min(1),
  fatherName: z.string().min(1),
  contactNumber: z.string().optional(),
  admissionDate: z.string().optional(),
  darja: z.string().optional(),
  class: z.string().optional(),
  teacherName: z.string().optional()
});

export const mosqueBeddingSchema = z.object({
  itemName: z.string().min(1),
  category: z.enum(['Bedding', 'Foundation', 'Expansion', 'Repairs', 'Other']),
  quantity: z.number().int().min(0),
  note: z.string().optional()
});

/** Null: nobody marked this prayer. */
const staffAttendanceStatus = z.enum(['Present', 'Absent']).nullable().default('Absent');

export const staffRecordSchema = z.object({
  staffName: z.string().min(1),
  // Role is a free string to support admin-defined custom roles in addition
  // to Imam / Muazzin / Khadim.
  role: z.string().min(1),
  dateKey: z.coerce.date().default(() => new Date(getTodayKey())),
  fajrAttendance: staffAttendanceStatus,
  zoharAttendance: staffAttendanceStatus,
  asrAttendance: staffAttendanceStatus,
  maghribAttendance: staffAttendanceStatus,
  ishaAttendance: staffAttendanceStatus,
  note: z.string().optional()
});

export const customRoleSchema = z.object({
  name: z.string().min(1).max(60)
});

export const shopRecordSchema = z.object({
  shopName: z.string().min(1),
  ownerName: z.string().min(1),
  contactNumber: z.string().optional(),
  buyDate: z.coerce.date(),
  date: z.string().optional(),
  buyRate: z.number().min(0).optional(),
  debtAmount: z.number().min(0).optional(),
  monthlyRent: z.number().min(0),
  monthsDue: z.coerce.number().int().min(0).optional(),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  paymentStatus: z.enum(['Clear', 'Due', 'Partial']).optional(),
  paymentAmount: z.number().min(0).optional(),
  previousBalance: z.number().min(0).optional(),
  serialNumber: z.string().optional(),
  rentHistory: z.record(z.string(), z.any()).optional(),
  vacated: z.boolean().optional(),
  note: z.string().optional()
});

export const donationSchema = z.object({
  donorName: z.string().min(1),
  type: z.enum(['Friday', 'Box', 'Masjid', 'Madrasa', 'Ramadan', 'Fitrah', 'General', 'Project']),
  date: z.string().optional(),
  amount: z.number().min(0),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  note: z.string().optional()
});

export const ramadanDonationSchema = z.object({
  donorName: z.string().min(1),
  date: z.string().optional(),
  amount: z.number().min(0),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  note: z.string().optional()
});

export const ramadanExpenseSchema = z.object({
  title: z.string().min(1),
  amount: z.number().min(0),
  date: z.string().optional(),
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
  note: z.string().optional()
});

export const fitrahRecordSchema = z.object({
  familyName: z.string().min(1),
  type: z.enum(['Fitrah', 'Zakat']).optional(),
  membersCount: z.number().int().min(1),
  amount: z.number().min(0),
  year: z.number().int(),
  note: z.string().optional()
});

/** A web address, or a file of this site such as /sample/sample-courtyard.jpg. Nothing else can be opened safely. */
export const fileAddress = z.string().trim().refine(
  (value) => /^\/(?![\/\\])/.test(value) || (/^https?:\/\//i.test(value) && URL.canParse(value)),
  'Enter a full web address that starts with https://'
);

export const projectSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  status: z.enum(['Complete', 'Incomplete', 'Upcoming']),
  targetAmount: z.number().min(0).default(0),
  collectedAmount: z.number().min(0).default(0),
  imageUrl: fileAddress.optional().or(z.literal('')),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional()
});

export const galleryItemSchema = z.object({
  title: z.string().min(1),
  mediaType: z.enum(['image', 'video']),
  url: fileAddress,
  // .optional() only allows undefined, not an empty string, so a form
  // field left blank (submitted as '') would fail validation - allow '' too.
  thumbnailUrl: fileAddress.optional().or(z.literal('')),
  caption: z.string().optional(),
  order: z.number().int().default(0)
});

export const heroSlideSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  imageUrl: fileAddress,
  // Same as thumbnailUrl above: leaving "Link URL" blank in the admin form
  // submits '', which .optional() alone would reject.
  linkUrl: fileAddress.optional().or(z.literal('')),
  order: z.number().int().default(0),
  active: z.boolean().default(true)
});

const noticeFields = Object.fromEntries(NOTICE_ONLY_FIELDS.map(({ name, max }) => [name, z.string().trim().max(max).optional()]));

/** Which titles are needed depends on the style, see `getMissingTitles`. */
export const announcementSchema = z.object({
  ...noticeFields,
  style: z.enum(ANNOUNCEMENT_STYLES),
  titleEn: z.string().trim().max(120).default(''),
  titleUr: z.string().trim().min(1).max(120),
  textEn: z.string().trim().max(1000).optional(),
  textUr: z.string().trim().max(1000).optional(),
  amount: z.number().min(0).optional(),
  buttonEn: z.string().trim().max(40).optional(),
  buttonUr: z.string().trim().max(40).optional(),
  buttonLink: fileAddress.optional().or(z.literal('')),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  active: z.boolean().default(true)
});

export const settingsSchema = z.object({
  masjidName: z.string().min(1),
  masjidNameUr: z.string().optional(),
  madrasaName: z.string().optional(),
  madrasaNameUr: z.string().optional(),
  address: z.string().min(1),
  addressUr: z.string().optional(),
  phone: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  notice: z.string().optional(),
  prayerMarquee: z.string().optional(),
  logoUrl: z.string().url().optional(),
  heroHeading: z.string().optional(),
  heroSubheading: z.string().optional(),
  paperSize: z.enum(['A4', 'Letter', 'Legal', 'A5', 'Custom']).optional(),
  paperWidth: z.number().min(50).max(2000).optional(),
  paperHeight: z.number().min(50).max(2000).optional()
});

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});
