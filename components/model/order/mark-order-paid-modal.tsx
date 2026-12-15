"use client";

import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { nodeApi } from "@/utils/api-node";
import { usePermissions } from "@/context/permissions";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Loader from "@/components/ui/loader";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Mail,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";

interface MarkOrderPaidModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  initialOrder?: any;
  onSuccess?: (result?: any) => void;
}

type PaymentFieldKind = "text" | "number" | "select";

interface PaymentFieldDef {
  key: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  kind?: PaymentFieldKind;
  options?: string[];
  colSpan?: 1 | 2;
}

const PAYHERE_METHODS = [
  "VISA",
  "MASTER",
  "AMEX",
  "CARD",
  "FRIMI",
  "GENIE",
  "EZCASH",
  "MCASH",
];

function getFieldDefinitions(paymentType: number): PaymentFieldDef[] {
  switch (paymentType) {
    case 2:
      return [
        {
          key: "payment_id",
          label: "PayHere Payment ID",
          required: true,
          placeholder: "e.g. 320047712173",
        },
        {
          key: "method",
          label: "Payment Method",
          kind: "select",
          options: PAYHERE_METHODS,
        },
        {
          key: "payhere_amount",
          label: "PayHere Amount (Rs.)",
          required: true,
          placeholder: "0.00",
        },
        {
          key: "captured_amount",
          label: "Captured Amount (Rs.)",
          placeholder: "0.00",
        },
        {
          key: "payhere_currency",
          label: "Currency",
          placeholder: "LKR",
        },
        {
          key: "status_code",
          label: "Status Code",
          placeholder: "2",
        },
        {
          key: "card_holder_name",
          label: "Card Holder Name",
          placeholder: "Name on card",
          colSpan: 2,
        },
        {
          key: "card_no",
          label: "Masked Card No",
          placeholder: "e.g. ************2522",
        },
        {
          key: "card_expiry",
          label: "Card Expiry (MMYY)",
          placeholder: "e.g. 0227",
        },
        {
          key: "status_message",
          label: "Status Message",
          placeholder: "Successfully received the VISA payment",
          colSpan: 2,
        },
        {
          key: "md5sig",
          label: "MD5 Signature (Optional — auto-computed if blank)",
          placeholder: "Leave blank to auto-compute on server",
          colSpan: 2,
        },
      ];
    case 3:
      return [
        {
          key: "purchase_id",
          label: "Mintpay Purchase ID",
          required: true,
          placeholder: "e.g. 3400644",
        },
        {
          key: "total_price",
          label: "Total Price (Rs.)",
          required: true,
          placeholder: "0.00",
        },
        {
          key: "channel",
          label: "Channel",
          placeholder: "Online",
        },
        {
          key: "mintpay_status",
          label: "Mintpay Status",
          placeholder: "Approved",
        },
        {
          key: "payment_status",
          label: "Payload Payment Status",
          placeholder: "success",
        },
        {
          key: "verified_with_mintpay",
          label: "Verified With Mintpay",
          kind: "select",
          options: ["true", "false"],
        },
        {
          key: "redirect_url",
          label: "Redirect URL",
          placeholder: "https://app.mintpay.lk/user-order/login/",
          colSpan: 2,
        },
        {
          key: "notes",
          label: "Payment Notes",
          placeholder: "Payment confirmed and reconciled",
          colSpan: 2,
        },
      ];
    case 4:
      return [
        {
          key: "trnId",
          label: "Koko Transaction ID (trnId)",
          required: true,
          placeholder: "e.g. a2ec4de3aa260c1a72a46881d9c5527d",
          colSpan: 2,
        },
        {
          key: "koko_status",
          label: "Koko Status",
          placeholder: "SUCCESS",
        },
        {
          key: "source",
          label: "Callback Source",
          placeholder: "koko_return_redirect",
        },
        {
          key: "signature_valid",
          label: "Signature Valid",
          kind: "select",
          options: ["true", "false"],
        },
        {
          key: "verified_with_koko",
          label: "Verified With Koko",
          kind: "select",
          options: ["true", "false"],
        },
      ];
    case 1:
    default:
      return [
        {
          key: "reference_no",
          label: "Verification Reference",
          placeholder: "e.g. COD-123456",
        },
        {
          key: "amount",
          label: "Order Amount (Rs.)",
          required: true,
          placeholder: "0.00",
        },
        {
          key: "status_message",
          label: "Verification Status Note",
          placeholder: "Manually verified COD payment",
          colSpan: 2,
        },
      ];
  }
}

