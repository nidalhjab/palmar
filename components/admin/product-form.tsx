"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAttributes, useCreateColor, useCreateSize, useSaveProduct, useUploadImage } from "@/hooks/admin/use-admin-products";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { AdminPageHeader } from "./admin-shell";
import { Panel } from "./admin-ui";
import { Button } from "@/components/ui/button";
import { FormField, fieldA11y } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AlertIcon, ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, ImageIcon, PlusIcon, StarIcon, TrashIcon, UploadIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { ApiClientError } from "@/lib/http";
import { fieldError } from "@/lib/form";
import { pick } from "@/lib/i18n/localized";
import { cn } from "@/lib/cn";
import { productInputSchema, type ProductInput } from "@/schemas/product";
import type { AdminProductDetail, ColorDTO, SizeDTO } from "@/types/dto";

type ImageItem = {
  key: string;
  id?: string;
  imageUrl: string;
  storageKey: string | null;
  width: number | null;
  height: number | null;
  altText: string;
  colorId: string | null;
  isDefault: boolean;
  uploading?: boolean;
};

type VariantCell = { stock: string; sku: string };

type Values = {
  title: string;
  titleAr: string;
  slug: string;
  description: string;
  descriptionAr: string;
  categoryId: string;
  price: string;
  isPublished: boolean;
  isFeatured: boolean;
  hasColors: boolean;
  hasSizes: boolean;
  colorIds: string[];
  sizeIds: string[];
  cells: Record<string, VariantCell>;
  images: ImageItem[];
};

const keyOf = (colorId: string | null, sizeId: string | null) => `${colorId ?? "-"}:${sizeId ?? "-"}`;
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

function initialValues(p?: AdminProductDetail): Values {
  if (!p) {
    return {
      title: "",
      titleAr: "",
      slug: "",
      description: "",
      descriptionAr: "",
      categoryId: "",
      price: "",
      isPublished: false,
      isFeatured: false,
      hasColors: true,
      hasSizes: true,
      colorIds: [],
      sizeIds: [],
      cells: {},
      images: [],
    };
  }
  const cells: Record<string, VariantCell> = {};
  for (const v of p.variants) cells[keyOf(v.colorId, v.sizeId)] = { stock: String(v.stockQuantity), sku: v.sku };
  return {
    title: p.title,
    titleAr: p.titleAr,
    slug: p.slug,
    description: p.description,
    descriptionAr: p.descriptionAr,
    categoryId: p.categoryId,
    price: String(p.price),
    isPublished: p.isPublished,
    isFeatured: p.isFeatured,
    hasColors: p.hasColors,
    hasSizes: p.hasSizes,
    colorIds: [...new Set(p.variants.map((v) => v.colorId).filter((c): c is string => !!c))],
    sizeIds: [...new Set(p.variants.map((v) => v.sizeId).filter((s): s is string => !!s))],
    cells,
    images: p.images.map((i) => ({
      key: i.id,
      id: i.id,
      imageUrl: i.imageUrl,
      storageKey: i.storageKey,
      width: i.width,
      height: i.height,
      altText: i.altText ?? "",
      colorId: i.colorId,
      isDefault: i.isDefault,
    })),
  };
}

/** Variant combinations implied by the enabled options. */
function combinations(v: Values, sizes: SizeDTO[]) {
  const sizeOrder = (id: string) => sizes.find((s) => s.id === id)?.sortOrder ?? 0;
  const colorList: (string | null)[] = v.hasColors ? v.colorIds : [null];
  const sizeList: (string | null)[] = v.hasSizes ? [...v.sizeIds].sort((a, b) => sizeOrder(a) - sizeOrder(b)) : [null];
  const out: { colorId: string | null; sizeId: string | null; key: string }[] = [];
  for (const c of colorList) for (const s of sizeList) out.push({ colorId: c, sizeId: s, key: keyOf(c, s) });
  return out;
}

