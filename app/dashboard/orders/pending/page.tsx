"use client";

import {
  Suspense,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { cn } from "@/lib/utils";
import { api } from "@/utils/api";
import { nodeApi } from "@/utils/api-node";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/context/permissions";
import { DataTable } from "@/components/ui/data-table";
import ViewPendingOrder from "@/components/model/order/view-pending-order";
import MarkOrderPaidModal from "@/components/model/order/mark-order-paid-modal";
import Loader from "@/components/ui/loader";
import {
  ClockAlert,
  RefreshCw,
  Clock,
  XCircle,
  RotateCcw,
  CreditCard,
  MapPin,
  Banknote,
} from "lucide-react";
import { PendingOrder, getPendingOrderColumns } from "./columns";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAYMENT_STATUS_TABS = [
  { value: "all", label: "All Non-Success" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "canceled", label: "Canceled" },
  { value: "unknown", label: "Unknown" },
];

function formatCurrency(amount: number): string {
  return (
    "Rs. " +
    amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function normalizeOrder(raw: any): PendingOrder {
  const amount = Number(
    raw.amount ?? raw.totalAmount ?? raw.total_amount ?? raw.total ?? 0,
  );
  return {
    id: raw.id ?? raw._id ?? "",
    order_id:
      raw.order_id ?? raw.orderId ?? raw.pick_and_collect_id ?? raw.id ?? "",
    record_type:
      raw.record_type ??
      (raw.pick_and_collect_id ||
      (raw.type_name || "").toLowerCase().includes("pick")
        ? "pick_and_collect"
        : "checkout"),
    user_id: raw.user_id ?? raw.User?.id,
    customer_name:
      raw.customer_name ||
      (raw.User
        ? `${raw.User.fname || ""} ${raw.User.lname || ""}`.trim()
        : null) ||
      raw.user?.fname ||
      "N/A",
    phone: raw.phone ?? raw.User?.phone ?? raw.user?.phone ?? raw.mobile ?? "",
    customer_email:
      raw.customer_email ?? raw.User?.email ?? raw.user?.email ?? "",
    device: raw.device ? Number(raw.device) : undefined,
    source: raw.source ?? "",
    type: raw.type ? Number(raw.type) : undefined,
    type_name: raw.type_name ?? "",
    payment_type_label:
      raw.payment_type_label ?? raw.payment_type_name ?? raw.type_name ?? "",
    status: raw.status ?? "pending",
    payment_status: raw.payment_status ?? "unknown",
    payment_payload: raw.payment_payload,
    raw_payment_payload: raw.raw_payment_payload,
    amount: isNaN(amount) ? 0 : amount,
    totals: raw.totals,
    location: raw.location,
    location_name: raw.location_name,
    created_at: raw.created_at ?? raw.createdAt ?? "",
    updated_at: raw.updated_at ?? raw.updatedAt ?? "",
  };
}

function StatusCountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Badge className="ml-1.5 h-4 px-1.5 text-[9px] bg-primary/15 text-primary border-primary/20 pointer-events-none">
      {count}
    </Badge>
  );
}

function PendingOrdersContent() {
  const { toast } = useToast();
  const { hasPermission } = usePermissions();
  const canMarkAsPaid = hasPermission("mark pending-order-paid");
  const [fetching, setFetching] = useState(false);
  const [orders, setOrders] = useState<PendingOrder[]>([]);

  // Filter states
  const [paymentStatusTab, setPaymentStatusTab] = useState("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [activeType, setActiveType] = useState<string>("all");
  const [activeSource, setActiveSource] = useState<string>("all");
  const [activePaymentType, setActivePaymentType] = useState<string>("all");

  // Locations list from Laravel backend
  const [locations, setLocations] = useState<any[]>([]);

  // Dialog state for viewing order
  const [viewDialog, setViewDialog] = useState<{
    isOpen: boolean;
    orderId: string;
  }>({
    isOpen: false,
    orderId: "",
  });

  // Dialog state for marking pending order as paid
  const [markPaidDialog, setMarkPaidDialog] = useState<{
    isOpen: boolean;
    order: PendingOrder | null;
  }>({
    isOpen: false,
    order: null,
  });

  const handleView = useCallback((id: string) => {
    setViewDialog({ isOpen: true, orderId: id });
  }, []);

  const handleMarkPaid = useCallback((order: PendingOrder) => {
    setMarkPaidDialog({ isOpen: true, order });
  }, []);

  const tableColumns = useMemo(
    () =>
      getPendingOrderColumns(
        handleView,
        canMarkAsPaid ? handleMarkPaid : undefined,
      ),
    [handleView, handleMarkPaid, canMarkAsPaid],
  );

  // Fetch locations once
  useEffect(() => {
    let isMounted = true;
    const fetchLocations = async () => {
      try {
        const { data: res } = await api.get("/locations");
        if (isMounted && res.success) {
          setLocations(res.data || []);
        }
      } catch (err) {
        console.error("Failed to load locations:", err);
      }
    };
    fetchLocations();
    return () => {
      isMounted = false;
    };
  }, []);

  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  // Fetch orders from Node.js API
  const fetchOrders = useCallback(async () => {
    setFetching(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) {
        params.append("start_date", dateFrom.toLocaleDateString("en-CA"));
      }
      if (dateTo) {
        params.append("end_date", dateTo.toLocaleDateString("en-CA"));
      }
      if (selectedLocation && selectedLocation !== "all") {
        params.append("location", selectedLocation);
        params.append("order_type", "pick_and_collect");
      }

      const { data: json } = await nodeApi.get(
        `/orders/pending?${params.toString()}`,
      );

      const rawList: any[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.orders)
            ? json.orders
            : [];

      setOrders(rawList.map(normalizeOrder));
    } catch (err: any) {
      console.error("Failed to fetch pending orders:", err);
      toastRef.current({
        title: "Failed to load pending orders",
        description:
          err?.response?.data?.message ||
          err?.message ||
          "Could not connect to the online orders service.",
        type: "error",
      } as any);
    } finally {
      setFetching(false);
    }
  }, [dateFrom, dateTo, selectedLocation]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Status counts for tabs
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: orders.length,
      pending: 0,
      failed: 0,
      canceled: 0,
      unknown: 0,
    };

    for (const o of orders) {
      const key = (o.payment_status || "unknown").toLowerCase();
      if (key === "pending") {
        counts.pending += 1;
      } else if (key === "failed") {
        counts.failed += 1;
      } else if (key === "canceled" || key === "cancelled") {
        counts.canceled += 1;
      } else {
        counts.unknown += 1;
      }
    }

    return counts;
  }, [orders]);

  // Counts for source tabs
  const sourceCounts = useMemo(
    () => ({
      all: orders.length,
      android: orders.filter((o) => o.device === 1).length,
      ios: orders.filter((o) => o.device === 2).length,
      web: orders.filter((o) => o.device === 3).length,
    }),
    [orders],
  );

  // Counts for fulfillment type tabs
  const typeCounts = useMemo(() => {
    const pick = orders.filter(
      (o) =>
        o.record_type === "pick_and_collect" ||
        (o.type_name || "").toLowerCase().includes("pick"),
    ).length;
    return {
      all: orders.length,
      delivery: orders.length - pick,
      pick,
    };
  }, [orders]);

  // Filtered orders list based on all active controls
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // Payment status filter
      if (paymentStatusTab !== "all") {
        const ps = (o.payment_status || "unknown").toLowerCase();
        if (paymentStatusTab === "canceled") {
          if (ps !== "canceled" && ps !== "cancelled") return false;
        } else if (paymentStatusTab === "unknown") {
          if (ps !== "unknown" && ps !== "" && ps !== "null") return false;
        } else {
          if (ps !== paymentStatusTab) return false;
        }
      }

      // Fulfillment type filter
      if (activeType !== "all") {
        const isPick =
          o.record_type === "pick_and_collect" ||
          (o.type_name || "").toLowerCase().includes("pick");
        if (activeType === "pick_and_collect" && !isPick) return false;
        if (activeType === "delivery" && isPick) return false;
      }

      // Source device filter
      if (activeSource !== "all") {
        if (activeSource === "android" && o.device !== 1) return false;
        if (activeSource === "ios" && o.device !== 2) return false;
        if (activeSource === "web" && o.device !== 3) return false;
      }

      // Payment method filter
      if (activePaymentType !== "all") {
        if (String(o.type) !== activePaymentType) return false;
      }

      return true;
    });
  }, [orders, paymentStatusTab, activeType, activeSource, activePaymentType]);

  // Overall totals / KPI metrics
  const totalAmount = useMemo(() => {
    return filteredOrders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
  }, [filteredOrders]);

  const hasActiveFilters =
    paymentStatusTab !== "all" ||
    dateFrom !== undefined ||
    dateTo !== undefined ||
    selectedLocation !== "all" ||
    activeType !== "all" ||
    activeSource !== "all" ||
    activePaymentType !== "all";

  const handleResetFilters = () => {
    setPaymentStatusTab("all");
    setDateFrom(undefined);
    setDateTo(undefined);
    setSelectedLocation("all");
    setActiveType("all");
    setActiveSource("all");
    setActivePaymentType("all");
  };

  return (
    <div className="space-y-4">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
            <ClockAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">
                Pending Orders
              </h1>
              <Badge
                variant="outline"
                className="text-[10px] uppercase font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700"
              >
                Read-Only
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Orders with unconfirmed, failed, or pending payment status.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOrders()}
            disabled={fetching}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                fetching && "animate-spin text-primary",
              )}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── KPI Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Orders Card */}
        <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total Pending Orders
              </p>
              <h3 className="text-2xl font-bold mt-1 tracking-tight">
                {filteredOrders.length}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Across {orders.length} loaded records
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
              <ClockAlert className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Total Value Card */}
        <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Pending Value
              </p>
              <h3 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
                {formatCurrency(totalAmount)}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Gross uncaptured revenue
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Banknote className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Failed Payments Card */}
        <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Failed Payments
              </p>
              <h3 className="text-2xl font-bold mt-1 tracking-tight text-red-600 dark:text-red-400">
                {tabCounts.failed}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Declined or gateway errors
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">
              <XCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Pending Approval / Unknown Card */}
        <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Awaiting Payment
              </p>
              <h3 className="text-2xl font-bold mt-1 tracking-tight text-amber-600 dark:text-amber-400">
                {tabCounts.pending}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {tabCounts.unknown} unknown / untracked
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Filters Section ── */}
      <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
        <CardContent className="p-3.5 space-y-3">
          {/* Top Row: Payment Status, Location & Date Range */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Payment Status Tabs */}
            <Tabs
              value={paymentStatusTab}
              onValueChange={setPaymentStatusTab}
              className="w-full xl:w-auto"
            >
              <TabsList className="flex sm:inline-flex h-auto min-h-8 w-full sm:w-auto flex-wrap justify-start p-1 gap-1">
                {PAYMENT_STATUS_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="text-xs px-2.5 h-6 gap-1"
                  >
                    {tab.label}
                    <StatusCountBadge
                      count={
                        tabCounts[tab.value as keyof typeof tabCounts] || 0
                      }
                    />
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {/* Date Pickers & Location Selector */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full xl:w-auto xl:justify-end">
              {/* Location Select (Pick & Collect) */}
              <div className="flex items-center gap-1.5 bg-background border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1 shadow-xs min-h-8 w-full sm:w-auto">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-[10px] uppercase font-bold text-muted-foreground shrink-0">
                  Location
                </span>
                <Select
                  value={selectedLocation}
                  onValueChange={setSelectedLocation}
                >
                  <SelectTrigger className="h-6 flex-1 sm:w-[140px] border-0 p-0 text-xs focus:ring-0 shadow-none bg-transparent font-medium focus-visible:ring-0 whitespace-nowrap gap-1">
                    <SelectValue placeholder="All Locations" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      All Locations
                    </SelectItem>
                    {locations.map((loc) => (
                      <SelectItem
                        key={loc.id || loc.loca_code}
                        value={loc.loca_code}
                        className="text-xs"
                      >
                        {loc.loca_name} ({loc.loca_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedLocation !== "all" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedLocation("all")}
                    className="h-5 px-1 text-[10px] text-muted-foreground hover:text-foreground shrink-0"
                  >
                    Clear
                  </Button>
                )}
              </div>

              {/* Date Pickers */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 bg-background border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1 shadow-xs min-h-8 w-full sm:w-auto">
                <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-[125px]">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground shrink-0">
                    From
                  </span>
                  <DatePicker
                    date={dateFrom}
                    setDate={setDateFrom}
                    allowFuture={true}
                    placeholder="Start date"
                    className="h-6 w-full sm:w-[108px] text-xs border-0 p-0 shadow-none hover:bg-transparent font-medium whitespace-nowrap"
                  />
                </div>
                <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-[125px]">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground shrink-0">
                    To
                  </span>
                  <DatePicker
                    date={dateTo}
                    setDate={setDateTo}
                    allowFuture={true}
                    placeholder="End date"
                    className="h-6 w-full sm:w-[108px] text-xs border-0 p-0 shadow-none hover:bg-transparent font-medium whitespace-nowrap"
                  />
                </div>
                {(dateFrom || dateTo) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDateFrom(undefined);
                      setDateTo(undefined);
                    }}
                    className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground shrink-0"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Row: Source, Fulfillment, Payment Method */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2.5 border-t border-neutral-100 dark:border-neutral-800">
            {/* Device Source Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full lg:w-auto">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground shrink-0">
                Source:
              </span>
              <Tabs
                value={activeSource}
                onValueChange={setActiveSource}
                className="w-full sm:w-auto"
              >
                <TabsList className="flex sm:inline-flex h-auto min-h-8 w-full sm:w-auto flex-wrap justify-start p-1 gap-1">
                  <TabsTrigger
                    value="all"
                    className="text-[11px] px-2.5 h-6 gap-1"
                  >
                    All
                    <StatusCountBadge count={sourceCounts.all} />
                  </TabsTrigger>
                  <TabsTrigger
                    value="android"
                    className="text-[11px] px-2.5 h-6 gap-1"
                  >
                    Android
                    <StatusCountBadge count={sourceCounts.android} />
                  </TabsTrigger>
                  <TabsTrigger
                    value="ios"
                    className="text-[11px] px-2.5 h-6 gap-1"
                  >
                    iOS
                    <StatusCountBadge count={sourceCounts.ios} />
                  </TabsTrigger>
                  <TabsTrigger
                    value="web"
                    className="text-[11px] px-2.5 h-6 gap-1"
                  >
                    Web
                    <StatusCountBadge count={sourceCounts.web} />
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Fulfillment & Payment Filters */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto lg:justify-end">
              {/* Order Fulfillment Type Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground shrink-0">
                  Fulfillment:
                </span>
                <Tabs
                  value={activeType}
                  onValueChange={setActiveType}
                  className="w-full sm:w-auto"
                >
                  <TabsList className="flex sm:inline-flex h-auto min-h-8 w-full sm:w-auto flex-wrap justify-start p-1 gap-1">
                    <TabsTrigger
                      value="all"
                      className="text-[11px] px-2.5 h-6 gap-1"
                    >
                      All
                      <StatusCountBadge count={typeCounts.all} />
                    </TabsTrigger>
                    <TabsTrigger
                      value="delivery"
                      className="text-[11px] px-2.5 h-6 gap-1"
                    >
                      Delivery
                      <StatusCountBadge count={typeCounts.delivery} />
                    </TabsTrigger>
                    <TabsTrigger
                      value="pick_and_collect"
                      className="text-[11px] px-2.5 h-6 gap-1"
                    >
                      Pick & Collect
                      <StatusCountBadge count={typeCounts.pick} />
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Payment Method Select */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground shrink-0">
                  Payment:
                </span>
                <Select
                  value={activePaymentType}
                  onValueChange={setActivePaymentType}
                >
                  <SelectTrigger
                    className={cn(
                      "h-8 w-full sm:w-auto sm:min-w-[155px] px-2.5 py-1 text-xs rounded-md gap-2 whitespace-nowrap shadow-xs font-medium",
                      activePaymentType !== "all" &&
                        "border-primary/40 text-primary bg-primary/5",
                    )}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap truncate">
                      <CreditCard
                        className={cn(
                          "w-3.5 h-3.5 shrink-0",
                          activePaymentType !== "all"
                            ? "text-primary"
                            : "text-muted-foreground",
                        )}
                      />
                      <SelectValue placeholder="All Payments" />
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      All Payments
                    </SelectItem>
                    <SelectItem value="1" className="text-xs">
                      COD
                    </SelectItem>
                    <SelectItem value="2" className="text-xs">
                      PayHere
                    </SelectItem>
                    <SelectItem value="3" className="text-xs">
                      Mintpay
                    </SelectItem>
                    <SelectItem value="4" className="text-xs">
                      Koko
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Table Card ── */}
      <Card className="shadow-xs border-neutral-200 dark:border-neutral-800">
        <CardContent className="pt-4">
          {fetching && <Loader />}
          <DataTable
            columns={tableColumns}
            data={filteredOrders}
            searchPlaceholder="Search order ID, customer name, phone..."
          />
        </CardContent>
      </Card>

      {/* ── Pending Order Details Dialog ── */}
      <ViewPendingOrder
        isOpen={viewDialog.isOpen}
        onClose={() => setViewDialog({ isOpen: false, orderId: "" })}
        orderId={viewDialog.orderId}
        onUpdate={fetchOrders}
      />

      {/* ── Mark Order as Paid Modal (Super Admin Permission) ── */}
      {canMarkAsPaid && (
        <MarkOrderPaidModal
          isOpen={markPaidDialog.isOpen}
          onClose={() => setMarkPaidDialog({ isOpen: false, order: null })}
          orderId={
            markPaidDialog.order
              ? String(markPaidDialog.order.order_id || markPaidDialog.order.id)
              : ""
          }
          initialOrder={markPaidDialog.order}
          onSuccess={fetchOrders}
        />
      )}
    </div>
  );
}

export default function PendingOrdersPage() {
  return (
    <Suspense fallback={<Loader />}>
      <PendingOrdersContent />
    </Suspense>
  );
}
