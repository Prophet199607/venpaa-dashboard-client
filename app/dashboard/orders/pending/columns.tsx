"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Smartphone,
  Globe,
  MoreVertical,
  Eye,
  MapPin,
  Truck,
  Package,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export interface PendingOrder {
  id: string | number;
  order_id: string | number;
  record_type: "delivery" | "pick_and_collect" | "checkout" | string;
  user_id?: number;
  customer_name: string;
  device?: number;
  source?: string;
  type?: number;
  type_name?: string;
  payment_type_label?: string;
  payment_type_name?: string;
  status: string;
  payment_status: string;
  payment_payload?: any;
  raw_payment_payload?: any;
  amount: number;
  totals?: any;
  location?: string;
  location_name?: string;
  created_at: string;
  updated_at?: string;
  phone?: string;
  customer_email?: string;
}

export function getPaymentStatusConfig(status?: string | null) {
  const key = (status || "unknown").toLowerCase();
  switch (key) {
    case "failed":
      return {
        label: "Failed",
        icon: XCircle,
        className:
          "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800",
      };
    case "canceled":
    case "cancelled":
      return {
        label: "Canceled",
        icon: AlertTriangle,
        className:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800",
      };
    case "pending":
      return {
        label: "Pending",
        icon: Clock,
        className:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
      };
    default:
      return {
        label: status || "Unknown",
        icon: Clock,
        className:
          "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
      };
  }
}

export const getPendingOrderColumns = (
  onView: (id: string) => void,
  onMarkPaid?: (order: PendingOrder) => void,
): ColumnDef<PendingOrder>[] => [
  {
    accessorKey: "order_id",
    header: "Order No",
    cell: ({ row }) => {
      const order = row.original;
      return (
        <span className="font-semibold text-primary text-xs">
          #{order.order_id || order.id}
        </span>
      );
    },
  },
  {
    accessorKey: "device",
    header: "Source",
    cell: ({ row }) => {
      const device = row.original.device;
      if (device === 1) {
        return (
          <Badge
            variant="outline"
            className="flex w-fit items-center gap-1 text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
          >
            <Smartphone className="h-3 w-3" />
            Android
          </Badge>
        );
      }
      if (device === 2) {
        return (
          <Badge
            variant="outline"
            className="flex w-fit items-center gap-1 text-[10px] px-1.5 py-0.5 bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800"
          >
            <Smartphone className="h-3 w-3" />
            iOS
          </Badge>
        );
      }
      if (device === 3) {
        return (
          <Badge
            variant="outline"
            className="flex w-fit items-center gap-1 text-[10px] px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800"
          >
            <Globe className="h-3 w-3" />
            Web
          </Badge>
        );
      }
      return (
        <span className="text-muted-foreground text-xs">
          {row.original.source || "—"}
        </span>
      );
    },
  },
  {
    accessorKey: "record_type",
    header: "Type",
    cell: ({ row }) => {
      const order = row.original;
      const isPickAndCollect =
        order.record_type === "pick_and_collect" ||
        (order.type_name || "").toLowerCase().includes("pick");

      return (
        <div className="flex flex-col gap-0.5">
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-2 py-0.5 w-fit uppercase font-semibold flex items-center gap-1",
              isPickAndCollect
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
                : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800",
            )}
          >
            {isPickAndCollect ? (
              <>
                <MapPin className="h-3 w-3" /> Pick & Collect
              </>
            ) : (
              <>
                <Truck className="h-3 w-3" /> Delivery
              </>
            )}
          </Badge>
          {isPickAndCollect && (order.location_name || order.location) && (
            <span className="text-[10px] text-muted-foreground">
              {order.location_name || order.location}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "customer_name",
    header: "Customer",
    cell: ({ row }) => {
      const customer = row.original.customer_name || "N/A";
      const phone = row.original.phone;
      return (
        <div className="flex flex-col">
          <p className="font-medium text-xs">{customer}</p>
          {phone && (
            <p className="text-[10px] text-muted-foreground">{phone}</p>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "created_at",
    header: "Order Date",
    cell: ({ row }) => {
      const dateStr = row.original.created_at;
      if (!dateStr)
        return <span className="text-muted-foreground text-xs">—</span>;
      const d = new Date(dateStr);
      return (
        <div className="flex flex-col text-xs">
          <span className="font-medium whitespace-nowrap">
            {d.toLocaleDateString("en-CA")}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {d.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "amount",
    header: () => <div className="text-right w-full">Amount</div>,
    cell: ({ row }) => {
      const amt = Number(row.original.amount || 0);
      return (
        <div className="text-right font-semibold tabular-nums text-xs">
          {amt.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </div>
      );
    },
  },
  {
    accessorKey: "type",
    header: "Payment Method",
    cell: ({ row }) => {
      const label =
        row.original.payment_type_label ||
        row.original.payment_type_name ||
        row.original.type_name ||
        "—";
      return (
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </span>
      );
    },
  },
  {
    accessorKey: "payment_status",
    header: "Payment Status",
    cell: ({ row }) => {
      const config = getPaymentStatusConfig(row.original.payment_status);
      const Icon = config.icon;
      return (
        <Badge
          variant="outline"
          className={cn(
            "flex w-fit items-center gap-1 capitalize text-[10px] px-2 py-0.5 font-semibold",
            config.className,
          )}
        >
          <Icon className="h-3 w-3" />
          {config.label}
        </Badge>
      );
    },
  },
  {
    id: "actions",
    header: "Action",
    cell: ({ row }) => {
      const orderId = String(row.original.order_id || row.original.id);
      return (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className={onMarkPaid ? "w-[160px]" : "w-[120px]"}
          >
            <DropdownMenuItem onSelect={() => onView(orderId)}>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            {onMarkPaid &&
              String(row.original.payment_status || "").toLowerCase() !==
                "success" && (
                <DropdownMenuItem
                  onSelect={() => onMarkPaid(row.original)}
                  className="text-emerald-600 dark:text-emerald-400 focus:text-emerald-700 dark:focus:text-emerald-300"
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Mark as Paid
                </DropdownMenuItem>
              )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
