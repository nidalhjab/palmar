import { Suspense } from "react";
import { ProductEditor } from "@/components/admin/product-editor";
import { ProductFormSkeleton } from "@/components/admin/product-form";

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductEditor id={id} />;
}

export default function EditProductPage({ params }: PageProps<"/[locale]/adminPalmar/products/[id]">) {
  return (
    <Suspense fallback={<ProductFormSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
