import { Schema, type Query } from 'mongoose';

/** Matches records that are not deleted, including old ones saved before these fields existed. */
export const NOT_DELETED = { deletedAt: null } as const;

/**
 * Marks records as deleted instead of removing them, and hides them from every
 * query on the model. Reads that need deleted records must ask for them with
 * `.setOptions({ withDeleted: true })`.
 */
export function softDelete(schema: Schema<any>) {
  schema.add({
    deletedAt: { type: Date },
    deletedBy: { type: String },
    /** Shared by records deleted together, so they can be restored together. */
    deleteGroup: { type: String },
    /** Shop records only: the balance carried into this month when it was deleted. */
    deletedOpeningBalance: { type: Number }
  });

  schema.pre(/^(find|count|distinct|update|replace)/, function (this: Query<unknown, unknown>) {
    if (!(this.getOptions() as { withDeleted?: boolean }).withDeleted) this.where(NOT_DELETED);
  });

  schema.pre('aggregate', function () {
    this.pipeline().unshift({ $match: NOT_DELETED });
  });
}
