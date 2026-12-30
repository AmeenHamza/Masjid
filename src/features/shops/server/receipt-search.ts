import 'server-only';
import { matchesReceiptNumber, type ReceiptNumber } from '@/features/shops/receipt-number';
import { ShopRecord } from '@/features/shops/models/ShopRecord';

type Row = { _id: unknown; serialNumber?: string; deletedAt?: Date | null };

/** Looks through every month of every shop. Also counts what the admin cannot see, so "not found" can be explained. */
export async function findShopRecordsByReceipt(searched: ReceiptNumber) {
  const rows = await ShopRecord.find()
    .setOptions({ withDeleted: true })
    .select('serialNumber deletedAt')
    .lean<Row[]>();
  const matches = rows.filter((row) => matchesReceiptNumber(row.serialNumber, searched));
  const visible = matches.filter((row) => !row.deletedAt);

  return {
    items: visible.length
      ? await ShopRecord.find({ _id: { $in: visible.map((row) => row._id) } }).sort({ year: -1, month: -1 }).lean()
      : [],
    deleted: matches.length - visible.length,
    withoutNumber: rows.filter((row) => !row.deletedAt && !row.serialNumber).length
  };
}
