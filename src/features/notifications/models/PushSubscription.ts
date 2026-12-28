import { Schema, type Types } from 'mongoose';
import { TOPICS, type Topic } from '@/features/notifications/topics';
import { createModel } from '@/server/db/model';

export type StoredSubscription = {
  _id: Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  topics: Topic[];
  locale: 'en' | 'ur';
  failures?: number;
};

/** One browser that asked for notifications. Nothing in it says who the person is. */
const PushSubscriptionSchema = new Schema(
  {
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    topics: { type: [{ type: String, enum: TOPICS }], required: true },
    locale: { type: String, enum: ['en', 'ur'], default: 'en' },
    /** Failed messages in a row. */
    failures: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false }
);

PushSubscriptionSchema.index({ topics: 1 });

export const PushSubscription = createModel('PushSubscription', PushSubscriptionSchema);