function toInput(v: Values, sizes: SizeDTO[]): ProductInput {
  const combos = combinations(v, sizes);
  const usable = (v.hasColors && v.colorIds.length === 0) || (v.hasSizes && v.sizeIds.length === 0) ? [] : combos;
  return {
    title: v.title,
    titleAr: v.titleAr,
    slug: v.slug,
    description: v.description,
    descriptionAr: v.descriptionAr,
    categoryId: v.categoryId,
    price: Number(v.price),
    isPublished: v.isPublished,
    isFeatured: v.isFeatured,
    hasColors: v.hasColors,
    hasSizes: v.hasSizes,
    variants: usable.map((c) => ({
      colorId: c.colorId,
      sizeId: c.sizeId,
      sku: v.cells[c.key]?.sku?.trim() || undefined,
      stockQuantity: Number(v.cells[c.key]?.stock ?? 0) || 0,
    })),
    images: v.images
      .filter((i) => !i.uploading)
      .map((i) => ({
        id: i.id,
        imageUrl: i.imageUrl,
        storageKey: i.storageKey,
        width: i.width,
        height: i.height,
        altText: i.altText || null,
        colorId: v.hasColors && i.colorId && v.colorIds.includes(i.colorId) ? i.colorId : null,
        isDefault: i.isDefault,
      })),
  };
}

