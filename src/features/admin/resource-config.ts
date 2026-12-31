import { ANNOUNCEMENT_STYLES } from '@/features/announcements/announcement';
import { IMPORTANT, NOTICE_ONLY_FIELDS } from '@/features/announcements/notice';

export type FieldType = 'text' | 'number' | 'textarea' | 'select' | 'url' | 'date' | 'checkbox' | 'media-upload' | 'time';

export type FieldConfig = {
  name: string;
  /** English, also used in the PDFs. The admin panel shows `fields.<name>` in Urdu. */
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[];
  accept?: string;
  /** Fills the whole width of the form. */
  isWide?: boolean;
  /** Too much for the list. It is in View Details, in the search and in the exported file. */
  isDetail?: boolean;
  /** Only records of these styles have it. */
  onlyFor?: readonly string[];
};

/** The fields this record has. */
export const getFieldsOf = (fields: FieldConfig[], record: Record<string, unknown>) => fields.filter(({ onlyFor }) => !onlyFor || onlyFor.includes(String(record.style)));

export type ResourceConfig = {
  key: string;
  title: string;
  apiPath: string;
  fields: FieldConfig[];
  searchKeys: string[];
};

const field = (type: FieldType) => (name: string, label: string, extra: Partial<FieldConfig> = {}): FieldConfig => ({ name, label, type, ...extra });
const text = field('text');
const number = field('number');
const longText = field('textarea');
const select = field('select');
const date = field('date');
const time = field('time');
const media = field('media-upload');
const checkbox = field('checkbox');
const url = field('url');

const required = { required: true };
const detail = { isDetail: true };
const simple = { ...detail, onlyFor: ['Banner', 'Popup'] };
const ATTENDANCE = { options: ['Present', 'Absent'] };
const PERIOD = [number('month', 'Month', required), number('year', 'Year', required)];

const resource = (key: string, title: string, searchKeys: string[], fields: FieldConfig[]): ResourceConfig => ({ key, title, apiPath: `/api/admin/${key}`, searchKeys, fields });

