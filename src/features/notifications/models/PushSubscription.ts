import { Schema, type Types } from 'mongoose';
import { TOPICS, type Topic } from '@/features/notifications/topics';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';
import type { Reminders } from '@/features/notifications/reminders';
import { createModel } from '@/server/db/model';

export type StoredSubscription = {
  _id: Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  topics: Topic[];
  locale: 'en' | 'ur';
  failures?: number;
  reminders?: Reminders;
  reminded?: Partial<Record<PrayerKey, string>>;
};

/** One browser that asked for notifications. Nothing in it says who the person is. */
const PushSubscriptionSchema = new Schema(
  {
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    topics: { type: [{ type: String, enum: TOPICS }], required: true },
    locale: { type: String, enum: ['en', 'ur'], default: 'en' },
    /** Before which prayers, and how long before. Absent for those who only chose topics. */
    reminders: { type: new Schema({ prayers: { type: [{ type: String, enum: PRAYERS }], default: [] }, minutes: { type: Number, default: 15 } }, { _id: false }) },
    /** The last day a reminder went out, for each prayer: nobody is reminded twice. */
    reminded: { type: new Schema(Object.fromEntries(PRAYERS.map((prayer) => [prayer, { type: String }])), { _id: false }) },
    /** Failed messages in a row. */
    failures: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false }
);

PushSubscriptionSchema.index({ topics: 1 });
PushSubscriptionSchema.index({ 'reminders.prayers': 1 });

export const PushSubscription = createModel('PushSubscription', PushSubscriptionSchema);