export function ProductForm({ product }: { product?: AdminProductDetail }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const attrs = useAttributes();
  const save = useSaveProduct(product?.id);
  const [issues, setIssues] = useState<string[]>([]);
  const slugTouched = useRef(Boolean(product));
  const colors = attrs.data?.colors ?? [];
  const sizes = attrs.data?.sizes ?? [];

  const form = useForm({
    defaultValues: initialValues(product),
    onSubmit: async ({ value, formApi }) => {
      if (value.images.some((i) => i.uploading)) return;
      const input = toInput(value, sizes);
      const parsed = productInputSchema.safeParse(input);
      if (!parsed.success) {
        const msgs = [...new Set(parsed.error.issues.map((i) => i.message))];
        const missing = value.hasColors
          ? value.colorIds.filter((c) => !value.images.some((img) => img.colorId === c)).map((c) => pick(locale, colors.find((x) => x.id === c)?.nameEn ?? "", colors.find((x) => x.id === c)?.nameAr))
          : [];
        setIssues(msgs.map((m) => (m === "validation.colorImageRequired" && missing.length ? t("admin.form.missingColorImages", { colors: missing.join(", ") }) : m.startsWith("validation.") ? t(m) : m)));
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setIssues([]);
      try {
        const saved = await save.mutateAsync(parsed.data);
        toast.success(t(product ? "admin.form.saved" : "admin.form.created"));
        formApi.reset(value);
        if (!product) router.replace(`/adminPalmar/products/${saved.id}`);
      } catch (err) {
        const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
        setIssues([t(`errors.${code}`)]);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
  });

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (form.state.isDirty && !form.state.isSubmitted) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [form]);

  const submitted = form.state.submissionAttempts > 0;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <Link href="/adminPalmar/products" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeftIcon size={16} /> {t("admin.nav.products")}
      </Link>
      <AdminPageHeader
        title={product ? t("admin.form.editTitle") : t("admin.form.newTitle")}
        subtitle={product?.title}
        actions={
          <form.Subscribe selector={(s) => [s.isSubmitting, s.values.images.some((i) => i.uploading)] as const}>
            {([submitting, uploading]) => (
              <Button type="submit" loading={submitting} disabled={uploading}>
                {product ? t("admin.form.save") : t("admin.form.create_product")}
              </Button>
            )}
          </form.Subscribe>
        }
      />

      {issues.length > 0 && (
        <div role="alert" className="mb-6 flex items-start gap-3 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm">
          <AlertIcon size={18} className="mt-0.5 shrink-0 text-danger" />
          <ul className="flex flex-col gap-1">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* ───── Basics ───── */}
          <Panel title={t("admin.form.basics")}>
            <div className="grid gap-5 md:grid-cols-2">
              <form.Field
                name="title"
                validators={{ onBlur: productInputSchema.shape.title }}
                listeners={{
                  onChange: ({ value }) => {
                    if (!slugTouched.current) form.setFieldValue("slug", slugify(value));
                  },
                }}
              >
                {(field) => {
                  const err = fieldError(field.state.meta, t, submitted);
                  return (
                    <FormField id="title" label={t("admin.form.title")} error={err}>
                      <Input {...fieldA11y("title", err)} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} onBlur={field.handleBlur} />
                    </FormField>
                  );
                }}
              </form.Field>
              <form.Field name="titleAr">
                {(field) => (
                  <FormField id="titleAr" label={t("admin.form.titleAr")} optionalLabel={t("common.optional")}>
                    <Input id="titleAr" dir="rtl" lang="ar" value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} />
                  </FormField>
                )}
              </form.Field>
              <form.Field name="slug" validators={{ onBlur: productInputSchema.shape.slug }}>
                {(field) => {
                  const err = fieldError(field.state.meta, t, submitted);
                  return (
                    <FormField id="slug" label={t("admin.form.slug")} error={err} hint={t("admin.form.slugHint", { slug: field.state.value || "…" })} className="md:col-span-2">
                      <div className="flex gap-2">
                        <Input
                          {...fieldA11y("slug", err, true)}
                          dir="ltr"
                          value={field.state.value}
                          onChange={(e) => {
                            slugTouched.current = true;
                            field.handleChange(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                          }}
                          onBlur={field.handleBlur}
                        />
                        <Button
                          variant="outline"
                          onClick={() => {
                            slugTouched.current = false;
                            field.handleChange(slugify(form.getFieldValue("title")));
                          }}
                        >
                          {t("admin.form.generateSlug")}
                        </Button>
                      </div>
                    </FormField>
                  );
                }}
              </form.Field>
              <form.Field name="description" validators={{ onBlur: productInputSchema.shape.description }}>
                {(field) => {
                  const err = fieldError(field.state.meta, t, submitted);
                  return (
                    <FormField id="description" label={t("admin.form.description")} error={err} className="md:col-span-2">
                      <Textarea {...fieldA11y("description", err)} rows={5} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} onBlur={field.handleBlur} />
                    </FormField>
                  );
                }}
              </form.Field>
              <form.Field name="descriptionAr">
                {(field) => (
                  <FormField id="descriptionAr" label={t("admin.form.descriptionAr")} optionalLabel={t("common.optional")} className="md:col-span-2">
                    <Textarea id="descriptionAr" dir="rtl" lang="ar" rows={4} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} />
                  </FormField>
                )}
              </form.Field>
            </div>
          </Panel>

          {/* ───── Options & inventory ───── */}
          <Panel title={t("admin.form.options")}>
            <p className="-mt-1 mb-5 text-sm text-muted">{t("admin.form.optionsHint")}</p>
            <form.Subscribe selector={(s) => s.values}>
              {(values) => (
                <VariantsEditor
                  values={values}
                  colors={colors}
                  sizes={sizes}
                  setValue={(name, v) => form.setFieldValue(name, v as never)}
                />
              )}
            </form.Subscribe>
          </Panel>

          {/* ───── Images ───── */}
          <Panel title={t("admin.form.images")}>
            <form.Subscribe selector={(s) => [s.values.images, s.values.hasColors, s.values.colorIds] as const}>
              {([images, hasColors, colorIds]) => (
                <ImagesEditor
                  images={images}
                  colors={hasColors ? colors.filter((c) => colorIds.includes(c.id)) : []}
                  onChange={(next) => form.setFieldValue("images", next)}
                  getImages={() => form.getFieldValue("images")}
                />
              )}
            </form.Subscribe>
          </Panel>
        </div>

        {/* ───── Sidebar ───── */}
        <div className="flex flex-col gap-6 xl:sticky xl:top-24 xl:self-start">
          <Panel title={t("admin.form.visibility")}>
            <div className="flex flex-col gap-5">
              <form.Field name="isPublished">
                {(field) => (
                  <Switch id="isPublished" checked={field.state.value} onChange={field.handleChange} label={t("admin.form.published")} description={t("admin.form.publishedHint")} />
                )}
              </form.Field>
              <form.Field name="isFeatured">
                {(field) => (
                  <Switch id="isFeatured" checked={field.state.value} onChange={field.handleChange} label={t("admin.form.featured")} description={t("admin.form.featuredHint")} />
                )}
              </form.Field>
            </div>
          </Panel>
          <Panel>
            <div className="flex flex-col gap-5">
              <form.Field name="categoryId" validators={{ onSubmit: ({ value }) => (value ? undefined : "validation.required") }}>
                {(field) => {
                  const err = fieldError(field.state.meta, t, submitted);
                  return (
                    <FormField id="categoryId" label={t("admin.form.category")} error={err}>
                      <Select {...fieldA11y("categoryId", err)} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} onBlur={field.handleBlur}>
                        <option value="">{t("admin.form.selectCategory")}</option>
                        {attrs.data?.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {pick(locale, c.nameEn, c.nameAr)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  );
                }}
              </form.Field>
              <form.Field name="price" validators={{ onBlur: ({ value }) => (value === "" || !productInputSchema.shape.price.safeParse(Number(value)).success ? "validation.price" : undefined) }}>
                {(field) => {
                  const err = fieldError(field.state.meta, t, submitted);
                  return (
                    <FormField id="price" label={t("admin.form.price")} error={err}>
                      <Input
                        {...fieldA11y("price", err)}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        dir="ltr"
                        value={field.state.value}
                        onChange={(e) => field.handleChange(e.target.value)}
                        onBlur={field.handleBlur}
                      />
                    </FormField>
                  );
                }}
              </form.Field>
            </div>
          </Panel>
        </div>
      </div>
    </form>
  );
}