export const adminResources: ResourceConfig[] = [
  resource('prayer-times', 'Prayer Times', ['dateKey', 'notes'], [
    date('dateKey', 'Date', required),
    time('fajr', 'Fajr', required),
    time('zohar', 'Zohar', required),
    time('asr', 'Asr', required),
    time('isha', 'Isha', required),
    time('juma', 'Juma'),
    longText('notes', 'Notes')
  ]),
  resource('income-records', 'Income Records', ['title', 'source', 'date', 'note'], [
    text('title', 'Title', required),
    text('source', 'Source', required),
    date('date', 'Date'),
    number('amount', 'Amount', required),
    ...PERIOD,
    longText('note', 'Note', detail)
  ]),
  resource('expense-records', 'Expense Records', ['title', 'category', 'note'], [
    text('title', 'Title', required),
    text('category', 'Category', required),
    date('date', 'Date'),
    number('amount', 'Amount', required),
    ...PERIOD,
    longText('note', 'Note', detail)
  ]),
  resource('madrasa-records', 'Madrasa Records', ['studentName', 'fatherName', 'contactNumber', 'darja', 'class', 'teacherName'], [
    text('studentName', 'Student Name', required),
    text('fatherName', 'Father Name', required),
    text('contactNumber', 'Contact Number'),
    date('admissionDate', 'Admission Date', detail),
    text('darja', 'Darja'),
    text('class', 'Class'),
    text('teacherName', 'Teacher Name')
  ]),
  resource('mosque-bedding', 'Mosque History', ['itemName', 'category', 'note'], [
    text('itemName', 'Item Name', required),
    select('category', 'Category', { required: true, options: ['Bedding', 'Foundation', 'Expansion', 'Repairs', 'Other'] }),
    number('quantity', 'Quantity', required),
    longText('note', 'Note', detail)
  ]),
  resource('staff-records', 'Imam / Muazzin & Staff', ['staffName', 'role', 'note'], [
    text('staffName', 'Staff Name', required),
    select('role', 'Role', { required: true, options: ['Imam', 'Muazzin', 'Khadim'] }),
    date('dateKey', 'Date'),
    select('fajrAttendance', 'Fajr Attendance', ATTENDANCE),
    select('zoharAttendance', 'Zohar Attendance', ATTENDANCE),
    select('asrAttendance', 'Asr Attendance', ATTENDANCE),
    select('maghribAttendance', 'Maghrib Attendance', ATTENDANCE),
    select('ishaAttendance', 'Isha Attendance', ATTENDANCE),
    longText('note', 'Note', detail)
  ]),
  resource('shop-records', 'Shop Records', ['shopName', 'ownerName', 'contactNumber', 'serialNumber', 'date', 'month', 'year', 'note'], [
    text('shopName', 'Shop Name', required),
    text('ownerName', 'Rental Name', required),
    date('buyDate', 'Date', required),
    ...PERIOD,
    longText('note', 'Note', detail),
    number('monthlyRent', 'Monthly Rent (Rs)', required),
    checkbox('vacated', 'Shop Vacated')
  ]),
  resource('donations', 'Donations', ['donorName', 'date', 'note'], [
    text('donorName', 'Donor Name', required),
    select('type', 'Type', { required: true, options: ['Friday', 'Box', 'Masjid', 'Madrasa', 'Ramadan', 'Fitrah', 'General', 'Project'] }),
    date('date', 'Date'),
    number('amount', 'Amount', required),
    ...PERIOD,
    longText('note', 'Note', detail)
  ]),
  resource('ramadan-donations', 'Ramadan Donations', ['donorName', 'date', 'note'], [
    text('donorName', 'Donor Name', required),
    date('date', 'Date'),
    number('amount', 'Amount', required),
    ...PERIOD,
    longText('note', 'Note', detail)
  ]),
  resource('ramadan-expenses', 'Ramadan Expenses', ['title', 'date', 'note'], [
    text('title', 'Title', required),
    date('date', 'Date'),
    number('amount', 'Amount', required),
    ...PERIOD,
    longText('note', 'Note', detail)
  ]),
  resource('fitrah-records', 'Ramadan Records', ['familyName', 'note'], [
    text('familyName', 'Family Name', required),
    select('type', 'Type', { options: ['Fitrah', 'Zakat'] }),
    number('membersCount', 'Members Count', required),
    number('amount', 'Amount', required),
    number('year', 'Year', required),
    longText('note', 'Note', detail)
  ]),
  resource('projects', 'Projects', ['title', 'description'], [
    text('title', 'Title', required),
    longText('description', 'Description', { ...required, ...detail }),
    select('status', 'Status', { required: true, options: ['Complete', 'Incomplete', 'Upcoming'] }),
    number('targetAmount', 'Target Amount'),
    number('collectedAmount', 'Collected Amount'),
    media('imageUrl', 'Picture', { accept: 'image/*' })
  ]),
  resource('gallery', 'Gallery', ['title', 'caption'], [
    text('title', 'Title', required),
    select('mediaType', 'Media Type', { required: true, options: ['image', 'video'] }),
    media('url', 'Picture or video', { required: true, accept: 'image/*,video/*' }),
    longText('caption', 'Caption'),
    number('order', 'Order')
  ]),
  resource('hero-slides', 'Hero Slides', ['title', 'subtitle'], [
    text('title', 'Title', required),
    longText('subtitle', 'Subtitle'),
    media('imageUrl', 'Image', { required: true, accept: 'image/*' }),
    url('linkUrl', 'Link URL (opens when the title is clicked, optional)'),
    number('order', 'Order'),
    checkbox('active', 'Active')
  ]),
  resource('announcements', 'Announcements', ['titleEn', 'titleUr'], [
    select('style', 'Shown as', { required: true, options: ANNOUNCEMENT_STYLES }),
    checkbox('active', 'Switched on'),
    date('startDate', 'First day', required),
    date('endDate', 'Last day', required),
    text('titleEn', 'Title in English', required),
    text('titleUr', 'Title in Urdu', required),
    longText('textEn', 'Text in English', detail),
    longText('textUr', 'Text in Urdu', detail),
    number('amount', 'Amount in rupees (optional)', simple),
    text('buttonLink', 'Button opens (optional)', simple),
    text('buttonEn', 'Button in English', simple),
    text('buttonUr', 'Button in Urdu', simple),
    ...NOTICE_ONLY_FIELDS.map(({ name, label, isLong }) => (isLong ? longText : text)(name, label, { ...detail, onlyFor: [IMPORTANT] }))
  ]),
  resource('settings', 'Settings', ['masjidName', 'address'], [
    text('masjidName', 'Masjid Name', required),
    text('masjidNameUr', 'Masjid Name in Urdu (optional)'),
    text('madrasaName', 'Madrasa Name'),
    text('madrasaNameUr', 'Madrasa Name in Urdu (optional)'),
    longText('address', 'Address', required),
    longText('addressUr', 'Address in Urdu (optional)'),
    text('phone', 'Phone', required),
    text('email', 'Email'),
    longText('notice', 'Notice'),
    longText('prayerMarquee', 'Prayer Marquee'),
    select('paperSize', 'Report Paper Size', { options: ['A4', 'Letter', 'Legal', 'A5', 'Custom'] }),
    number('paperWidth', 'Custom Paper Width (mm) — used only when Paper Size is Custom'),
    number('paperHeight', 'Custom Paper Height (mm) — used only when Paper Size is Custom')
  ])
];

export function getResourceConfig(key: string) {
  return adminResources.find((resource) => resource.key === key);
}
