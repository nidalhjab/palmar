import Image from "next/image";
import { cn } from "@/lib/cn";

/** Product photo with an on-brand placeholder when no image exists. */
export function ProductImage({
  src,
  alt,
  sizes,
  priority,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const url = src || "/placeholders/garment.svg";
  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={url.endsWith(".svg")}
      className={cn("object-cover", className)}
    />
  );
}
