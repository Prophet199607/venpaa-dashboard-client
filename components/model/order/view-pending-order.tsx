"use client";

import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { nodeApi } from "@/utils/api-node";
import { usePermissions } from "@/context/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Loader from "@/components/ui/loader";
import MarkOrderPaidModal from "@/components/model/order/mark-order-paid-modal";
import {
  Box,
  User,
  CreditCard,
  Package,
  MapPin,
  Gift,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Smartphone,
  Globe,
  Clock,
  XCircle,
} from "lucide-react";

interface ViewPendingOrderProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  onUpdate?: () => void;
}

export default function ViewPendingOrder({
  isOpen,
  onClose,
  orderId,
  onUpdate,
}: ViewPendingOrderProps) {
  const { hasPermission } = usePermissions();
  const canViewRawPayload = hasPermission("view pending-order-payload");
  const canMarkAsPaid = hasPermission("mark pending-order-paid");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRawPayload, setShowRawPayload] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [markPaidOpen, setMarkPaidOpen] = useState(false);

  const fetchOrder = useCallback(
    async (mounted = true) => {
      if (!orderId) return;
      setLoading(true);
      setError(null);
      try {
        const { data: json } = await nodeApi.get(`/orders/pending/${orderId}`);
        const orderData = json.data || json;
        if (mounted) {
          setData(orderData);
        }
      } catch (err: any) {
        console.error("Failed to fetch pending order:", err);
        if (mounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load order details.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    },
    [orderId],
  );

  useEffect(() => {
    if (!isOpen || !orderId) {
      setData(null);
      setShowRawPayload(false);
      return;
    }

    let mounted = true;
    fetchOrder(mounted);

    return () => {
      mounted = false;
    };
  }, [isOpen, orderId, fetchOrder]);

  const handleCopyPayload = () => {
    if (!canViewRawPayload) return;
    if (!data?.payment_payload && !data?.raw_payment_payload) return;
    const payloadStr = JSON.stringify(
      data.payment_payload || data.raw_payment_payload,
      null,
      2,
    );
    navigator.clipboard.writeText(payloadStr);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  const paymentStatus = (data?.payment_status || "pending").toLowerCase();
  const isFailed = paymentStatus === "failed";
  const isCanceled = paymentStatus === "canceled";
  const isPendingPayment = paymentStatus === "pending";

  const items = data?.payload_items || data?.raw_payload?.items || [];
  const totals = data?.totals || data?.raw_payload?.totals || {};
  const paymentPayload = data?.payment_payload || data?.raw_payment_payload;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        hideClose={false}
        className="max-w-6xl w-[95vw] max-h-[95vh] p-0 overflow-hidden bg-neutral-50 dark:bg-neutral-950 flex flex-col"
      >
        <DialogHeader className="p-3 md:p-4 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
          <div className="flex items-start justify-between pr-8 flex-wrap gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <DialogTitle className="text-xl flex items-center gap-2">
                  Pending Order #{data?.order_id || orderId}
                </DialogTitle>
                {data?.record_type && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] uppercase font-semibold",
                      data.record_type === "pick_and_collect"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
                        : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800",
                    )}
                  >
                    {data.record_type === "pick_and_collect"
                      ? "Pick & Collect"
                      : "Delivery"}
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px] px-2 py-0.5 capitalize font-semibold flex items-center gap-1",
                    isFailed
                      ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800"
                      : isCanceled
                        ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800"
                        : isPendingPayment
                          ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
                          : "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300",
                  )}
                >
                  {isFailed ? (
                    <XCircle className="w-3 h-3" />
                  ) : isCanceled ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  Payment: {paymentStatus}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Created:{" "}
                {data?.created_at
                  ? new Date(data.created_at).toLocaleString()
                  : "—"}
              </div>
            </div>

            {data?.status && (
              <Badge
                variant="outline"
                className="capitalize text-xs px-2.5 py-1 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700"
              >
                Order Status: {data.status}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-muted-foreground gap-3 min-h-[300px]">
            <Loader />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 space-y-2">
            <AlertCircle className="w-8 h-8 mx-auto opacity-70" />
            <p className="font-medium">{error}</p>
          </div>
        ) : data ? (
          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Non-success Notice Banner */}
            <div
              className={cn(
                "p-3 px-4 border-b text-xs flex items-center justify-between gap-2",
                isFailed
                  ? "bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-900 dark:text-red-300"
                  : isCanceled
                    ? "bg-rose-50/80 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300"
                    : "bg-amber-50/80 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-300",
              )}
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Notice:</strong> This order has an unconfirmed payment
                  status (<strong>{paymentStatus}</strong>).{" "}
                  {canMarkAsPaid
                    ? "Review gateway diagnostics or verify payment details to mark as paid."
                    : "It is displayed here for reference and inquiry purposes only."}
                </span>
              </div>
              <span className="text-[11px] shrink-0 uppercase tracking-wider">
                {canMarkAsPaid ? "Resolution Ready" : "Read-Only"}
              </span>
            </div>

            <div className="p-3 md:p-4 grid grid-cols-1 lg:grid-cols-5 gap-3">
              {/* Left Column: Items List & Payment Gateway Diagnostics */}
              <div className="lg:col-span-3 space-y-3">
                {/* Order Items */}
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-100 dark:border-neutral-800 overflow-hidden">
                  <div className="p-3 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <Box className="w-4 h-4" />
                      Order Items ({items.length})
                    </div>
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {items.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground">
                        No items found in order payload.
                      </div>
                    ) : (
                      items.map((item: any, idx: number) => {
                        const price = parseFloat(
                          item.product?.selling_price || 0,
                        );
                        const qty = Number(item.quantity || 1);
                        const total = price * qty;
                        return (
                          <div
                            key={idx}
                            className="p-3 flex items-center justify-between gap-3 text-sm hover:bg-neutral-50/50 dark:hover:bg-neutral-900/50 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-xs md:text-sm truncate">
                                {item.product?.prod_name || "Unknown Product"}
                              </p>
                              <p className="text-[10px] md:text-xs text-muted-foreground">
                                Code: {item.product?.prod_code || "—"}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-semibold text-xs md:text-sm">
                                {total.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {qty} &times;{" "}
                                {price.toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Payment Gateway Diagnostic Card */}
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-100 dark:border-neutral-800 overflow-hidden">
                  <div className="p-3 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <CreditCard className="w-4 h-4" />
                      Payment Gateway Callback Details
                    </div>
                    {canViewRawPayload && paymentPayload && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopyPayload}
                        className="h-7 text-xs gap-1"
                      >
                        {copiedPayload ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy Payload
                          </>
                        )}
                      </Button>
                    )}
                  </div>

                  <div className="p-3 space-y-2.5 text-xs">
                    {paymentPayload && typeof paymentPayload === "object" ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2 rounded-lg">
                            <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                              Gateway Status Message
                            </span>
                            <span className="font-semibold text-xs break-words">
                              {paymentPayload.status_message ||
                                paymentPayload.message ||
                                paymentPayload.msg ||
                                paymentPayload.error ||
                                paymentPayload.status ||
                                "—"}
                            </span>
                          </div>

                          <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2 rounded-lg">
                            <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                              Gateway Status Code
                            </span>
                            <span className="font-semibold text-xs">
                              {paymentPayload.status_code ??
                                paymentPayload.code ??
                                paymentPayload.statusCode ??
                                "—"}
                            </span>
                          </div>

                          {(paymentPayload.payment_id ||
                            paymentPayload.transaction_id ||
                            paymentPayload.order_id) && (
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2 rounded-lg">
                              <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                                Payment / Transaction ID
                              </span>
                              <span className="text-xs">
                                {paymentPayload.payment_id ||
                                  paymentPayload.transaction_id ||
                                  paymentPayload.order_id}
                              </span>
                            </div>
                          )}

                          {(paymentPayload.method ||
                            paymentPayload.card_holder_name ||
                            paymentPayload.card_no) && (
                            <div className="bg-neutral-50 dark:bg-neutral-800/50 p-2 rounded-lg">
                              <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                                Payment Instrument
                              </span>
                              <span className="font-medium text-xs">
                                {[
                                  paymentPayload.method,
                                  paymentPayload.card_holder_name,
                                  paymentPayload.card_no,
                                ]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Collapsible raw payload */}
                        {canViewRawPayload && (
                          <div className="pt-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full justify-between h-7 text-xs text-muted-foreground hover:text-foreground"
                              onClick={() => setShowRawPayload((prev) => !prev)}
                            >
                              <span>
                                {showRawPayload ? "Hide" : "Show"} Raw JSON Payload
                              </span>
                              {showRawPayload ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </Button>

                            {showRawPayload && (
                              <pre className="mt-2 p-2.5 rounded-lg bg-neutral-900 text-neutral-200 text-[11px] overflow-x-auto max-h-60 border border-neutral-800">
                                {JSON.stringify(paymentPayload, null, 2)}
                              </pre>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="p-3 text-center text-muted-foreground bg-neutral-50 dark:bg-neutral-900/50 rounded-lg">
                        <p className="font-medium">
                          No gateway response payload recorded.
                        </p>
                        <p className="text-[11px] mt-0.5">
                          The customer likely abandoned checkout or the payment
                          gateway has not posted back a webhook response.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Customer Info, Order Info, Totals */}
              <div className="lg:col-span-2 space-y-3">
                {/* Customer Details */}
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-primary">
                    <User className="w-4 h-4" />
                    Customer Details
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Name</span>
                      <span className="font-medium text-right">
                        {data.customer_name || "Unknown"}
                      </span>
                    </div>

                    {data.user?.email && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Email</span>
                        <span className="break-all text-right font-medium">
                          {data.user.email}
                        </span>
                      </div>
                    )}

                    {data.user?.phone && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Phone</span>
                        <span className="text-right font-medium">
                          {data.user.phone}
                        </span>
                      </div>
                    )}

                    {data.user?.address && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Address</span>
                        <span className="text-right font-medium">
                          {data.user.address}
                        </span>
                      </div>
                    )}

                    {data.user?.city && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">City</span>
                        <span className="text-right font-medium">
                          {data.user.city}
                        </span>
                      </div>
                    )}

                    {data.user?.postal_code && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Postal Code</span>
                        <span className="text-right font-medium">
                          {data.user.postal_code}
                        </span>
                      </div>
                    )}

                    {data.user?.country && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Country</span>
                        <span className="text-right font-medium">
                          {data.user.country}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Gift Details (if present) */}
                {data.giftDetails && (
                  <div className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 space-y-2 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-primary">
                      <Gift className="w-4 h-4" />
                      Gift Details
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {data.giftDetails.name && (
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">
                            Receiver Name
                          </span>
                          <span className="font-medium text-right">
                            {data.giftDetails.name}
                          </span>
                        </div>
                      )}
                      {data.giftDetails.phone && (
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Phone</span>
                          <span className="font-medium text-right">
                            {data.giftDetails.phone}
                          </span>
                        </div>
                      )}
                      {data.giftDetails.address && (
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Address</span>
                          <span className="font-medium text-right">
                            {data.giftDetails.address}
                          </span>
                        </div>
                      )}
                      {data.giftDetails.message && (
                        <div className="mt-1 pt-1 border-t text-[11px] text-muted-foreground">
                          <strong>Message:</strong> {data.giftDetails.message}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Order & Source Info */}
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-primary">
                    <Package className="w-4 h-4" />
                    Order Info
                  </div>
                  <div className="space-y-1.5 font-medium text-xs">
                    <div className="flex justify-between items-center bg-neutral-50 dark:bg-neutral-800/50 p-1.5 rounded-lg px-2">
                      <span className="text-muted-foreground">Source Device</span>
                      <span className="flex items-center gap-1">
                        {data.device === 1 ? (
                          <>
                            <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                            Android
                          </>
                        ) : data.device === 2 ? (
                          <>
                            <Smartphone className="w-3.5 h-3.5 text-rose-600" />
                            iOS
                          </>
                        ) : data.device === 3 ? (
                          <>
                            <Globe className="w-3.5 h-3.5 text-indigo-600" />
                            Web
                          </>
                        ) : (
                          data.source || "—"
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between items-center bg-neutral-50 dark:bg-neutral-800/50 p-1.5 rounded-lg px-2">
                      <span className="text-muted-foreground">Payment Method</span>
                      <span className="capitalize">
                        {data.payment_type_label ||
                          data.payment_type_name ||
                          data.type_name ||
                          "—"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center bg-neutral-50 dark:bg-neutral-800/50 p-1.5 rounded-lg px-2">
                      <span className="text-muted-foreground">Fulfillment</span>
                      <span className="capitalize">
                        {data.record_type === "pick_and_collect"
                          ? "Pick & Collect"
                          : "Delivery"}
                      </span>
                    </div>

                    {data.record_type === "pick_and_collect" && (
                      <div className="flex justify-between items-center bg-neutral-50 dark:bg-neutral-800/50 p-1.5 rounded-lg px-2">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          Pickup Location
                        </span>
                        <span className="font-semibold text-right">
                          {data.location_name || data.location || "—"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Financial Totals */}
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-100 dark:border-neutral-800 overflow-hidden">
                  <div className="p-3 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <CreditCard className="w-4 h-4" />
                      Payment Summary
                    </div>
                  </div>
                  <div className="p-3 space-y-2 text-xs">
                    {totals.originalSubTotal > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Original Subtotal</span>
                        <span className="font-medium text-foreground">
                          {Number(totals.originalSubTotal).toLocaleString(
                            "en-US",
                            { minimumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                    )}

                    {totals.productDiscountTotal > 0 && (
                      <div className="flex justify-between text-red-500 font-medium">
                        <span>Product Discounts</span>
                        <span>
                          -{" "}
                          {Number(totals.productDiscountTotal).toLocaleString(
                            "en-US",
                            { minimumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-medium text-foreground">
                        {Number(totals.subTotal || 0).toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    {(totals.discountAmount > 0 || totals.appliedCoupon) && (
                      <div className="flex justify-between text-red-500 font-medium">
                        <span>
                          Coupon Discount{" "}
                          {totals.appliedCoupon?.code
                            ? `(${totals.appliedCoupon.code})`
                            : ""}
                        </span>
                        <span>
                          -{" "}
                          {Number(
                            totals.discountAmount ||
                              totals.appliedCoupon?.amount ||
                              0,
                          ).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-muted-foreground">
                      <span>Courier Charge</span>
                      <span className="font-medium text-foreground">
                        {Number(totals.courierCharge || 0).toLocaleString(
                          "en-US",
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>

                    {totals.codCharge > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>COD Charge</span>
                        <span className="font-medium text-foreground">
                          {Number(totals.codCharge || 0).toLocaleString(
                            "en-US",
                            { minimumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-between font-bold text-sm">
                      <span className="text-primary">Net Total</span>
                      <span className="text-primary text-base">
                        {Number(
                          totals.netTotalWithCod ||
                            totals.netTotalWithoutCod ||
                            data.amount ||
                            0,
                        ).toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Footer */}
        <div className="p-3 bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2 shrink-0">
          {canMarkAsPaid && data && paymentStatus !== "success" && (
            <Button
              size="sm"
              onClick={() => setMarkPaidOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark as Paid
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>

      {canMarkAsPaid && (
        <MarkOrderPaidModal
          isOpen={markPaidOpen}
          onClose={() => setMarkPaidOpen(false)}
          orderId={String(data?.order_id || orderId)}
          initialOrder={data}
          onSuccess={() => {
            setMarkPaidOpen(false);
            onUpdate?.();
            onClose();
          }}
        />
      )}
    </Dialog>
  );
}
