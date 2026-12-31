import { Schema } from 'mongoose';
import { ANNOUNCEMENT_STYLES } from '@/features/announcements/announcement';
import { IMPORTANT, NOTICE_ONLY_FIELDS } from '@/features/announcements/notice';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const AnnouncementSchema = new Schema(
  {
    style: { type: String, enum: ANNOUNCEMENT_STYLES, default: 'Banner' },
    titleEn: { type: String, required(this: { style?: string }) { return this.style !== IMPORTANT; } },
    titleUr: { type: String, required: true },
    textEn: { type: String },
    textUr: { type: String },
    amount: { type: Number },
    ...Object.fromEntries(NOTICE_ONLY_FIELDS.map(({ name }) => [name, { type: String }])),
    buttonEn: { type: String },
    buttonUr: { type: String },
    buttonLink: { type: String },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    active: { type: Boolean, default: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  { timestamps: true, versionKey: false }
);

AnnouncementSchema.plugin(softDelete);
AnnouncementSchema.index({ endDate: -1 });

export const Announcement = createModel('Announcement', AnnouncementSchema);
