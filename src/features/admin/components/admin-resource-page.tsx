'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ColumnDef } from '@tanstack/react-table';
import { Loader2, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/features/admin/components/data-table';
import { getResourceConfig } from '@/features/admin/resource-config';
import { ResourceForm } from '@/features/admin/components/resource-form';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  buildPeriodLabel,
  formatCurrency,
  formatDate,
  getBalanceLevel,
  getCurrentPeriod,
  getLatestRecordPerShop,
  getMonthName,
  getNextPeriod,
  getOpeningBalance,
  getPeriodRank,
  getShopKey,
  getTodayKey,
  isInPeriod,
  sumAmounts,
  sumBy,
  sumLatestBalances,
  toDateKey
} from '@/lib/calculations';
import { ConfirmDeleteDialog, type DeleteTarget } from '@/features/admin/components/confirm-delete-dialog';
import { getRecordLabel } from '@/features/admin/components/record-label';
import { showRecalculatedMonths, type RentChangeResponse } from '@/features/shops/components/recalculated-toast';
import { ShopBalanceSummary } from '@/features/shops/components/shop-balance-summary';
import { buildShopReportTotals, SHOP_REPORT_COLUMNS, summarizeShopBalances } from '@/features/shops/shop-report';
import { ShopDetailsModal } from '@/features/shops/components/shop-details-modal';
import { RecordDetailsModal } from '@/features/admin/components/record-details-modal';
import { StaffManagePanel } from '@/features/staff/components/staff-manage-panel';
import { buildMonthlyReportPdf, type ReportColumn } from '@/features/reports/monthly-report-pdf';

const BALANCE_COLORS = { green: 'text-emerald-700', amber: 'text-amber-600', red: 'text-rose-600' };

function getLatestShopRecord(records: Record<string, unknown>[], shopKey: string): Record<string, unknown> | undefined {
  return getLatestRecordPerShop(records.filter((record) => getShopKey(record) === shopKey))[0];
}

/** The entry whose rent applies to a month: that month's own, else the newest one before it. */
function getRentRecordForMonth(records: Record<string, unknown>[], shopKey: string, period: { month: number; year: number }) {
  const upToMonth = records.filter((record) => getPeriodRank(record) <= getPeriodRank(period));
  return getLatestShopRecord(upToMonth, shopKey) ?? getLatestShopRecord(records, shopKey);
}

type ShopSaveResponse = (NonNullable<RentChangeResponse> & { ok?: boolean; item?: Record<string, unknown>; message?: string }) | null;

/** Newest first; staff records carry a date, older ones may only have createdAt. */
function getRecordDateRank(record: Record<string, unknown>) {
  return toDateKey(record.dateKey ?? record.createdAt) ?? '';
}

function getNewRecordDefaults(resourceKey: string) {
  const { month: currentMonth, year: currentYear } = getCurrentPeriod();
  const todayKey = getTodayKey();

  if (resourceKey === 'income-records' || resourceKey === 'expense-records' || resourceKey === 'donations' || resourceKey === 'ramadan-donations' || resourceKey === 'ramadan-expenses') {
    if (resourceKey === 'income-records' || resourceKey === 'expense-records') {
      return { date: todayKey, month: currentMonth, year: currentYear, amount: 0 };
    }

    return { date: todayKey, month: currentMonth, year: currentYear, amount: 0 };
  }

  if (resourceKey === 'fitrah-records') {
    return { year: currentYear, amount: 0, membersCount: 1 };
  }

  if (resourceKey === 'prayer-times') {
    return { dateKey: todayKey };
  }

  if (resourceKey === 'projects') {
    return { status: 'Incomplete', targetAmount: 0, collectedAmount: 0 };
  }

  if (resourceKey === 'gallery') {
    return { mediaType: 'image', order: 0 };
  }

  if (resourceKey === 'hero-slides') {
    return { order: 0, active: true };
  }

  if (resourceKey === 'shop-records') {
    return {
      date: todayKey,
      buyDate: todayKey,
      monthsDue: 0,
      paymentStatus: 'Clear',
      buyRate: 0,
      debtAmount: 0,
      monthlyRent: 0,
      month: currentMonth,
      year: currentYear
    };
  }

  if (resourceKey === 'staff-records') {
    return {
      dateKey: todayKey
    };
  }

  return {};
}

export default function AdminResourcePage() {
  const params = useParams<{ resource: string }>();
  const t = useTranslations('admin');
  const resource = getResourceConfig(params.resource);
  if (!resource) return <Card>{t('unknownResource')}</Card>;
  return <AdminResourceManager key={resource.key} resource={resource} />;
}

