import { Schema } from 'mongoose';
import { createModel, auditedFields } from '@/server/db/model';
import { softDelete } from '@/server/db/soft-delete';

// Only an admin marks attendance. Null means that nobody marked this prayer; a field that is
// left out completely is stored as Absent, as it always was.
const attendanceStatusField = {
  type: String,
  enum: ['Present', 'Absent', null],
  default: 'Absent'
};

const StaffRecordSchema = new Schema(
  {
    staffName: { type: String, required: true, trim: true },
    // Role is stored as a free string so that admin-created custom roles
    // (in addition to Imam / Muazzin / Khadim) are supported.
    role: { type: String, required: true, trim: true },
    dateKey: { type: Date, required: true },
    fajrAttendance: attendanceStatusField,
    zoharAttendance: attendanceStatusField,
    asrAttendance: attendanceStatusField,
    maghribAttendance: attendanceStatusField,
    ishaAttendance: attendanceStatusField,
    note: { type: String },
    ...auditedFields
  },
  {
    timestamps: true,
    versionKey: false
  }
);

StaffRecordSchema.index({ staffName: 1, role: 1, dateKey: 1 });
StaffRecordSchema.index({ role: 1, dateKey: -1 });

StaffRecordSchema.plugin(softDelete);

export const StaffRecord = createModel('StaffRecord', StaffRecordSchema);