// ───────────────────────── Variants ─────────────────────────

function VariantsEditor({
  values,
  colors,
  sizes,
  setValue,
}: {
  values: Values;
  colors: ColorDTO[];
  sizes: SizeDTO[];
  setValue: <K extends keyof Values>(name: K, v: Values[K]) => void;
}) {
  const { t, locale } = useI18n();
  const [bulk, setBulk] = useState("");
  const combos = useMemo(() => combinations(values, sizes), [values, sizes]);
  const noneSelected = (values.hasColors && values.colorIds.length === 0) || (values.hasSizes && values.sizeIds.length === 0);

  const toggle = (list: "colorIds" | "sizeIds", id: string) => {
    const cur = values[list];
    setValue(list, cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const setCell = (key: string, patch: Partial<VariantCell>) =>
    setValue("cells", { ...values.cells, [key]: { stock: values.cells[key]?.stock ?? "0", sku: values.cells[key]?.sku ?? "", ...patch } });
  const label = (colorId: string | null, sizeId: string | null) =>
    [colorId && pick(locale, colors.find((c) => c.id === colorId)?.nameEn ?? "", colors.find((c) => c.id === colorId)?.nameAr), sizeId && sizes.find((s) => s.id === sizeId)?.name]
      .filter(Boolean)
      .join(" / ");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Switch id="hasColors" checked={values.hasColors} onChange={(v) => setValue("hasColors", v)} label={t("admin.form.useColors")} />
        <Switch id="hasSizes" checked={values.hasSizes} onChange={(v) => setValue("hasSizes", v)} label={t("admin.form.useSizes")} />
      </div>

      {values.hasColors && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-xs font-medium tracking-[0.15em] text-muted uppercase">{t("admin.form.colors")}</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => {
              const active = values.colorIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle("colorIds", c.id)}
                  className={cn("inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm transition-colors", active ? "border-fg bg-fg text-bg" : "border-border hover:border-fg")}
                >
                  <span className="size-3.5 rounded-full border border-black/15 dark:border-white/25" style={{ backgroundColor: c.hexCode }} />
                  {pick(locale, c.nameEn, c.nameAr)}
                </button>
              );
            })}
            <NewColor onCreated={(c) => setValue("colorIds", [...values.colorIds, c.id])} />
          </div>
        </fieldset>
      )}

      {values.hasSizes && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-xs font-medium tracking-[0.15em] text-muted uppercase">{t("admin.form.sizes")}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const active = values.sizeIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle("sizeIds", s.id)}
                  className={cn("inline-flex h-9 min-w-12 items-center justify-center rounded-md border px-3 text-sm transition-colors", active ? "border-fg bg-fg text-bg" : "border-border hover:border-fg")}
                >
                  {s.name}
                </button>
              );
            })}
            <NewSize onCreated={(s) => setValue("sizeIds", [...values.sizeIds, s.id])} />
          </div>
        </fieldset>
      )}

      {!values.hasColors && !values.hasSizes ? (
        <div className="flex flex-col gap-3 rounded-md bg-surface-2/60 p-4">
          <p className="text-sm text-muted">{t("admin.form.noOptionsHint")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="single-stock" label={t("admin.form.singleStock")}>
              <Input id="single-stock" type="number" min={0} inputMode="numeric" dir="ltr" value={values.cells[keyOf(null, null)]?.stock ?? "0"} onChange={(e) => setCell(keyOf(null, null), { stock: e.target.value })} />
            </FormField>
            <FormField id="single-sku" label={t("admin.form.sku")} optionalLabel={t("admin.form.skuAuto")}>
              <Input id="single-sku" dir="ltr" value={values.cells[keyOf(null, null)]?.sku ?? ""} onChange={(e) => setCell(keyOf(null, null), { sku: e.target.value.toUpperCase() })} />
            </FormField>
          </div>
        </div>
      ) : noneSelected ? (
        <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted">{t("admin.form.pickOptions")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{t("admin.form.setAll")}</span>
            <Input type="number" min={0} dir="ltr" value={bulk} onChange={(e) => setBulk(e.target.value)} className="h-9 w-24" aria-label={t("admin.form.setAll")} />
            <Button
              variant="outline"
              size="sm"
              disabled={bulk === "" || Number(bulk) < 0}
              onClick={() => setValue("cells", Object.fromEntries([...Object.entries(values.cells), ...combos.map((c) => [c.key, { sku: values.cells[c.key]?.sku ?? "", stock: bulk }] as const)]))}
            >
              {t("admin.form.apply")}
            </Button>
          </div>
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface-2/60 text-xs tracking-wider text-muted uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-start font-medium">{t("admin.form.variant")}</th>
                  <th scope="col" className="px-3 py-2.5 text-start font-medium">{t("admin.form.sku")}</th>
                  <th scope="col" className="w-28 px-3 py-2.5 text-start font-medium">{t("admin.form.stock")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {combos.map((c) => {
                  const color = colors.find((x) => x.id === c.colorId);
                  return (
                    <tr key={c.key}>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-2">
                          {color && <span className="size-3 rounded-full border border-black/15 dark:border-white/25" style={{ backgroundColor: color.hexCode }} />}
                          {label(c.colorId, c.sizeId)}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          dir="ltr"
                          className="h-9 font-mono text-xs"
                          placeholder={t("admin.form.skuAuto")}
                          value={values.cells[c.key]?.sku ?? ""}
                          onChange={(e) => setCell(c.key, { sku: e.target.value.toUpperCase() })}
                          aria-label={`${t("admin.form.sku")} — ${label(c.colorId, c.sizeId)}`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          dir="ltr"
                          className="h-9"
                          value={values.cells[c.key]?.stock ?? "0"}
                          onChange={(e) => setCell(c.key, { stock: e.target.value })}
                          aria-label={`${t("admin.form.stock")} — ${label(c.colorId, c.sizeId)}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function NewColor({ onCreated }: { onCreated: (c: ColorDTO) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const create = useCreateColor();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ nameEn: "", nameAr: "", hexCode: "#000000" });
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-dashed border-border-strong px-3 text-sm text-muted hover:text-fg">
        <PlusIcon size={16} /> {t("admin.form.addColor")}
      </button>
    );
  return (
    <div className="flex w-full flex-wrap items-end gap-2 rounded-md border border-border p-3">
      <Input className="h-9 w-36" placeholder={t("admin.form.colorNameEn")} aria-label={t("admin.form.colorNameEn")} value={v.nameEn} onChange={(e) => setV({ ...v, nameEn: e.target.value })} />
      <Input className="h-9 w-36" dir="rtl" placeholder={t("admin.form.colorNameAr")} aria-label={t("admin.form.colorNameAr")} value={v.nameAr} onChange={(e) => setV({ ...v, nameAr: e.target.value })} />
      <input type="color" value={v.hexCode} onChange={(e) => setV({ ...v, hexCode: e.target.value })} aria-label={t("admin.form.colorHex")} className="h-9 w-12 cursor-pointer rounded border border-border bg-surface" />
      <Button
        size="sm"
        loading={create.isPending}
        disabled={!v.nameEn.trim() || !v.nameAr.trim()}
        onClick={() =>
          create.mutate(v, {
            onSuccess: (c) => {
              onCreated(c);
              setOpen(false);
              setV({ nameEn: "", nameAr: "", hexCode: "#000000" });
            },
            onError: (err) => toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`)),
          })
        }
      >
        {t("admin.form.create")}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        {t("common.cancel")}
      </Button>
    </div>
  );
}

function NewSize({ onCreated }: { onCreated: (s: SizeDTO) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const create = useCreateSize();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-dashed border-border-strong px-3 text-sm text-muted hover:text-fg">
        <PlusIcon size={16} /> {t("admin.form.addSize")}
      </button>
    );
  return (
    <div className="flex items-center gap-2">
      <Input className="h-9 w-28" dir="ltr" placeholder={t("admin.form.sizeName")} aria-label={t("admin.form.sizeName")} value={name} onChange={(e) => setName(e.target.value.toUpperCase())} />
      <Button
        size="sm"
        loading={create.isPending}
        disabled={!name.trim()}
        onClick={() =>
          create.mutate(
            { name },
            {
              onSuccess: (s) => {
                onCreated(s);
                setOpen(false);
                setName("");
              },
              onError: (err) => toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`)),
            },
          )
        }
      >
        {t("admin.form.create")}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        {t("common.cancel")}
      </Button>
    </div>
  );
}

// ───────────────────────── Images ─────────────────────────

function ImagesEditor({
  images,
  colors,
  onChange,
  getImages,
}: {
  images: ImageItem[];
  colors: ColorDTO[];
  onChange: (next: ImageItem[]) => void;
  getImages: () => ImageItem[];
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const upload = useUploadImage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const uploadingCount = images.filter((i) => i.uploading).length;

  const ensureDefault = (list: ImageItem[]) => (list.length && !list.some((i) => i.isDefault) ? list.map((i, idx) => ({ ...i, isDefault: idx === 0 })) : list);

  const addFiles = async (files: FileList | File[]) => {
    const accepted = [...files].filter((f) => /^image\/(jpeg|png|webp|avif)$/.test(f.type));
    if (accepted.length < [...files].length) toast.error(t("errors.INVALID_IMAGE"));
    const defaultColor = colors.length === 1 ? colors[0].id : null;
    const temps: ImageItem[] = accepted.map((f) => ({
      key: `tmp-${crypto.randomUUID()}`,
      imageUrl: URL.createObjectURL(f),
      storageKey: null,
      width: null,
      height: null,
      altText: "",
      colorId: defaultColor,
      isDefault: false,
      uploading: true,
    }));
    onChange(ensureDefault([...getImages(), ...temps]));
    await Promise.all(
      accepted.map(async (file, i) => {
        const temp = temps[i];
        try {
          const res = await upload.mutateAsync(file);
          onChange(getImages().map((img) => (img.key === temp.key ? { ...img, ...res, uploading: false } : img)));
        } catch (err) {
          toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));
          onChange(ensureDefault(getImages().filter((img) => img.key !== temp.key)));
        } finally {
          URL.revokeObjectURL(temp.imageUrl);
        }
      }),
    );
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const update = (key: string, patch: Partial<ImageItem>) => onChange(images.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const setDefault = (key: string) => onChange(images.map((i) => ({ ...i, isDefault: i.key === key })));
  const remove = (key: string) => onChange(ensureDefault(images.filter((i) => i.key !== key)));

  return (
    <div className="flex flex-col gap-4">
      <p className="-mt-1 text-sm text-muted">{colors.length ? t("admin.form.imagesColorHint") : t("admin.form.imagesHint")}</p>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDropActive(false);
          if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center transition-colors",
          dropActive ? "border-ring bg-info-soft" : "border-border-strong hover:border-fg hover:bg-surface-2/50",
        )}
      >
        {uploadingCount ? <Spinner /> : <UploadIcon className="text-muted" />}
        <span className="text-sm font-medium">{uploadingCount ? t("admin.form.uploading", { count: uploadingCount }) : t("admin.form.dropHere")}</span>
        <span className="text-xs text-muted">{t("admin.form.fileTypes")}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {images.length === 0 ? (
        <p className="flex items-center justify-center gap-2 py-4 text-sm text-muted">
          <ImageIcon size={18} /> {t("admin.form.noImages")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((img, index) => (
            <li
              key={img.key}
              draggable={!img.uploading}
              onDragStart={() => setDragKey(img.key)}
              onDragEnd={() => setDragKey(null)}
              onDragOver={(e) => {
                if (dragKey) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!dragKey) return;
                move(images.findIndex((i) => i.key === dragKey), index);
                setDragKey(null);
              }}
              className={cn("flex flex-col gap-2 rounded-md border bg-surface p-2 transition", img.isDefault ? "border-fg" : "border-border", dragKey === img.key && "opacity-40")}
            >
              <div className="relative aspect-[4/5] cursor-grab overflow-hidden rounded bg-surface-2 active:cursor-grabbing">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob: previews and remote thumbnails */}
                <img src={img.imageUrl} alt={img.altText} className="size-full object-cover" draggable={false} />
                {img.uploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-surface/60">
                    <Spinner />
                  </div>
                )}
                {img.isDefault && <span className="absolute start-1.5 top-1.5 rounded-sm bg-fg px-1.5 py-0.5 text-[10px] font-medium text-bg uppercase">{t("admin.form.default")}</span>}
              </div>
              {colors.length > 0 && (
                <Select
                  value={img.colorId ?? ""}
                  onChange={(e) => update(img.key, { colorId: e.target.value || null })}
                  className="[&_select]:h-8 [&_select]:text-xs"
                  aria-label={t("admin.form.imageColor")}
                >
                  <option value="">{t("admin.form.allColors")}</option>
                  {colors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pick(locale, c.nameEn, c.nameAr)}
                    </option>
                  ))}
                </Select>
              )}
              <div className="flex items-center justify-between">
                <div className="flex">
                  <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} className="inline-flex size-8 items-center justify-center rounded text-muted hover:bg-surface-2 disabled:opacity-30" aria-label={t("admin.form.moveLeft")}>
                    <ChevronLeftIcon size={16} />
                  </button>
                  <button type="button" onClick={() => move(index, index + 1)} disabled={index === images.length - 1} className="inline-flex size-8 items-center justify-center rounded text-muted hover:bg-surface-2 disabled:opacity-30" aria-label={t("admin.form.moveRight")}>
                    <ChevronRightIcon size={16} />
                  </button>
                </div>
                <div className="flex">
                  <button type="button" onClick={() => setDefault(img.key)} disabled={img.uploading} className="inline-flex size-8 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-accent" aria-label={t("admin.form.setDefault")} aria-pressed={img.isDefault} title={t("admin.form.setDefault")}>
                    <StarIcon size={16} filled={img.isDefault} className={img.isDefault ? "text-accent" : ""} />
                  </button>
                  <button type="button" onClick={() => remove(img.key)} disabled={img.uploading} className="inline-flex size-8 items-center justify-center rounded text-muted hover:bg-danger-soft hover:text-danger" aria-label={t("admin.form.removeImage")} title={t("admin.form.removeImage")}>
                    <TrashIcon size={16} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductFormSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="skeleton h-9 w-64 rounded" />
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="skeleton h-96 rounded-lg" />
        <div className="skeleton h-64 rounded-lg" />
      </div>
    </div>
  );
}

