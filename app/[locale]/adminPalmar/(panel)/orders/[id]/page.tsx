import { Suspense } from "react";
import { OrderDetailView } from "@/components/admin/order-detail-view";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetailView id={id} />;
}

export default function OrderDetailPage({ params }: PageProps<"/[locale]/adminPalmar/orders/[id]">) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-lg" />}>
      <Detail params={params} />
    </Suspense>
  );
}