function getExpectedAmount(order: any): string {
  if (!order) return "0.00";
  const paymentType = Number(order.type);
  const totals = order.totals || {};
  const rawAmount =
    paymentType === 1
      ? (totals.netTotalWithCod ?? totals.netTotalWithoutCod ?? order.amount ?? 0)
      : (totals.netTotalWithoutCod ??
        totals.netTotalWithCod ??
        order.amount ??
        0);
  const num = Number(rawAmount);
  return Number.isFinite(num) ? num.toFixed(2) : "0.00";
}

function buildInitialFormState(order: any): Record<string, string> {
  if (!order) return {};
  const paymentType = Number(order.type);
  const expected = getExpectedAmount(order);
  const orderId = String(order.order_id || order.id || "");
  const payload =
    order.payment_payload && typeof order.payment_payload === "object"
      ? order.payment_payload
      : order.raw_payment_payload && typeof order.raw_payment_payload === "object"
        ? order.raw_payment_payload
        : {};

  switch (paymentType) {
    case 2: {
      const initialMethod = String(payload.method || "VISA").toUpperCase();
      const initialAmount = String(payload.payhere_amount || expected);
      return {
        payment_id: String(payload.payment_id || payload.paymentId || ""),
        method: initialMethod,
        payhere_amount: initialAmount,
        captured_amount: String(payload.captured_amount || initialAmount),
        payhere_currency: String(payload.payhere_currency || "LKR"),
        merchant_id: String(payload.merchant_id || "216131"),
        card_holder_name: String(payload.card_holder_name || ""),
        card_no: String(payload.card_no || ""),
        card_expiry: String(payload.card_expiry || ""),
        status_code: "2",
        status_message: `Successfully received the ${initialMethod} payment`,
        md5sig: String(payload.md5sig || ""),
        recurring: String(payload.recurring || "0"),
        custom_1: String(payload.custom_1 || ""),
        custom_2: String(payload.custom_2 || ""),
      };
    }
    case 3: {
      const storedPurchaseId = String(
        payload.purchase_id || payload.purchaseId || "",
      );
      return {
        purchase_id:
          storedPurchaseId === "[object Object]" ? "" : storedPurchaseId,
        total_price: String(payload.total_price ?? expected),
        channel: String(payload.channel || "Online"),
        mintpay_status: "Approved",
        payment_status: "success",
        verified_with_mintpay: "true",
        redirect_url: String(
          payload.redirect_url || "https://app.mintpay.lk/user-order/login/",
        ),
        notes: String(payload.notes || "Payment confirmed and reconciled"),
      };
    }
    case 4:
      return {
        body_order_id: String(payload.body?.order_id || orderId),
        trnId: String(payload.trnId || payload.trn_id || ""),
        koko_status: "SUCCESS",
        source: String(payload.source || "koko_return_redirect"),
        signature_valid: "true",
        verified_with_koko: "true",
      };
    case 1:
    default:
      return {
        reference_no: String(payload.reference_no || `COD-${orderId}`),
        amount: String(payload.amount || expected),
        status_message: "Manually verified COD payment",
      };
  }
}

