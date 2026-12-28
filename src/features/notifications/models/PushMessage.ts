import { Schema } from 'mongoose';
import { TOPICS } from '@/features/notifications/topics';
import { createModel } from '@/server/db/model';

/** Every message that was sent, with how many browsers received it. */
const PushMessageSchema = new Schema(
  {
    topic: { type: String, enum: TOPICS, required: true },
    titleEn: { type: String, required: true },
    bodyEn: { type: String, default: '' },
    titleUr: { type: String, required: true },
    bodyUr: { type: String, default: '' },
    url: { type: String, default: '/' },
    sentBy: { type: String, required: true },
    isAutomatic: { type: Boolean, default: false },
    /** What an automatic message is about, so nothing is announced twice. */
    sourceKey: { type: String },
    status: { type: String, enum: ['sending', 'sent'], default: 'sending' },
    delivered: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    /** Browsers that no longer exist and were taken off the list. */
    removed: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false }
);

PushMessageSchema.index({ sourceKey: 1 }, { unique: true, sparse: true });
PushMessageSchema.index({ createdAt: -1 });

export const PushMessage = createModel('PushMessage', PushMessageSchema);
