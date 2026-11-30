"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, PackageSearch, Search, Shirt, SlidersHorizontal, X } from "lucide-react";
import { apiClient, ClientApiError } from "@/lib/apiClient";
import { getOrderStatusMeta, STATUS_TONE_CLASSES } from "@/lib/orderStatus";
import { useNotificationsWS } from "@/lib/useNotificationsWS";
import type { CustomerOrderListItem, PaginatedOrderList } from "@/lib/types/account";

type Tab = "active" | "completed" | "cancelled";

const TABS: { key: Tab; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

const PAGE_SIZE = 10;

// Sub-statuses available under the "Active" tab, in the order they occur -
// mirrors app/constants/customer_orders.py's CUSTOMER_ACTIVE_STATUSES
// (minus "delivered", which reads as a completed-feeling state to a
// customer even though it's technically still "active" server-side until
// the post-delivery inspection window closes - not worth surfacing as a
// filterable sub-status here). Labels come from the existing
// getOrderStatusMeta customer-facing label map, so this stays in sync
// with however that copy is worded elsewhere.
const ACTIVE_SUB_STATUSES = [
  "pending_payment",
  "order_placed",
  "order_accepted",
  "searching_tailor",
  "tailor_assigned",
  "pickup_scheduled",
  "pickup_pending",
  "picked_up",
  "cloth_received_by_tailor",
  "stitching_started",
  "in_progress",
  "final_check",
  "ready_for_dispatch",
  "out_for_delivery",
];

// Debounce delay for the search box - avoids firing a request on every
// keystroke while still feeling instant once the customer pauses typing.
const SEARCH_DEBOUNCE_MS = 350;

function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatAmount(price: number): string {
  return `₹${Math.round(price).toLocaleString("en-IN")}`;
}

function OrderCard({ order }: { order: CustomerOrderListItem }) {
  const meta = getOrderStatusMeta(order.status);
  const dateLabel = order.completed_at
    ? formatDate(order.completed_at)
    : order.cancelled_at
      ? formatDate(order.cancelled_at)
      : order.created_at
        ? formatDate(order.created_at)
        : "-";
  const dateVerb = order.completed_at ? "Completed" : order.cancelled_at ? "Cancelled" : "Placed";
  const isCancelled = !!order.cancelled_at;

  return (
    <Link
      href={`/orders/${order.order_id}`}
      className="group flex gap-4 rounded-3xl border border-black/5 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-xl sm:p-5"
    >
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-cream sm:h-24 sm:w-24">
        {order.thumbnail ? (
          <Image
            src={order.thumbnail}
            alt={order.service_name ?? "Order"}
            fill
            sizes="96px"
            className="object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-gray-300">
            <Shirt size={26} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-gray-400">
              {order.order_code ?? `ORD${order.order_id}`} · {dateVerb} {dateLabel}
            </p>
            <h2 className="mt-1 truncate text-lg font-black sm:text-xl">
              {order.service_name ?? "Tailoring service"}
            </h2>
            {order.category_name && (
              <p className="mt-0.5 truncate text-sm text-gray-500">{order.category_name}</p>
            )}
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${STATUS_TONE_CLASSES[meta.tone]}`}
          >
            {meta.customerLabel}
          </span>
        </div>

        {isCancelled && order.reason ? (
          <p className="mt-2 line-clamp-1 text-xs font-medium text-red-600">Reason: {order.reason}</p>
        ) : order.expected_delivery_date && !order.completed_at && !isCancelled ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
            <CalendarClock size={13} className="text-gold-deep" />
            Expected by {formatDate(order.expected_delivery_date)}
          </p>
        ) : null}

        <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-3 sm:mt-4 sm:pt-4">
          <span className="text-base font-black sm:text-lg">{formatAmount(order.price)}</span>
          <span className="flex items-center gap-1 text-sm font-bold text-gray-700 group-hover:text-gold-deep">
            View details <ChevronRight size={16} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: (number | "ellipsis")[] = [];
  const add = (p: number) => pages.push(p);
  add(1);
  if (page > 3) pages.push("ellipsis");
  for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p++) add(p);
  if (page < totalPages - 2) pages.push("ellipsis");
  if (totalPages > 1) add(totalPages);

  return (
    <div className="mt-8 flex items-center justify-center gap-1.5">
      <button
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="grid h-9 w-9 place-items-center rounded-lg border border-black/10 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Previous page"
      >
        <ChevronLeft size={15} />
      </button>
      {pages.map((p, i) =>
        p === "ellipsis" ? (
          <span key={`e${i}`} className="px-1 text-sm text-gray-400">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`h-9 min-w-9 rounded-lg px-2.5 text-sm font-bold transition ${
              p === page ? "bg-ink text-white" : "border border-black/10 text-ink hover:bg-cream-deep"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="grid h-9 w-9 place-items-center rounded-lg border border-black/10 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Next page"
      >
        <ChevronRight size={15} />
      </button>
    </div>
  );
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") q.set(key, String(value));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export default function OrdersPanel() {
  const [tab, setTab] = useState<Tab>("active");
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<CustomerOrderListItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters. searchInput is what the box shows live; search is the
  // debounced value actually sent to the server - split so typing feels
  // instant while the network request doesn't fire on every keystroke.
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchInput]);

  // Any filter change resets to page 1 - staying on e.g. page 3 of a
  // filtered-down result set that might only have 1 page left behind an
  // empty/confusing screen.
  useEffect(() => {
    setPage(1);
  }, [tab, search, status, dateFrom, dateTo]);

  const hasActiveFilters = !!(search || status || dateFrom || dateTo);

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setDateFrom("");
    setDateTo("");
  };

  const queryString = useMemo(
    () =>
      buildQuery({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        status: tab === "active" ? status || undefined : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
    [page, search, status, tab, dateFrom, dateTo],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    apiClient<PaginatedOrderList<CustomerOrderListItem>>(`/customer/orders/${tab}${queryString}`)
      .then((res) => {
        if (cancelled) return;
        setOrders(res.items ?? []);
        setTotal(res.total ?? 0);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ClientApiError ? err.message : "Couldn't load your orders.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, queryString]);

  // Live status updates: an order changing status server-side (admin panel
  // action) can also move it between tabs (e.g. active -> completed/
  // cancelled), so a targeted single-row patch isn't enough here - just
  // silently re-fetch the current tab/page/filters on any order_update
  // event. No setLoading/setError here on purpose - a background refresh
  // shouldn't flash the skeleton or clobber a good render with a
  // transient hiccup. See app/orders/[id]/page.tsx's identical wiring for
  // the single-order detail view.
  useNotificationsWS(
    true,
    useCallback(
      (n) => {
        if (n.type !== "order_update") return;
        apiClient<PaginatedOrderList<CustomerOrderListItem>>(`/customer/orders/${tab}${queryString}`)
          .then((res) => {
            setOrders(res.items ?? []);
            setTotal(res.total ?? 0);
          })
          .catch(() => {
            // Silent - the next live event or a manual tab/page change retries.
          });
      },
      [tab, queryString],
    ),
  );

  // Service/garment name search only searches the orders already loaded
  // on this page, not the whole filtered result set across pages - see
  // the repository layer's _apply_filters docstring for why: that name is
  // a multi-step derived value, not a plain column, so a correct
  // server-side match across every page would mean reimplementing that
  // same resolution logic in SQL. Order code search (above, server-side)
  // already covers the common case of a customer looking for one specific
  // order; this is a lighter-weight refinement on top of whatever page
  // they're already viewing.
  const visibleOrders = useMemo(() => {
    if (!orders || !search) return orders;
    const needle = search.toLowerCase();
    return orders.filter(
      (o) =>
        o.order_code?.toLowerCase().includes(needle) ||
        o.service_name?.toLowerCase().includes(needle) ||
        o.category_name?.toLowerCase().includes(needle),
    );
  }, [orders, search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const changeTab = (t: Tab) => {
    setTab(t);
    setPage(1);
    setOrders(null);
  };

  return (
    <div>
      <div className="flex gap-1 rounded-2xl bg-cream p-1 sm:inline-flex sm:gap-2 sm:bg-transparent sm:p-0 sm:border-b sm:border-black/5">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => changeTab(t.key)}
            className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 sm:flex-none sm:rounded-t-xl sm:rounded-b-none sm:py-3 ${
              tab === t.key
                ? "bg-white text-ink shadow-sm sm:bg-transparent sm:border-b-2 sm:border-ink sm:shadow-none"
                : "text-gray-500 hover:text-gray-700 sm:text-gray-400 sm:hover:text-gray-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by order code or service"
            className="w-full rounded-xl border border-black/10 bg-white py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:border-gold-deep focus:ring-2 focus:ring-gold-deep/20"
          />
        </div>
        <button
          onClick={() => setFiltersOpen((v) => !v)}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
            filtersOpen || hasActiveFilters
              ? "border-gold-deep bg-gold-deep/10 text-gold-deep"
              : "border-black/10 bg-white text-ink hover:bg-cream-deep"
          }`}
        >
          <SlidersHorizontal size={15} />
          Filters
          {hasActiveFilters && (
            <span className="grid h-5 w-5 place-items-center rounded-full bg-gold-deep text-[11px] font-black text-white">
              {[search, status, dateFrom || dateTo].filter(Boolean).length}
            </span>
          )}
        </button>
      </div>

      {filtersOpen && (
        <div className="mt-3 grid gap-3 rounded-2xl border border-black/5 bg-cream/60 p-4 sm:grid-cols-3">
          {tab === "active" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-gray-500">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-gold-deep"
              >
                <option value="">All active statuses</option>
                {ACTIVE_SUB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {getOrderStatusMeta(s).customerLabel}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-gray-500">From date</label>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-gold-deep"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-gray-500">To date</label>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-gold-deep"
            />
          </div>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 self-end text-sm font-bold text-gray-500 hover:text-red-600 sm:col-span-3 sm:w-fit"
            >
              <X size={14} /> Clear filters
            </button>
          )}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {loading && (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[104px] animate-pulse rounded-3xl bg-gray-100 sm:h-[120px]" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-3xl border border-red-100 bg-red-50 p-6 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && visibleOrders && visibleOrders.length === 0 && (
          <div className="flex flex-col items-center rounded-3xl border border-black/5 bg-white px-6 py-16 text-center">
            <PackageSearch size={32} className="text-gray-300" />
            <p className="mt-4 text-base font-bold">
              {hasActiveFilters ? "No orders match these filters" : `No ${tab} orders`}
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {hasActiveFilters
                ? "Try a different search term or widen the date range."
                : tab === "active"
                  ? "Once you book a service, it'll show up here."
                  : `You have no ${tab} orders yet.`}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={clearFilters}
                className="mt-6 rounded-xl bg-ink px-5 py-3 text-sm font-bold text-white hover:-translate-y-0.5"
              >
                Clear filters
              </button>
            ) : (
              tab === "active" && (
                <Link
                  href="/services"
                  className="mt-6 rounded-xl bg-ink px-5 py-3 text-sm font-bold text-white hover:-translate-y-0.5"
                >
                  Browse services
                </Link>
              )
            )}
          </div>
        )}

        {!loading && !error && visibleOrders && visibleOrders.map((o) => <OrderCard key={o.order_id} order={o} />)}
      </div>

      {!loading && !error && orders && orders.length > 0 && (
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      )}
    </div>
  );
}
