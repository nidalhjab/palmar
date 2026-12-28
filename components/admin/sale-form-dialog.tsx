"use client";

import { useId, useState } from "react";
import { useAttributes, useAdminProducts } from "@/hooks/admin/use-admin-products";
import { useSaveSale } from "@/hooks/admin/use-admin-sales";
import { useDebouncedValue } from "@/hooks/use-debounced";
import { useI18n } from "@/providers/i18n-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, fieldA11y } from "@/components/ui/form-field";
import { CheckIcon, SearchIcon } from "@/components/ui/icons";
import { Input, Select } from "@/components/ui/input";
import { ProductImage } from "@/components/products/product-image";
import { ApiClientError } from "@/lib/http";
import { apiFieldErrors } from "@/lib/form";
import { addDays, formatDate, zonedDay, zonedDayStartUtc, DISPLAY_TIMEZONE } from "@/lib/dates";
import { formatPrice } from "@/lib/money";
import { applyPercentOff } from "@/lib/pricing";
import { pick } from "@/lib/i18n/localized";
import { saleInputSchema, type SaleInput } from "@/schemas/sale";
import { cn } from "@/lib/cn";
import type { AdminSaleDTO } from "@/types/dto";

const PERCENT_PRESETS = [10, 15, 20, 25, 30, 50];
/** Duration presets in days (inclusive of the start day); null = until removed. */
const DURATION_PRESETS: (number | null)[] = [3, 7, 14, 30, null];
/** Example price used to preview a category-wide discount. */
const SAMPLE_PRICE = 100;

type Scope = SaleInput["scope"];
type PickedProduct = { id: string; title: string; image: string | null; price: number };