export default function MarkOrderPaidModal({
  isOpen,
  onClose,
  orderId,
  initialOrder,
  onSuccess,
}: MarkOrderPaidModalProps) {
  const { hasPermission, user } = usePermissions();
  const { toast } = useToast();
  const canMarkAsPaid = hasPermission("mark pending-order-paid");

  const [order, setOrder] = useState<any>(initialOrder || null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [clearCart, setClearCart] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [note, setNote] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    verified: boolean;
    message: string;
    status?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hydrateFromOrder = useCallback((resolvedOrder: any) => {
    setOrder(resolvedOrder);
    setFormValues(buildInitialFormState(resolvedOrder));
    setFieldErrors({});
    setVerifyFeedback(null);
    setNote("");

    const isPickAndCollect =
      String(resolvedOrder?.record_type || "").toLowerCase() ===
      "pick_and_collect";
    setClearCart(!isPickAndCollect);

    const customerEmail =
      resolvedOrder?.user?.email || resolvedOrder?.customer_email || "";
    setSendEmail(Boolean(customerEmail));
  }, []);

  useEffect(() => {
    if (!isOpen || !orderId) {
      setOrder(null);
      setFormValues({});
      setFieldErrors({});
      setVerifyFeedback(null);
      setLoadError(null);
      return;
    }

    if (initialOrder) {
      hydrateFromOrder(initialOrder);
    }

    let mounted = true;
    const fetchOrderDetails = async () => {
      setLoadingOrder(true);
      setLoadError(null);
      try {
        const { data } = await nodeApi.get(`/orders/pending/${orderId}`);
        const resolved = data?.data || data;
        if (mounted && resolved) {
          hydrateFromOrder(resolved);
        }
      } catch (err: any) {
        if (mounted) {
          setLoadError(
            err.response?.data?.message ||
              err.message ||
              "Failed to load pending order details.",
          );
        }
      } finally {
        if (mounted) {
          setLoadingOrder(false);
        }
      }
    };

    fetchOrderDetails();

    return () => {
      mounted = false;
    };
  }, [isOpen, orderId, initialOrder, hydrateFromOrder]);

  const paymentType = Number(order?.type || 0);
  const isPickAndCollect =
    String(order?.record_type || "").toLowerCase() === "pick_and_collect";
  const customerEmail = order?.user?.email || order?.customer_email || "";
  const paymentTypeLabel =
    order?.payment_type_label ||
    order?.payment_type_name ||
    (paymentType ? `Type ${paymentType}` : "Unknown");
  const expectedAmount = getExpectedAmount(order);
  const fieldDefs = getFieldDefinitions(paymentType);
  const canVerifyGateway = [2, 3, 4].includes(paymentType);

  const updateField = (key: string, value: string) => {
    setFormValues((prev) => {
      const next: Record<string, string> = { ...prev, [key]: value };
      if (paymentType === 2) {
        if (
          key === "method" &&
          (!prev.status_message ||
            prev.status_message.startsWith("Successfully received the "))
        ) {
          next.status_message = `Successfully received the ${value} payment`;
        }
        if (
          key === "payhere_amount" &&
          (!prev.captured_amount ||
            prev.captured_amount === prev.payhere_amount)
        ) {
          next.captured_amount = value;
        }
      }
      return next;
    });
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleVerifyGateway = async () => {
    if (!orderId || !canVerifyGateway) return;
    setVerifying(true);
    setVerifyFeedback(null);
    try {
      const body =
        paymentType === 3 && formValues.purchase_id
          ? { purchase_id: formValues.purchase_id.trim() }
          : {};
      const { data } = await nodeApi.post(
        `/orders/pending/${orderId}/verify-gateway`,
        body,
      );

      if (data?.suggested_payload && typeof data.suggested_payload === "object") {
        setFormValues((prev) => {
          const next = { ...prev };
          for (const [k, v] of Object.entries(data.suggested_payload)) {
            if (v !== undefined && v !== null && String(v) !== "") {
              next[k] = String(v);
            }
          }
          return next;
        });
        setFieldErrors({});
      }

      setVerifyFeedback({
        verified: Boolean(data?.verified),
        status: data?.status,
        message:
          data?.message || "Gateway response retrieved. Review fields below.",
      });
    } catch (err: any) {
      setVerifyFeedback({
        verified: false,
        status: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Could not verify order with payment gateway.",
      });
    } finally {
      setVerifying(false);
    }
  };

  const validateClientForm = (): boolean => {
    const errs: Record<string, string> = {};
    for (const field of fieldDefs) {
      if (field.required && !String(formValues[field.key] || "").trim()) {
        errs[field.key] = `${field.label} is required.`;
      }
    }

    const amountKey =
      paymentType === 2
        ? "payhere_amount"
        : paymentType === 3
          ? "total_price"
          : "amount";
    if (formValues[amountKey] !== undefined) {
      const num = Number(String(formValues[amountKey]).replace(/,/g, "").trim());
      if (!Number.isFinite(num) || num <= 0) {
        errs[amountKey] = "Must be a valid amount greater than 0.";
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMarkAsPaid || !orderId) return;
    if (!validateClientForm()) return;

    setSubmitting(true);
    try {
      const { data } = await nodeApi.post(
        `/orders/pending/${orderId}/mark-paid`,
        {
          payment_details: formValues,
          clear_cart: isPickAndCollect ? false : clearCart,
          send_email: sendEmail,
          gateway_verified: Boolean(verifyFeedback?.verified),
          note: note.trim() || null,
          marked_paid_by: user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
              }
            : null,
        },
      );

      const ops = data?.operations || {};
      const summaryParts: string[] = [
        "Payment status set to success",
      ];
      if (!isPickAndCollect && clearCart) {
        summaryParts.push(
          ops.cart_cleared
            ? `Cart cleared (${ops.deleted_cart_items || 0} item${ops.deleted_cart_items === 1 ? "" : "s"})`
            : "Cart already empty",
        );
      }
      if (sendEmail) {
        summaryParts.push(
          ops.email_sent
            ? "Confirmation email sent"
            : `Email not sent (${ops.email_error || "unavailable"})`,
        );
      }

      toast({
        title: `Order #${orderId} Marked as Paid`,
        description: summaryParts.join(" · "),
        type: "success",
      });

      onSuccess?.(data);
      onClose();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      if (apiErrors && typeof apiErrors === "object" && !Array.isArray(apiErrors)) {
        setFieldErrors(apiErrors);
      }
      toast({
        title: "Failed to mark order as paid",
        description:
          err.response?.data?.message ||
          err.message ||
          "An unexpected error occurred.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-background">
        {/* Header */}
        <DialogHeader className="p-5 pb-4 bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold flex items-center gap-2 flex-wrap">
                  Mark Order #{orderId} as Paid
                  {order && (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold bg-neutral-50 dark:bg-neutral-800"
                    >
                      {paymentTypeLabel}
                    </Badge>
                  )}
                </DialogTitle>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Update gateway payment payload, set payment status to success,
                  clear cart, and send customer confirmation.
                </p>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        {!canMarkAsPaid ? (
          <div className="p-6 flex items-center gap-3 text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>
              You do not have permission to mark pending orders as paid.
            </span>
          </div>
        ) : loadingOrder && !order ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16">
            <Loader />
            <p className="text-xs text-muted-foreground mt-3">
              Loading order payment details...
            </p>
          </div>
        ) : loadError && !order ? (
          <div className="flex-1 flex flex-col items-center justify-center py-14 px-6 text-center">
            <AlertCircle className="h-9 w-9 text-red-500 mb-3" />
            <p className="text-sm font-semibold">Unable to Load Order</p>
            <p className="text-xs text-muted-foreground mt-1">{loadError}</p>
          </div>
        ) : order ? (
          <form
            id="mark-order-paid-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-5 bg-neutral-50/40 dark:bg-neutral-950/30"
          >
            {/* Order Overview Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Customer
                </p>
                <p className="font-semibold text-foreground mt-0.5 truncate">
                  {order.customer_name || "N/A"}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {customerEmail || "No email on record"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Fulfillment & Status
                </p>
                <p className="font-semibold text-foreground mt-0.5 capitalize">
                  {isPickAndCollect ? "Pick & Collect" : "Delivery"}
                </p>
                <p className="text-[11px] text-amber-600 dark:text-amber-400 capitalize">
                  Payment: {order.payment_status || "unknown"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Expected Total
                </p>
                <p className="font-bold text-sm text-primary mt-0.5 flex items-center gap-1.5">
                  <Banknote className="h-4 w-4 text-emerald-600" />
                  Rs. {Number(expectedAmount).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
            </div>

            {/* Gateway Verification Banner / Trigger */}
            {canVerifyGateway && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-xs font-semibold">
                        Verify with {paymentTypeLabel} Gateway
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {paymentType === 3
                          ? "Fetches live status using the Mintpay Purchase ID below."
                          : `Checks live ${paymentTypeLabel} API records and pre-fills verified details.`}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleVerifyGateway}
                    disabled={verifying || submitting}
                    className="h-8 text-xs font-semibold gap-1.5"
                  >
                    {verifying ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {verifying ? "Checking..." : "Verify with Gateway"}
                  </Button>
                </div>

                {verifyFeedback && (
                  <div
                    className={cn(
                      "px-3 py-2 rounded-lg text-xs flex items-start gap-2 border",
                      verifyFeedback.verified
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                        : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
                    )}
                  >
                    {verifyFeedback.verified ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>{verifyFeedback.message}</span>
                  </div>
                )}
              </div>
            )}

            {/* Payment-Type Specific Form Fields */}
            <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 space-y-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {paymentTypeLabel} Payment Payload Details
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  Existing payload keys will be preserved
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {fieldDefs.map((field) => {
                  const errorMsg = fieldErrors[field.key];
                  const val = formValues[field.key] ?? "";

                  return (
                    <div
                      key={field.key}
                      className={cn(
                        "space-y-1.5",
                        field.colSpan === 2 && "sm:col-span-2",
                      )}
                    >
                      <Label
                        htmlFor={`mark-paid-${field.key}`}
                        className="text-xs font-medium flex items-center gap-1"
                      >
                        {field.label}
                        {field.required && (
                          <span className="text-red-500">*</span>
                        )}
                      </Label>

                      {field.kind === "select" && field.options ? (
                        <Select
                          value={val}
                          onValueChange={(next) => updateField(field.key, next)}
                        >
                          <SelectTrigger
                            id={`mark-paid-${field.key}`}
                            className="h-9 text-xs"
                          >
                            <SelectValue placeholder="Select method" />
                          </SelectTrigger>
                          <SelectContent>
                            {field.options.map((opt) => (
                              <SelectItem
                                key={opt}
                                value={opt}
                                className="text-xs"
                              >
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id={`mark-paid-${field.key}`}
                          value={val}
                          onChange={(e) =>
                            updateField(field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          aria-invalid={Boolean(errorMsg)}
                          className={cn(
                            "h-9 text-xs",
                            errorMsg && "border-red-500 focus-visible:ring-red-500",
                          )}
                        />
                      )}

                      {errorMsg && (
                        <p className="text-[11px] text-red-500">{errorMsg}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Post-Payment Operations */}
            <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Post-Payment Actions
              </h4>

              <div className="space-y-2.5">
                <label
                  htmlFor="mark-paid-clear-cart"
                  className={cn(
                    "flex items-start gap-2.5 text-xs select-none",
                    isPickAndCollect ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                  )}
                >
                  <Checkbox
                    id="mark-paid-clear-cart"
                    checked={isPickAndCollect ? false : clearCart}
                    disabled={isPickAndCollect || submitting}
                    onCheckedChange={(checked) => setClearCart(Boolean(checked))}
                    className="mt-0.5"
                  />
                  <div>
                    <span className="font-medium flex items-center gap-1.5">
                      <ShoppingCart className="h-3.5 w-3.5 text-muted-foreground" />
                      Clear customer&apos;s shopping cart
                    </span>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {isPickAndCollect
                        ? "Not applicable for Pick & Collect orders (cart is not used)."
                        : "Removes remaining cart items so the customer does not see duplicate items."}
                    </p>
                  </div>
                </label>

                <label
                  htmlFor="mark-paid-send-email"
                  className={cn(
                    "flex items-start gap-2.5 text-xs select-none",
                    !customerEmail ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                  )}
                >
                  <Checkbox
                    id="mark-paid-send-email"
                    checked={customerEmail ? sendEmail : false}
                    disabled={!customerEmail || submitting}
                    onCheckedChange={(checked) => setSendEmail(Boolean(checked))}
                    className="mt-0.5"
                  />
                  <div>
                    <span className="font-medium flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                      Send order confirmation email to customer
                    </span>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {customerEmail
                        ? `Sends invoice & confirmation email to ${customerEmail}.`
                        : "No email address found for this customer account."}
                    </p>
                  </div>
                </label>
              </div>

              <div className="pt-1 space-y-1.5">
                <Label htmlFor="mark-paid-note" className="text-xs font-medium">
                  Admin Resolution Note (Optional)
                </Label>
                <Textarea
                  id="mark-paid-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Verified in PayHere merchant portal after mobile redirect interruption"
                  className="min-h-[60px] text-xs"
                  maxLength={1000}
                />
              </div>

              <div className="p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-[11px] text-blue-800 dark:text-blue-300">
                Fulfillment status (currently{" "}
                <strong className="capitalize">{order.status || "pending"}</strong>)
                remains unchanged. The order will move to{" "}
                <strong>Orders Management</strong> so staff can confirm and run
                stock deduction normally.
              </div>
            </div>
          </form>
        ) : null}

        {/* Footer */}
        <div className="p-3.5 bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          {canMarkAsPaid && order && (
            <Button
              type="submit"
              form="mark-order-paid-form"
              size="sm"
              disabled={submitting || verifying || loadingOrder}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              {submitting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {submitting ? "Processing..." : "Confirm & Mark as Paid"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
