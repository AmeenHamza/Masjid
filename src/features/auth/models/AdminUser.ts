import { Schema } from 'mongoose';
import { createModel } from '@/server/db/model';

const AdminUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin'], default: 'admin' },
    /** Accounts created before this field existed have none, and are super admins. */
    accessLevel: { type: String, enum: ['super', 'limited'] },
    /** What a limited user may do, e.g. "shop-records:edit". Ignored for super admins. */
    permissions: { type: [String], default: undefined },
    disabled: { type: Boolean },
    /** Raised to sign the user out everywhere, e.g. after a password change. */
    sessionVersion: { type: Number },
    avatarUrl: { type: String },
    addedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export type StoredAdminUser = {
  _id: { toString(): string };
  name: string;
  email: string;
  passwordHash: string;
  accessLevel?: 'super' | 'limited';
  permissions?: string[];
  disabled?: boolean;
  sessionVersion?: number;
  createdAt?: Date;
};

/** The accounts that can manage everything. Matches old accounts without the newer fields. */
export const ACTIVE_SUPER_ADMIN = { accessLevel: { $ne: 'limited' }, disabled: { $ne: true } } as const;

export const AdminUser = createModel('AdminUser', AdminUserSchema);