/** Segmented control: one choice from a small set, as pressed buttons. */
function Segmented<V extends string>({ value, options, onChange, label }: { value: V; options: { v: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <div className="grid auto-cols-fr grid-flow-col rounded-md border border-border bg-bg/60 p-1" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            "min-h-10 rounded px-3 text-sm font-medium transition-colors duration-150",
            value === o.v ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Chip used for quick presets (percent, duration). */
function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-9 rounded-full border px-3.5 text-sm tabular-nums transition-colors duration-150",
        active ? "border-fg bg-fg text-bg" : "border-border text-muted hover:border-border-strong hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

/** Search-as-you-type product picker. */
function ProductPicker({ value, onChange, invalid, describedBy, inputId }: { value: PickedProduct | null; onChange: (p: PickedProduct | null) => void; invalid?: boolean; describedBy?: string; inputId: string }) {
  const { t, locale } = useI18n();
  const [q, setQ] = useState("");
  const debounced = useDebouncedValue(q, 250);
  const results = useAdminProducts({ q: debounced || undefined, page: 1 });
  const listId = useId();

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-border bg-surface p-2.5">
        <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded bg-surface-2">
          <ProductImage src={value.image} alt="" sizes="40px" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{value.title}</span>
          <span className="text-xs text-muted tabular-nums">{formatPrice(value.price, locale)}</span>
        </span>
        <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
          {t("admin.sales.change")}
        </Button>
      </div>
    );
  }

  const items = results.data?.items.slice(0, 6) ?? [];
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          id={inputId}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("admin.sales.searchProduct")}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-controls={listId}
          className="ps-10"
        />
      </div>
      <ul id={listId} className="max-h-60 divide-y divide-border overflow-y-auto rounded-md border border-border" aria-label={t("admin.sales.productResults")}>
        {results.isLoading ? (
          <li className="p-3 text-sm text-muted">{t("common.loading")}</li>
        ) : items.length === 0 ? (
          <li className="p-3 text-sm text-muted">{t("admin.sales.noProducts")}</li>
        ) : (
          items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onChange({ id: p.id, title: p.title, image: p.image, price: p.price })}
                className="flex w-full items-center gap-3 px-3 py-2 text-start transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2/70 focus-visible:outline-none"
              >
                <span className="relative h-10 w-8 shrink-0 overflow-hidden rounded bg-surface-2">
                  <ProductImage src={p.image} alt="" sizes="32px" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">{p.title}</span>
                  <span className="text-xs text-muted">{pick(locale, p.category.nameEn, p.category.nameAr)}</span>
                </span>
                <span className="text-sm text-muted tabular-nums">{formatPrice(p.price, locale)}</span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

/** Create or edit a sale. `sale` = edit mode. */
export function SaleFormDialog({ open, sale, onClose }: { open: boolean; sale: AdminSaleDTO | null; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onClose={onClose} size="lg" title={sale ? t("admin.sales.editTitle") : t("admin.sales.newTitle")} closeLabel={t("common.close")}>
      {/* Remount per sale so the form starts from that sale's values. */}
      {open && <SaleForm key={sale?.id ?? "new"} sale={sale} onClose={onClose} />}
    </Dialog>
  );
}

function SaleForm({ sale, onClose }: { sale: AdminSaleDTO | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const attrs = useAttributes();
  const save = useSaveSale(sale?.id);
  const ids = { target: useId(), percent: useId(), start: useId(), end: useId(), name: useId() };

  const today = zonedDay(new Date());
  const [scope, setScope] = useState<Scope>(sale?.scope ?? "CATEGORY");
  const [categoryId, setCategoryId] = useState(sale?.scope === "CATEGORY" ? sale.target.id : "");
  const [product, setProduct] = useState<PickedProduct | null>(
    sale?.scope === "PRODUCT" ? { id: sale.target.id, title: sale.target.nameEn, image: sale.target.image, price: sale.target.price ?? 0 } : null,
  );
  const [percent, setPercent] = useState(sale ? String(sale.percentOff) : "20");
  const [startDate, setStartDate] = useState(sale?.startDate ?? today);
  const [endDate, setEndDate] = useState<string>(sale?.endDate ?? addDays(today, 2));
  const [name, setName] = useState(sale?.name ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const input = {
    name: name || undefined,
    scope,
    targetId: scope === "PRODUCT" ? (product?.id ?? "") : categoryId,
    percentOff: percent === "" ? NaN : Number(percent),
    startDate,
    endDate: endDate || null,
  };
  const parsed = saleInputSchema.safeParse(input);
  const clientErrors: Record<string, string> = {};
  if (!parsed.success) for (const issue of parsed.error.issues) clientErrors[String(issue.path[0])] ??= issue.message;
  const error = (field: string) => {
    const key = serverErrors[field] ?? (submitted ? clientErrors[field] : undefined);
    if (!key) return null;
    if (field === "targetId") return t(scope === "PRODUCT" ? "validation.saleProduct" : "validation.saleCategory");
    return key.startsWith("validation.") ? t(key) : key;
  };

  const pct = Number(percent);
  const validPct = Number.isInteger(pct) && pct >= 1 && pct <= 90;
  const basePrice = scope === "PRODUCT" && product ? product.price : SAMPLE_PRICE;
  const category = attrs.data?.categories.find((c) => c.id === categoryId);
  const days = endDate && endDate >= startDate ? Math.round((zonedDayStartUtc(addDays(endDate, 1), DISPLAY_TIMEZONE).getTime() - zonedDayStartUtc(startDate, DISPLAY_TIMEZONE).getTime()) / 86_400_000) : null;
  const durationPreset = (n: number | null) => (n === null ? !endDate : endDate === addDays(startDate, n - 1));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setServerErrors({});
    if (!parsed.success) return;
    save.mutate(parsed.data, {
      onSuccess: () => {
        toast.success(t(sale ? "admin.sales.updated" : "admin.sales.created"));
        onClose();
      },
      onError: (err) => {
        if (err instanceof ApiClientError && err.code === "VALIDATION_ERROR") setServerErrors(apiFieldErrors(err.details));
        toast.error(t(`errors.${err instanceof ApiClientError ? err.code : "INTERNAL_ERROR"}`));
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {/* 1 · What is on sale */}
      <div className="flex flex-col gap-3">
        <Segmented<Scope>
          label={t("admin.sales.appliesTo")}
          value={scope}
          onChange={(v) => {
            setScope(v);
            setServerErrors({});
          }}
          options={[
            { v: "CATEGORY", label: t("admin.sales.scopeCategory") },
            { v: "PRODUCT", label: t("admin.sales.scopeProduct") },
          ]}
        />
        {scope === "CATEGORY" ? (
          <FormField id={ids.target} label={t("admin.sales.category")} error={error("targetId")} hint={category ? t("admin.sales.categoryHint") : undefined}>
            <Select {...fieldA11y(ids.target, error("targetId"), !!category)} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t("admin.sales.chooseCategory")}</option>
              {attrs.data?.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {pick(locale, c.nameEn, c.nameAr)}
                </option>
              ))}
            </Select>
          </FormField>
        ) : (
          <FormField id={ids.target} label={t("admin.sales.product")} error={error("targetId")}>
            <ProductPicker inputId={ids.target} value={product} onChange={setProduct} invalid={!!error("targetId")} describedBy={error("targetId") ? `${ids.target}-error` : undefined} />
          </FormField>
        )}
      </div>

      {/* 2 · How much */}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
        <FormField id={ids.percent} label={t("admin.sales.discount")} error={error("percentOff")} hint={t("admin.sales.discountHint")}>
          <div className="flex flex-col gap-2.5">
            <div className="relative w-36">
              <Input
                {...fieldA11y(ids.percent, error("percentOff"), true)}
                type="number"
                inputMode="numeric"
                min={1}
                max={90}
                step={1}
                dir="ltr"
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                className="pe-9 text-lg font-medium tabular-nums"
              />
              <span className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden>
                %
              </span>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("admin.sales.quickPercent")}>
              {PERCENT_PRESETS.map((p) => (
                <Chip key={p} active={pct === p} onClick={() => setPercent(String(p))}>
                  {p}%
                </Chip>
              ))}
            </div>
          </div>
        </FormField>

        {/* Live preview of what customers will see */}
        <div className="flex flex-col gap-1.5 rounded-md border border-dashed border-border-strong bg-bg/50 p-4 sm:min-w-44" aria-live="polite">
          <span className="text-xs text-muted">{scope === "PRODUCT" && product ? t("admin.sales.preview") : t("admin.sales.previewSample", { price: formatPrice(SAMPLE_PRICE, locale) })}</span>
          {validPct ? (
            <>
              <span className="inline-flex w-fit rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-white dark:text-bg" dir="ltr">
                −{pct}%
              </span>
              <span className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-medium text-accent tabular-nums">{formatPrice(applyPercentOff(basePrice, pct), locale)}</span>
                <s className="text-sm text-muted tabular-nums">{formatPrice(basePrice, locale)}</s>
              </span>
            </>
          ) : (
            <span className="text-sm text-subtle">—</span>
          )}
        </div>
      </div>

      {/* 3 · When */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-[0.8rem] font-medium tracking-wide">{t("admin.sales.period")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={ids.start} label={t("admin.sales.startDate")} error={error("startDate")}>
            <Input {...fieldA11y(ids.start, error("startDate"))} type="date" dir="ltr" value={startDate} min={sale ? undefined : today} onChange={(e) => setStartDate(e.target.value)} required />
          </FormField>
          <FormField id={ids.end} label={t("admin.sales.endDate")} optionalLabel={t("common.optional")} error={error("endDate")} hint={endDate ? undefined : t("admin.sales.noEndHint")}>
            <Input {...fieldA11y(ids.end, error("endDate"), !endDate)} type="date" dir="ltr" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </FormField>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("admin.sales.quickDuration")}>
          {DURATION_PRESETS.map((n) => (
            <Chip key={n ?? "open"} active={durationPreset(n)} onClick={() => setEndDate(n === null ? "" : addDays(startDate, n - 1))}>
              {n === null ? t("admin.sales.untilRemoved") : t("admin.sales.days", { count: n })}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted">
          {days !== null
            ? t("admin.sales.summaryDated", { count: days, from: formatDate(zonedDayStartUtc(startDate, DISPLAY_TIMEZONE), locale), to: formatDate(zonedDayStartUtc(endDate, DISPLAY_TIMEZONE), locale) })
            : startDate
              ? t("admin.sales.summaryOpen", { from: formatDate(zonedDayStartUtc(startDate, DISPLAY_TIMEZONE), locale) })
              : null}
        </p>
      </fieldset>

      {/* 4 · Internal label */}
      <FormField id={ids.name} label={t("admin.sales.name")} optionalLabel={t("common.optional")} hint={t("admin.sales.nameHint")} error={error("name")}>
        <Input {...fieldA11y(ids.name, error("name"), true)} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t("admin.sales.namePlaceholder")} />
      </FormField>

      <p className="flex gap-2 rounded-md bg-info-soft px-3.5 py-2.5 text-xs leading-relaxed text-info">
        <CheckIcon size={16} className="mt-px shrink-0" />
        {t("admin.sales.overlapNote")}
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={save.isPending}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {sale ? t("common.save") : t("admin.sales.create")}
        </Button>
      </div>
    </form>
  );
}
