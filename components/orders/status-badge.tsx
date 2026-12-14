"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/providers/i18n-provider";
import type { OrderStatus } from "@/lib/orders/status";

const TONES: Record<OrderStatus, BadgeTone> = {
  PENDING_APPROVAL: "warning",
  IN_PROGRESS: "info",
  ON_THE_WAY: "brand",
  DONE: "success",
  DECLINED: "neutral",
  CANCELED: "danger",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  return (
    <Badge tone={TONES[status]} dot>
      {t(`status.${status}`)}
    </Badge>
  );
}