function AdminResourceManager({ resource }: { resource: NonNullable<ReturnType<typeof getResourceConfig>> }) {
  const t = useTranslations('admin');
  const tToast = useTranslations('toast');
  const tCommon = useTranslations('common');
  const tSections = useTranslations('sections');
  const locale = useLocale();
  const tPrayers = useTranslations('prayers');
  const tUnavailable = useTranslations('unavailable');
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [filterMonth, setFilterMonth] = useState<number>(0);
  const [filterYear, setFilterYear] = useState<number>(0);
  const [filterClass, setFilterClass] = useState<string>('');
  const [filterShopName, setFilterShopName] = useState<string>('');
  const [filterOwnerName, setFilterOwnerName] = useState<string>('');
  const [selected, setSelected] = useState<Record<string, unknown> | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formResetToken, setFormResetToken] = useState(0);
  const [prayerTimesDialogOpen, setPrayerTimesDialogOpen] = useState(false);
  const [shopDetailsOpen, setShopDetailsOpen] = useState(false);
  const [selectedShopForDetails, setSelectedShopForDetails] = useState<Record<string, unknown> | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedForDetails, setSelectedForDetails] = useState<Record<string, unknown> | null>(null);
  const [detailsHistoryRecords, setDetailsHistoryRecords] = useState<Record<string, unknown>[]>([]);
  const [disabledFields, setDisabledFields] = useState<string[]>([]);
  const [newStaffMode, setNewStaffMode] = useState(false);
  const [paymentShopId, setPaymentShopId] = useState<string>('');
  const [paymentMonth, setPaymentMonth] = useState<number>(() => getCurrentPeriod().month);
  const [paymentYear, setPaymentYear] = useState<number>(() => getCurrentPeriod().year);
  const [paymentDate, setPaymentDate] = useState<string>(() => getTodayKey());
  const [paymentPreviousBalance, setPaymentPreviousBalance] = useState<string>('');
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isPaymentSubmitting, setIsPaymentSubmitting] = useState(false);
  const [serialSearchInput, setSerialSearchInput] = useState('');
  const [isSerialSearching, setIsSerialSearching] = useState(false);
  const [serialSearchError, setSerialSearchError] = useState<string | null>(null);
  const [staffCreateRequestToken, setStaffCreateRequestToken] = useState(0);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [reportSiteTitle, setReportSiteTitle] = useState('Masjid');
  const [reportPaperSettings, setReportPaperSettings] = useState<{ paperSize?: 'A4' | 'Letter' | 'Legal' | 'A5' | 'Custom'; paperWidth?: number; paperHeight?: number }>({});

  useEffect(() => {
    fetch('/api/public/settings')
      .then((res) => res.json())
      .then((data) => {
        setReportSiteTitle(data?.masjidName || 'Masjid');
        setReportPaperSettings({ paperSize: data?.paperSize, paperWidth: data?.paperWidth, paperHeight: data?.paperHeight });
      })
      .catch(() => {});
  }, []);

  async function loadItems(): Promise<Record<string, unknown>[]> {
    setLoading(true);
    try {
      const response = await fetch(resource.apiPath, { credentials: 'include' });
      const data = await response.json();
      // An empty list here would look as if every record were gone.
      if (!response.ok) throw new Error();
      const nextItems = data.items || [];
      setItems(nextItems);
      setLoadFailed(false);
      if (resource.key === 'settings') {
        setSelected(nextItems[0] || {});
      }
      return nextItems;
    } catch {
      setLoadFailed(true);
      toast.error(tToast('failedToLoadData'));
      return [];
    } finally {
      setLoading(false);
    }
  }

  function handlePaymentShopChange(shopKey: string) {
    setPaymentShopId(shopKey);
    setEditingPaymentId(null);
    const shop = getLatestShopRecord(items, shopKey);
    setPaymentPreviousBalance(shop ? String(shop.debtAmount ?? 0) : '');
    setPaymentAmount('');
    setPaymentNote('');
    const current = getCurrentPeriod();
    const period = shop
      ? getNextPeriod({ month: Number(shop.month || current.month), year: Number(shop.year || current.year) })
      : current;
    setPaymentMonth(period.month);
    setPaymentYear(period.year);
    setPaymentDate(getTodayKey());
    setPaymentError(null);
  }

  // The balance brought in belongs to the chosen month, so choosing an earlier
  // month must not carry in what is owed today.
  function handlePaymentPeriodChange(period: { month: number; year: number }) {
    setPaymentMonth(period.month);
    setPaymentYear(period.year);
    if (!paymentShopId) return;
    const account = items.filter((record) => getShopKey(record) === paymentShopId);
    const saved = account.find((record) => isInPeriod(record, period));
    setPaymentPreviousBalance(String(saved?.previousBalance ?? getOpeningBalance(account, period)));
  }

  // Loads one specific past payment record into the "Update Shop Rent
  // Payment" form for correction, instead of always starting a fresh
  // payment - lets a wrong entry for an individual month be fixed in place.
  function startEditPayment(record: Record<string, unknown>) {
    setShopDetailsOpen(false);
    setPaymentShopId(getShopKey(record));
    setEditingPaymentId(String(record._id));
    setPaymentPreviousBalance(String(record.previousBalance ?? 0));
    setPaymentAmount(String(record.paymentAmount ?? 0));
    setPaymentNote(String(record.note ?? ''));
    setPaymentMonth(Number(record.month) || getCurrentPeriod().month);
    setPaymentYear(Number(record.year) || getCurrentPeriod().year);
    const rawDate = String(record.date || record.buyDate || '');
    setPaymentDate(toDateKey(rawDate) ?? getTodayKey());
    setPaymentError(null);
  }

  function cancelEditPayment() {
    handlePaymentShopChange('');
  }

  async function saveShopPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPaymentError(null);
    setIsPaymentSubmitting(true);

    // The rent of the month being saved, not today's: correcting an old month
    // after a rent increase must keep the old rent.
    const shop = getRentRecordForMonth(items, paymentShopId, { month: paymentMonth, year: paymentYear });
    if (!shop) {
      setPaymentError('Please select a valid shop.');
      setIsPaymentSubmitting(false);
      return;
    }

    const previousBalance = Number(paymentPreviousBalance || 0);
    const currentMonthlyRent = Number(shop.monthlyRent || 0);
    const payload = {
      shopName: String(shop.shopName || ''),
      ownerName: String(shop.ownerName || ''),
      buyDate: String(shop.buyDate ?? shop.date ?? getTodayKey()),
      monthlyRent: currentMonthlyRent,
      month: paymentMonth,
      year: paymentYear,
      previousBalance,
      paymentAmount: Math.max(0, Number(paymentAmount || 0)),
      date: paymentDate,
      note: paymentNote?.trim() ? String(paymentNote).trim() : String(shop.note ?? '')
    };

    try {
      // POST adds the month, or corrects it if it is already recorded. The
      // server works out the balance and status and updates later months.
      const response = await fetch(currentResource.apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
      });

      const responseData = await response.json().catch(() => null) as ShopSaveResponse;
      if (!response.ok || !responseData?.ok) {
        setPaymentError(responseData?.message || 'Unable to update shop payment.');
        return;
      }

      await loadItems();
      setSelectedShopForDetails(responseData.item ?? shop);
      setShopDetailsOpen(true);
      setPaymentShopId('');
      setEditingPaymentId(null);
      setPaymentPreviousBalance('');
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentMonth(getCurrentPeriod().month);
      setPaymentYear(getCurrentPeriod().year);
      setPaymentDate(getTodayKey());
      setPaymentError(null);
      toast.success(tToast('updatedSuccessfully'));
      showRecalculatedMonths(responseData);
    } catch {
      setPaymentError('Unable to update shop payment.');
    } finally {
      setIsPaymentSubmitting(false);
    }
  }

  async function searchShopBySerial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSerialSearchError(null);

    const trimmed = serialSearchInput.trim();
    if (!trimmed) {
      setSerialSearchError('Please enter a serial number.');
      return;
    }

    setIsSerialSearching(true);
    try {
      const response = await fetch(`${currentResource.apiPath}?serial=${encodeURIComponent(trimmed)}`, {
        credentials: 'include'
      });
      const data = await response.json().catch(() => null) as { ok?: boolean; item?: Record<string, unknown> | null; found?: boolean; message?: string } | null;

      if (!response.ok || !data?.ok || !data.found || !data.item) {
        setSerialSearchError('This record does not exist in the system. Please check the serial number and try again.');
        return;
      }

      const foundRecord = data.item;
      setSelectedShopForDetails(foundRecord);
      setShopDetailsOpen(true);
      toast.success('Record found.');
    } catch {
      setSerialSearchError('Unable to search right now. Please try again.');
    } finally {
      setIsSerialSearching(false);
    }
  }

  useEffect(() => {
    void loadItems();
    setFilterMonth(0);
    setFilterYear(0);
    setFilterClass('');
    setFilterShopName('');
    setFilterOwnerName('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);

  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    if (!resource || !items[0]) return [];
    const hiddenKeys = new Set(['_id', '__v', 'addedBy', 'createdAt', 'updatedAt', 'deletedAt', 'deletedBy', 'deleteGroup', 'deletedOpeningBalance']);

    if (resource.key === 'shop-records') {
      return [
        {
          id: 'serial',
          header: '#',
          cell: ({ row }: { row: { index: number } }) => row.index + 1
        },
        {
          accessorKey: 'serialNumber',
          header: 'Serial No.',
          cell: ({ getValue }: { getValue: () => unknown }) => (
            <span className="block max-w-[160px] break-words font-medium text-amber-700">{String(getValue() ?? '-')}</span>
          )
        },
        {
          accessorKey: 'shopName',
          header: 'Shop Name',
          cell: ({ getValue }: { getValue: () => unknown }) => (
            <span className="block max-w-[260px] break-words">{String(getValue() ?? '')}</span>
          )
        },
        {
          accessorKey: 'ownerName',
          header: 'Tenant Name',
          cell: ({ getValue }: { getValue: () => unknown }) => (
            <span className="block max-w-[260px] break-words">{String(getValue() ?? '')}</span>
          )
        },
        {
          accessorKey: 'vacated',
          header: 'Status',
          cell: ({ row }: { row: { original: Record<string, unknown> } }) => (
            row.original.vacated ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">Vacated</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">Active</span>
            )
          )
        },
        {
          accessorKey: 'paymentAmount',
          header: 'Payment Received',
          cell: ({ getValue }: { getValue: () => unknown }) => (
            <span className="block max-w-[260px] break-words">{formatCurrency(Number(getValue() ?? 0))}</span>
          )
        },
        {
          id: 'lastPayment',
          header: 'Last Recorded',
          cell: ({ row }: { row: { original: Record<string, unknown> } }) => {
            const month = row.original.month;
            const year = row.original.year;
            if (!month || !year) return <span>-</span>;
            const monthLabel = getMonthName(month).slice(0, 3);
            return <span className="whitespace-nowrap">{monthLabel} {String(year)}</span>;
          }
        },
        {
          accessorKey: 'debtAmount',
          header: 'Shop Balance',
          cell: ({ row }: { row: { original: Record<string, unknown> } }) => {
            const amount = Number(row.original.debtAmount ?? 0);
            const colorClass = BALANCE_COLORS[getBalanceLevel(amount, row.original.monthlyRent)];
            return (
              <span className={`block whitespace-nowrap font-semibold ${colorClass}`}>
                {formatCurrency(amount)}
              </span>
            );
          }
        }
      ];
    }

    const fieldByName = new Map(resource?.fields.map((field) => [field.name, field]) ?? []);

    return Object.keys(items[0]).filter((key) => !hiddenKeys.has(key)).map((key) => ({
      accessorKey: key,
      header: key,
      cell: ({ getValue }: { getValue: () => unknown }) => {
        const rawValue = getValue();

        if (fieldByName.get(key)?.type === 'date') {
          return <span className="block max-w-[260px] break-words">{formatDate(rawValue)}</span>;
        }

        const value = String(rawValue ?? '');

        if (key.toLowerCase().includes('url')) {
          const displayText = value.length > 65 ? `${value.slice(0, 65)}...` : value;
          return (
            <a href={value} target="_blank" rel="noreferrer" className="block max-w-[260px] break-all text-xs text-emerald-700 underline decoration-dotted underline-offset-2 hover:text-emerald-600" title={value}>
              {displayText}
            </a>
          );
        }

        return <span className="block max-w-[260px] break-words">{value}</span>;
      }
    }));
  }, [items, resource]);

  const currentResource = resource;
  const isSettingsResource = currentResource.key === 'settings';
  const isPrayerTimesResource = currentResource.key === 'prayer-times';
  const isNewStaffCreation = currentResource.key === 'staff-records' && newStaffMode && !selected?._id;
  // Brand-new staff creation only takes name, role, start date and a note —
  // attendance is fully automatic, so those five per-prayer fields are only
  // ever shown/edited later through "Add Attendance" or "Edit".
  const staffCreateOnlyFieldNames = new Set(['staffName', 'role', 'dateKey', 'note']);
  const mainFormFields = isNewStaffCreation
    ? currentResource.fields.filter((field) => staffCreateOnlyFieldNames.has(field.name))
    : currentResource.fields;
  const selectedPaymentShop = getLatestShopRecord(items, paymentShopId);
  const paymentRent = Number(getRentRecordForMonth(items, paymentShopId, { month: paymentMonth, year: paymentYear })?.monthlyRent ?? 0);
  const currentDueAmount = Number(paymentPreviousBalance || 0) + paymentRent;
  const managingResourcesText = t('managingResources', { resource: locale === 'ur' ? tSections(resource.key) : currentResource.title.toLowerCase() });
  const selectedPaymentMonthLabel = getMonthName(paymentMonth);

  // Month/Year filter: shown for any resource whose records actually carry
  // month + year fields, except shop-records and staff-records which already
  // have their own dedicated filtering/grouping flows.
  const supportsMonthYearFilter = currentResource.key !== 'shop-records'
    && currentResource.key !== 'staff-records'
    && currentResource.fields.some((field) => field.name === 'month')
    && currentResource.fields.some((field) => field.name === 'year');
  const isMadrasaResource = currentResource.key === 'madrasa-records';

  const filterYearOptions = useMemo(() => {
    const years = new Set<number>();
    items.forEach((item) => {
      const year = Number(item.year);
      if (Number.isInteger(year) && year > 0) years.add(year);
    });
    years.add(getCurrentPeriod().year);
    return Array.from(years).sort((a, b) => b - a);
  }, [items]);

  const filterClassOptions = useMemo(() => {
    if (!isMadrasaResource) return [] as string[];
    const values = new Set<string>();
    items.forEach((item) => {
      const value = String(item.class ?? '').trim();
      if (value) values.add(value);
    });
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [items, isMadrasaResource]);

  const filteredItems = useMemo(() => {
    if (isMadrasaResource) {
      if (!filterClass) return items;
      return items.filter((item) => String(item.class ?? '').trim() === filterClass);
    }
    if (!supportsMonthYearFilter) return items;
    return items.filter((item) => {
      const matchesMonth = !filterMonth || Number(item.month) === filterMonth;
      const matchesYear = !filterYear || Number(item.year) === filterYear;
      return matchesMonth && matchesYear;
    });
  }, [items, isMadrasaResource, filterClass, supportsMonthYearFilter, filterMonth, filterYear]);
  // The API returns the active timetable first; the rest are kept as history.
  const latestPrayerTimesRecord = isPrayerTimesResource ? items[0] : undefined;
  const shopSummaryItems = useMemo(
    () => getLatestRecordPerShop(items).sort((a, b) => getPeriodRank(b) - getPeriodRank(a)),
    [items]
  );

  const staffSummaryItems = useMemo(() => {
    const grouped = new Map<string, Record<string, unknown>>();

    items.forEach((record) => {
      const name = String(record.staffName ?? '').trim();
      const role = String(record.role ?? '').trim();
      if (!name) return;
      const key = `${name}|${role}`;

      const existing = grouped.get(key);

      if (!existing || getRecordDateRank(record) > getRecordDateRank(existing)) {
        grouped.set(key, record);
      }
    });

    return Array.from(grouped.values()).sort((a, b) => getRecordDateRank(b).localeCompare(getRecordDateRank(a)));
  }, [items]);

  // Shop records aren't covered by the generic month/year filter above (the
  // main table shows one summary row per shop, not raw payments), so the
  // monthly rent report gets its own filtered view straight off the raw
  // payment records.
  const filterShopNameOptions = useMemo(() => {
    if (currentResource.key !== 'shop-records') return [] as string[];
    const values = new Set<string>();
    items.forEach((item) => {
      const value = String(item.shopName ?? '').trim();
      if (value) values.add(value);
    });
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [items, currentResource.key]);

  const filterOwnerNameOptions = useMemo(() => {
    if (currentResource.key !== 'shop-records') return [] as string[];
    const values = new Set<string>();
    items.forEach((item) => {
      if (filterShopName && String(item.shopName ?? '').trim() !== filterShopName) return;
      const value = String(item.ownerName ?? '').trim();
      if (value) values.add(value);
    });
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [items, currentResource.key, filterShopName]);

  const shopReportItems = useMemo(() => {
    if (currentResource.key !== 'shop-records') return [];
    return items.filter((item) => {
      const matchesMonth = !filterMonth || Number(item.month) === filterMonth;
      const matchesYear = !filterYear || Number(item.year) === filterYear;
      const matchesShop = !filterShopName || String(item.shopName ?? '').trim() === filterShopName;
      const matchesOwner = !filterOwnerName || String(item.ownerName ?? '').trim() === filterOwnerName;
      return matchesMonth && matchesYear && matchesShop && matchesOwner;
    });
  }, [items, currentResource.key, filterMonth, filterYear, filterShopName, filterOwnerName]);

  // Any non-empty filtered result can generate a report - a specific Name
  // gives an individual tenant's report, a specific Shop (with Name left on
  // "All") covers that shop's whole history, and Month/Year alone with both
  // left on "All" gives a bulk report across every shop for that period.
  const shopReportReady = shopReportItems.length > 0;
  const shopReportChosen = items.filter((item) =>
    (!filterShopName || String(item.shopName ?? '').trim() === filterShopName) &&
    (!filterOwnerName || String(item.ownerName ?? '').trim() === filterOwnerName)
  );
  const isAllShops = !filterShopName && !filterOwnerName;
  // Header reflects the filter exactly: which shop(s) and which period,
  // e.g. "SHOP-01 — August 2026" or "SHOP-01 — All Records" or
  // "All Shops — All Records".
  const shopReportHeaderLabel = `${filterShopName || 'All Shops'} — ${buildPeriodLabel(filterMonth, filterYear)}`;

  function downloadShopMonthlyReport() {
    const pdf = buildMonthlyReportPdf({
      siteTitle: reportSiteTitle,
      reportTitle: 'Shop Rent Report',
      periodLabel: shopReportHeaderLabel,
      columns: SHOP_REPORT_COLUMNS,
      rows: shopReportItems.map((item) => ({ ...item, date: item.date || item.buyDate })),
      totals: buildShopReportTotals({ listed: shopReportItems, chosen: shopReportChosen, month: filterMonth, year: filterYear, allShops: isAllShops }),
      paperSettings: reportPaperSettings
    });
    pdf.save(`shop-rent-report-${shopReportHeaderLabel.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`);
  }

  function downloadResourceMonthlyReport() {
    const periodLabel = isMadrasaResource
      ? (filterClass ? `Class: ${filterClass}` : 'All Classes')
      : buildPeriodLabel(filterMonth, filterYear);
    const columns: ReportColumn[] = currentResource.fields.map((field) => ({
      key: field.name,
      label: field.label,
      type: field.name.toLowerCase() === 'amount' ? 'amount' : field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'
    }));
    const hasAmountField = currentResource.fields.some((field) => field.name.toLowerCase() === 'amount');
    const totalAmount = hasAmountField ? sumAmounts(filteredItems) : 0;
    const pdf = buildMonthlyReportPdf({
      siteTitle: reportSiteTitle,
      reportTitle: `${currentResource.title} Report`,
      periodLabel,
      columns,
      rows: filteredItems,
      totals: hasAmountField ? [{ label: 'Total Amount', value: totalAmount }] : [],
      paperSettings: reportPaperSettings
    });
    pdf.save(`${currentResource.key}-report-${periodLabel.replace(/\s+/g, '-').toLowerCase()}.pdf`);
  }

  async function save(values: Record<string, unknown>) {
    setSaving(true);
    const isUpdate = Boolean(selected?._id);

    // Settings is a singleton - block creating a second document once one
    // already exists, but the very first save (no settings row yet) must be
    // allowed to go through as a create, or the site could never be
    // configured for the first time at all.
    if (isSettingsResource && !isUpdate && items.length > 0) {
      toast.error(tToast('unableToSaveRecord'));
      setSaving(false);
      return;
    }

    const normalizedValues = Object.fromEntries(
      currentResource.fields.map((field) => {
        const value = values[field.name];

        if (field.type === 'number') {
          return [field.name, Number(value ?? 0)];
        }

        if (field.type === 'checkbox') {
          return [field.name, Boolean(value)];
        }

        return [field.name, value];
      })
    );

    if (currentResource.key === 'shop-records' && isUpdate && selected && !Object.prototype.hasOwnProperty.call(normalizedValues, 'buyDate') && selected.buyDate) {
      (normalizedValues as Record<string, unknown>).buyDate = selected.buyDate;
    }

    try {
      const method = isUpdate ? 'PATCH' : 'POST';
      const path = isUpdate ? `${currentResource.apiPath}/${selected?._id}` : currentResource.apiPath;
      const response = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalizedValues),
        credentials: 'include'
      });

      const result = await response.json().catch(() => null) as ShopSaveResponse;
      if (!response.ok) {
        throw new Error(result?.message || 'Save failed');
      }

      setSelected(undefined);
      setDisabledFields([]);
      setNewStaffMode(false);
      setPrayerTimesDialogOpen(false);
      await loadItems();
      if (!isSettingsResource) {
        setFormResetToken((current) => current + 1);
      }
      toast.success(isUpdate ? tToast('updatedSuccessfully') : tToast('savedSuccessfully'));
      showRecalculatedMonths(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tToast('unableToSaveRecord'));
    } finally {
      setSaving(false);
    }
  }

  /** Asks first. A shop or staff member goes as a whole, as the table shows one row for each. */
  function askToDelete(record: Record<string, unknown>) {
    const target = { id: String(record._id), label: getRecordLabel(record), count: 1 };
    if (currentResource.key === 'shop-records') {
      const count = items.filter((item) => getShopKey(item) === getShopKey(record)).length;
      setDeleteTarget({ ...target, label: getRecordLabel(record, { withPeriod: false }), count, scope: 'account', warning: 'shop' });
    } else if (currentResource.key === 'staff-records') {
      const count = items.filter((item) => item.staffName === record.staffName && item.role === record.role).length;
      setDeleteTarget({ ...target, label: getRecordLabel(record, { withPeriod: false }), count, scope: 'account', warning: 'staff' });
    } else {
      setDeleteTarget(target);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const { id, scope } = deleteTarget;
    setDeleting(true);

    try {
      const response = await fetch(`${currentResource.apiPath}/${id}${scope ? `?scope=${scope}` : ''}`, { method: 'DELETE', credentials: 'include' });
      const result = await response.json().catch(() => null) as ShopSaveResponse;
      if (!response.ok) throw new Error(result?.message);

      // Nothing on screen may still offer to edit what is gone.
      if (selected?._id === id) {
        setSelected(undefined);
        setFormResetToken((current) => current + 1);
      }
      if (currentResource.key === 'shop-records') {
        cancelEditPayment();
        const rest = (await loadItems()).filter((item) => getShopKey(item) === getShopKey(selectedShopForDetails ?? undefined));
        setSelectedShopForDetails(getLatestRecordPerShop(rest)[0] ?? null);
        if (!rest.length) setShopDetailsOpen(false);
      } else {
        await loadItems();
      }
      setDeleteTarget(null);
      toast.success(tToast('deletedSuccessfully'));
      showRecalculatedMonths(result);
    } catch (error) {
      toast.error((error instanceof Error && error.message) || tToast('unableToDeleteRecord'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5 lg:space-y-8">
      <div className="flex flex-col gap-4 rounded-3xl border border-emerald-900/10 bg-white/80 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{locale === 'ur' ? tSections(resource.key) : resource.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{managingResourcesText}</p>
        </div>
        {!isSettingsResource ? (
          isPrayerTimesResource ? (
            <Button
              onClick={() => {
                setSelected(latestPrayerTimesRecord ?? getNewRecordDefaults(currentResource.key));
                setPrayerTimesDialogOpen(true);
              }}
              className="w-full sm:w-auto"
            >
              Change Period Time
            </Button>
          ) : (
            <Button onClick={() => {
              if (currentResource.key === 'staff-records') {
                // For staff, "New Record" opens a dedicated New Staff
                // dialog handled by StaffManagePanel (name + role only).
                setSelected(undefined);
                setDisabledFields([]);
                setNewStaffMode(false);
                setStaffCreateRequestToken((token) => token + 1);
              } else {
                setSelected(getNewRecordDefaults(currentResource.key));
                setDisabledFields([]);
                setNewStaffMode(false);
              }
            }} className="w-full sm:w-auto">{t('newRecord')}</Button>
          )
        ) : null}
      </div>

      {currentResource.key === 'shop-records' ? (
        <Card className="border-emerald-900/10 bg-white/85 p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Shop</div>
              <select
                value={filterShopName}
                onChange={(event) => setFilterShopName(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="">All Shops</option>
                {filterShopNameOptions.map((shopName) => (
                  <option key={shopName} value={shopName}>{shopName}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Name</div>
              <select
                value={filterOwnerName}
                onChange={(event) => setFilterOwnerName(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="">All Names</option>
                {filterOwnerNameOptions.map((ownerName) => (
                  <option key={ownerName} value={ownerName}>{ownerName}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Month</div>
              <select
                value={filterMonth}
                onChange={(event) => setFilterMonth(Number(event.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value={0}>All Months</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>{getMonthName(i + 1)}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Year</div>
              <select
                value={filterYear}
                onChange={(event) => setFilterYear(Number(event.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value={0}>All Years</option>
                {filterYearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            {(filterMonth || filterYear || filterShopName || filterOwnerName) ? (
              <Button variant="outline" size="sm" onClick={() => { setFilterMonth(0); setFilterYear(0); setFilterShopName(''); setFilterOwnerName(''); }}>
                Clear Filter
              </Button>
            ) : null}
            <div className="flex flex-col gap-1">
              <Button size="sm" onClick={downloadShopMonthlyReport} disabled={!shopReportReady} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
                Download Monthly Rent Report (PDF)
              </Button>
              {!shopReportReady ? (
                <span className="text-xs text-amber-700">No records match the current filter.</span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <span>{shopReportItems.length} payment record(s) for this period</span>
              <span className="font-semibold text-emerald-700">Total Received: {formatCurrency(sumBy(shopReportItems, 'paymentAmount'))}</span>
              <span className="font-semibold text-amber-700">Balance of these records: {formatCurrency(sumLatestBalances(shopReportItems))}</span>
            </div>
          </div>
        </Card>
      ) : null}

      {currentResource.key === 'shop-records' && items.length ? (
        <ShopBalanceSummary summary={summarizeShopBalances(shopReportChosen, filterMonth, filterYear)} allShops={isAllShops} />
      ) : null}

      {currentResource.key === 'shop-records' ? (
        <Card className="border-amber-900/10 bg-white/85 shadow-lg">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Search by Serial Number</h2>
            {isSerialSearching ? (
              <span className="inline-flex items-center gap-2 text-sm text-amber-700">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching...
              </span>
            ) : null}
          </div>
          {serialSearchError ? (
            <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{serialSearchError}</div>
          ) : null}
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={searchShopBySerial}>
            <input
              value={serialSearchInput}
              onChange={(event) => setSerialSearchInput(event.target.value)}
              placeholder="e.g. SR-000123"
              className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-amber-500 focus:outline-none"
            />
            <Button type="submit" disabled={isSerialSearching} className="sm:w-auto">
              {isSerialSearching ? 'Searching...' : 'Search'}
            </Button>
          </form>
        </Card>
      ) : null}

      {isPrayerTimesResource ? (
        <Card className="border-emerald-900/10 bg-white/85 shadow-lg">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Current Prayer Times</h2>
          </div>
          {latestPrayerTimesRecord ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Date</div>
                <div className="mt-2 text-xl font-black text-slate-900">{formatDate(latestPrayerTimesRecord.dateKey)}</div>
              </div>
              {(['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'] as const).map((key) => (
                <div key={key} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{key.toUpperCase()}</div>
                  <div className="mt-2 text-xl font-black text-slate-900">{String(latestPrayerTimesRecord[key] || '-')}</div>
                </div>
              ))}
              {latestPrayerTimesRecord.notes ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-2 xl:col-span-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Notes</div>
                  <div className="mt-2 whitespace-pre-wrap text-slate-900">{String(latestPrayerTimesRecord.notes)}</div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
              No prayer times saved yet. Use Change Period Time to create the first record.
            </div>
          )}
        </Card>
      ) : null}

      {isPrayerTimesResource && items.length ? (
        <Card className="border-emerald-900/10 bg-white/85 shadow-lg">
          <h2 className="text-lg font-bold">{t('savedTimetables')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('savedTimetablesNote')}</p>
          <ul className="mt-4 max-h-96 divide-y divide-slate-200 overflow-y-auto">
            {items.map((item) => (
              <li key={String(item._id)} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-bold">{formatDate(item.dateKey)}</span>
                  <span className="ms-3 text-slate-600">{tPrayers('fajr')}: <bdi>{String(item.fajr || '-')}</bdi></span>
                </span>
                <span className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setSelected(item); setPrayerTimesDialogOpen(true); }}>{tCommon('edit')}</Button>
                  <Button variant="destructive" size="sm" onClick={() => askToDelete(item)}>{tCommon('delete')}</Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {currentResource.key === 'shop-records' ? (
        <Card id="rent-payment" className="scroll-mt-20 border-emerald-900/10 bg-white/85 shadow-lg">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{editingPaymentId ? 'Edit Shop Rent Entry' : 'Update Shop Rent Payment'}</h2>
            {isPaymentSubmitting ? (
              <span className="inline-flex items-center gap-2 text-sm text-emerald-700">
                <Loader2 className="h-4 w-4 animate-spin" /> Updating...
              </span>
            ) : null}
          </div>
          {editingPaymentId ? (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Editing an existing entry for {selectedPaymentMonthLabel} {paymentYear}. Correct the fields below and save, or cancel to add a new payment instead.
            </div>
          ) : null}
          {paymentError ? <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{paymentError}</div> : null}
          <form className="space-y-4" onSubmit={saveShopPayment}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="min-w-0">
                <div className="mb-2 text-sm font-semibold">Select Shop</div>
                <select
                  value={paymentShopId}
                  onChange={(event) => handlePaymentShopChange(event.target.value)}
                  disabled={Boolean(editingPaymentId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="">Select a shop</option>
                  {Array.from(new Map(items.map((shop) => [getShopKey(shop), shop])).values()).map((shop) => {
                    const shopKey = getShopKey(shop);
                    return (
                      <option key={shopKey} value={shopKey}>{String(shop.shopName || '-')}{shop.ownerName ? ` — ${String(shop.ownerName)}` : ''}</option>
                    );
                  })}
                </select>
              </label>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Total Due Before Payment</div>
                <div className="mt-2 text-xl font-black text-slate-900">{formatCurrency(currentDueAmount)}</div>
                <div className="mt-2 text-sm text-slate-600">Entry will be saved for {selectedPaymentMonthLabel} {paymentYear}</div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Previous Balance</div>
                <input
                  value={paymentPreviousBalance}
                  onChange={(event) => setPaymentPreviousBalance(event.target.value)}
                  type="number"
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Monthly Rent</div>
                <div className="mt-2 font-medium text-slate-900">{formatCurrency(paymentRent)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Last Recorded Month</div>
                <div className="mt-2 font-medium text-slate-900">{String(selectedPaymentShop?.month ?? '-')} / {String(selectedPaymentShop?.year ?? '-')}</div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="min-w-0">
                <div className="mb-2 text-sm font-semibold">Payment Received Date</div>
                <p className="mb-1.5 -mt-1 text-xs text-slate-500">When the tenant actually paid (can be weeks or months after the rent month below).</p>
                <input
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  type="date"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="min-w-0">
                <div className="mb-2 text-sm font-semibold">Payment Amount (Rs)</div>
                <input
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  type="number"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="min-w-0">
                <div className="mb-2 text-sm font-semibold">Rent For Month</div>
                <p className="mb-1.5 -mt-1 text-xs text-slate-500">
                  {editingPaymentId ? 'Locked while editing - delete and re-add the entry to move it to a different month.' : "Which month's rent this payment covers - independent of the date above."}
                </p>
                <select
                  value={paymentMonth}
                  onChange={(event) => handlePaymentPeriodChange({ month: Number(event.target.value), year: paymentYear })}
                  disabled={Boolean(editingPaymentId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{getMonthName(i + 1)}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="min-w-0">
                <div className="mb-2 text-sm font-semibold">Rent For Year</div>
                <input
                  value={paymentYear}
                  onChange={(event) => handlePaymentPeriodChange({ month: paymentMonth, year: Number(event.target.value) })}
                  type="number"
                  disabled={Boolean(editingPaymentId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                />
              </label>

            </div>

            <label className="block">
              <div className="mb-2 text-sm font-semibold">Note</div>
              <textarea
                value={paymentNote}
                onChange={(event) => setPaymentNote(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                rows={4}
              />
            </label>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Button type="submit" disabled={isPaymentSubmitting}>
                {isPaymentSubmitting ? 'Updating...' : editingPaymentId ? 'Save Corrected Entry' : 'Save Payment Update'}
              </Button>
              <Button type="button" variant="outline" onClick={cancelEditPayment}>
                {editingPaymentId ? 'Cancel Edit' : 'Reset'}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {currentResource.key === 'staff-records' ? (
        <StaffManagePanel
          apiPath={currentResource.apiPath}
          onSaved={loadItems}
          createRequestToken={staffCreateRequestToken}
        />
      ) : isPrayerTimesResource ? null : (
        <Card className="border-emerald-900/10 bg-white/85 shadow-lg">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{isSettingsResource ? t('viewRecord') : (selected?._id ? t('editRecord') : t('createRecord'))}</h2>
            {saving ? (
              <span className="inline-flex items-center gap-2 text-sm text-emerald-700">
                <Loader2 className="h-4 w-4 animate-spin" /> {t('saving')}
              </span>
            ) : null}
          </div>
          <ResourceForm
            fields={mainFormFields}
            defaultValues={selected}
            onSubmit={save}
            isSubmitting={saving}
            resetToken={formResetToken}
            disabledFields={disabledFields}
            submitLabel={isSettingsResource ? t('update') : (selected?._id ? t('update') : tCommon('save'))}
          />
        </Card>
      )}

      {isPrayerTimesResource ? (
        <Dialog open={prayerTimesDialogOpen} onOpenChange={setPrayerTimesDialogOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selected?._id ? 'Update Prayer Times' : 'Create Prayer Times'}</DialogTitle>
              <DialogDescription>The site shows the timetable you saved last. To keep the old times as history, change the date before saving.</DialogDescription>
            </DialogHeader>
            <ResourceForm
              fields={currentResource.fields}
              defaultValues={selected}
              onSubmit={save}
              isSubmitting={saving}
              resetToken={formResetToken}
              disabledFields={disabledFields}
              submitLabel={selected?._id ? 'Update' : 'Save'}
            />
          </DialogContent>
        </Dialog>
      ) : null}

      {supportsMonthYearFilter ? (
        <Card className="border-emerald-900/10 bg-white/85 p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Month</div>
              <select
                value={filterMonth}
                onChange={(event) => setFilterMonth(Number(event.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value={0}>All Months</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>{getMonthName(i + 1)}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Year</div>
              <select
                value={filterYear}
                onChange={(event) => setFilterYear(Number(event.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value={0}>All Years</option>
                {filterYearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            {(filterMonth || filterYear) ? (
              <Button variant="outline" size="sm" onClick={() => { setFilterMonth(0); setFilterYear(0); }}>
                Clear Filter
              </Button>
            ) : null}
            <Button size="sm" onClick={downloadResourceMonthlyReport} disabled={!filteredItems.length} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              Download Report (PDF)
            </Button>
            <span className="text-sm text-slate-500">{filteredItems.length} of {items.length} records</span>
          </div>
        </Card>
      ) : null}

      {isMadrasaResource ? (
        <Card className="border-emerald-900/10 bg-white/85 p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-0">
              <div className="mb-2 text-sm font-semibold">Class</div>
              <select
                value={filterClass}
                onChange={(event) => setFilterClass(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="">All Classes</option>
                {filterClassOptions.map((classValue) => (
                  <option key={classValue} value={classValue}>{classValue}</option>
                ))}
              </select>
            </label>
            {filterClass ? (
              <Button variant="outline" size="sm" onClick={() => setFilterClass('')}>
                Clear Filter
              </Button>
            ) : null}
            <Button size="sm" onClick={downloadResourceMonthlyReport} disabled={!filteredItems.length} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              Download Report (PDF)
            </Button>
            <span className="text-sm text-slate-500">{filteredItems.length} of {items.length} records</span>
          </div>
        </Card>
      ) : null}

      {!isSettingsResource && loading ? (
        <Card className="flex items-center justify-center py-12">
          <div className="inline-flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingRecords')}
          </div>
        </Card>
      ) : loadFailed ? (
        <Card role="alert" className="text-rose-700">{tUnavailable('records')}</Card>
      ) : !isSettingsResource && !isPrayerTimesResource && columns.length ? (
        <>
          <DataTable
            columns={[
              ...columns,
              {
                id: 'actions',
                header: t('actions'),
                cell: ({ row }) => (
                  <div className="flex flex-wrap gap-2 md:flex-nowrap">
                    {resource?.key === 'shop-records' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedShopForDetails(row.original);
                          setShopDetailsOpen(true);
                        }}
                        className="gap-1"
                      >
                        <Eye className="h-4 w-4" />
                        View Details
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedForDetails(row.original);
                          if (resource?.key === 'staff-records') {
                            const staffName = String(row.original.staffName ?? '');
                            const role = String(row.original.role ?? '');
                            const history = items
                              .filter((entry) => String(entry.staffName ?? '') === staffName && String(entry.role ?? '') === role)
                              .sort((a, b) => getRecordDateRank(b).localeCompare(getRecordDateRank(a)));
                            setDetailsHistoryRecords(history);
                          } else {
                            setDetailsHistoryRecords([]);
                          }
                          setDetailsOpen(true);
                        }}
                        className="gap-1"
                      >
                        <Eye className="h-4 w-4" />
                        {t('viewDetails')}
                      </Button>
                    )}
                    {resource?.key === 'staff-records' ? null : (
                      <Button variant="outline" size="sm" onClick={() => {
                        setSelected(row.original);
                        setDisabledFields([]);
                        setNewStaffMode(false);
                      }}>{tCommon('edit')}</Button>
                    )}
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => askToDelete(row.original)}
                    >
                      {tCommon('delete')}
                    </Button>
                  </div>
                )
              }
            ]}
            data={
              resource?.key === 'shop-records' ? shopSummaryItems : (
                resource?.key === 'staff-records'
                  ? (newStaffMode && selected ? [selected] : staffSummaryItems)
                  : filteredItems
              )
            }
            searchKey={currentResource.searchKeys[0]}
          />
          {resource?.key === 'shop-records' && (
            <ShopDetailsModal
              open={shopDetailsOpen}
              onOpenChange={setShopDetailsOpen}
              shopData={selectedShopForDetails as any}
              history={items.filter((record) => getShopKey(record) === getShopKey(selectedShopForDetails as Record<string, unknown>)) as any[]}
              onEditRecord={startEditPayment}
              onDeleteRecord={(record) => setDeleteTarget({ id: record._id, label: getRecordLabel(record), count: 1, warning: 'rentMonth' })}
            />
          )}
          {resource?.key !== 'shop-records' && (
            <RecordDetailsModal
              open={detailsOpen}
              onOpenChange={setDetailsOpen}
              title={`${currentResource.title} Details`}
              record={selectedForDetails}
              fields={currentResource.fields}
              historyRecords={resource?.key === 'staff-records' ? detailsHistoryRecords : []}
              enableMonthFilter={resource?.key === 'staff-records'}
              onEditRecord={undefined}
            />
          )}
        </>
      ) : !isSettingsResource ? (
        <Card className="py-10 text-center text-slate-600">{t('noRecordsFound')}</Card>
      ) : null}
      <ConfirmDeleteDialog target={deleteTarget} busy={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
