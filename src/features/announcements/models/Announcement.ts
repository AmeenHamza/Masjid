import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

const AnnouncementSchema = new Schema(
  {
    style: { type: String, enum: ['Banner', 'Popup'], default: 'Banner' },
    titleEn: { type: String, required: true },
    titleUr: { type: String, required: true },
    textEn: { type: String },
    textUr: { type: String },
    amount: { type: Number },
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
