import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/hooks/use-toast";

import { ProductFormTabs } from "@/features/products/components/product-form/ProductFormTabs";
import { productManagementDefaults, productManagementSchema } from "@/features/products/schema";
import {
  PRODUCT_FORM_SECTIONS,
  countErrorsForFields,
  firstErrorPath,
  firstErrorPathInSection,
  sectionIndexForErrorPath,
} from "@/features/products/sections";
import {
  useCategoriesQuery,
  useCatalogProductsQuery,
  useDeleteProductMutation,
  useProductManagementQuery,
  usePublishMutation,
  useSaveDraftMutation,
  useUpdateProductMutation,
} from "@/features/products/queries";
import type { ProductManagementFormValues } from "@/features/products/types";
import type { ProductManagementResponse } from "@/features/products/api";
import { apiErrorMessage, deepEqual, deepMergeDefined } from "@/lib/utils";

import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Loader2,
  RefreshCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";

export default function ProductManagementPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { toast } = useToast();

  const isEditing = !!id;

  const categoriesQuery = useCategoriesQuery();
  const catalogProductsQuery = useCatalogProductsQuery();
  const productQuery = useProductManagementQuery(id);

  const saveDraftMutation = useSaveDraftMutation();
  const publishMutation = usePublishMutation();
  const updateMutation = useUpdateProductMutation();
  const deleteMutation = useDeleteProductMutation();

  const form = useForm<ProductManagementFormValues>({
    resolver: zodResolver(productManagementSchema),
    defaultValues: productManagementDefaults,
    mode: "onBlur",
  });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState(0);
  const initialLoadRef = useRef(true);
  const concurrencyTokenRef = useRef<string | undefined>(undefined);
  const conflictsNotifiedRef = useRef(false);
  // Top-level management sections that exist in the STORED product document
  // (from _meta.storedSections). Sections absent here were never real data —
  // if the user didn't touch them they must not be sent back on save, or
  // UI defaults would be persisted as verified product information.
  const storedSectionsRef = useRef<Set<string>>(new Set());

  // Strip server metadata (_meta) and deep-merge the response over the form
  // defaults so missing/partial management sections fall back to defaults
  // instead of becoming undefined (which caused blank fields + validation
  // errors and could not overwrite real data on save).
  const hydrateForm = (data: ProductManagementResponse) => {
    const { _meta, ...rest } = data as ProductManagementResponse & {
      _meta?: { updatedAt?: string | null; conflicts?: unknown[]; storedSections?: string[] };
    };
    concurrencyTokenRef.current = typeof _meta?.updatedAt === "string" ? _meta.updatedAt : undefined;
    storedSectionsRef.current = Array.isArray(_meta?.storedSections)
      ? new Set(_meta.storedSections)
      : new Set(Object.keys(rest).filter((k) => k in productManagementDefaults));
    form.reset(deepMergeDefined(productManagementDefaults, rest));
    if (!conflictsNotifiedRef.current && Array.isArray(_meta?.conflicts) && _meta.conflicts.length > 0) {
      conflictsNotifiedRef.current = true;
      toast({
        title: "Data notice",
        description: `${_meta.conflicts.length} field(s) differ between catalog and saved product data. Review before saving.`,
      });
    }
  };

  // Jump to the tab that owns the first validation error and focus the field.
  const focusFirstError = (path: string | null) => {
    if (!path) return;
    const sectionIdx = sectionIndexForErrorPath(path);
    if (sectionIdx >= 0 && sectionIdx !== currentTab) {
      setCurrentTab(sectionIdx);
    }
    // Wait for the tab content to mount before focusing.
    window.setTimeout(() => {
      form.setFocus(path as any);
      // Fallback for inputs that are not registered RHF fields (e.g. slug).
      const el = document.querySelector<HTMLElement>(`[name="${path}"]`);
      el?.focus();
      el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    }, 60);
  };

  const totalErrorCount = countErrorsForFields(form.formState.errors, PRODUCT_FORM_SECTIONS.flatMap((s) => s.fields));

  const validateCurrentTab = async () => {
    const section = PRODUCT_FORM_SECTIONS[currentTab];
    if (!section) return true;

    const result = await form.trigger(section.fields as any);
    if (!result) {
      focusFirstError(firstErrorPathInSection(form.formState.errors, currentTab));
    }
    return result;
  };

  const handleNext = async () => {
    const isValid = await validateCurrentTab();

    if (!isValid) {
      const errorCount = countErrorsForFields(
        form.formState.errors,
        PRODUCT_FORM_SECTIONS[currentTab]?.fields ?? []
      );
      toast({
        title: "Validation Error",
        description: `Please fix ${errorCount} error${errorCount === 1 ? "" : "s"} in this section before proceeding.`,
        variant: "destructive"
      });
      return;
    }

    if (currentTab < PRODUCT_FORM_SECTIONS.length - 1) {
      setCurrentTab(currentTab + 1);
    }
  };

  // Initialize form with data (only on initial load, not after mutation)
  useEffect(() => {
    if (!isEditing) {
      form.reset(productManagementDefaults);
      concurrencyTokenRef.current = undefined;
      conflictsNotifiedRef.current = false;
      storedSectionsRef.current = new Set(Object.keys(productManagementDefaults));
      return;
    }

    if (productQuery.data && initialLoadRef.current) {
      initialLoadRef.current = false;
      hydrateForm(productQuery.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, isEditing, productQuery.data]);

  const categoryOptions = useMemo(() => {
    return (categoriesQuery.data ?? [])
      .filter((c) => c.parentId === null)
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        value: c.id,
        label: c.name,
        description: c.name,
        indent: 0,
      }));
  }, [categoriesQuery.data]);

  const productOptions = useMemo(() => {
    return (catalogProductsQuery.data ?? []).map((p) => ({
      value: p.id,
      label: p.name,
      description: p.sku,
      indent: 0,
    }));
  }, [catalogProductsQuery.data]);

  const isBusy =
    saveDraftMutation.isPending ||
    publishMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  const handlePrevious = () => {
    if (currentTab > 0) {
      setCurrentTab(currentTab - 1);
    }
  };

  const handleCancel = () => {
    const isDirty = form.formState.isDirty;
    
    if (isDirty) {
      setCancelOpen(true);
    } else {
      navigate("/commerce/products");
    }
  };

  const confirmCancel = () => {
    setCancelOpen(false);
    navigate("/commerce/products");
  };

  // After a successful write the server's updatedAt changes; refresh the
  // concurrency token without re-hydrating the form (which already holds the
  // just-saved values).
  const refreshConcurrencyToken = async () => {
    try {
      const res = await productQuery.refetch();
      const meta = (res.data as ProductManagementResponse | undefined)?._meta;
      if (typeof meta?.updatedAt === "string") concurrencyTokenRef.current = meta.updatedAt;
    } catch {
      // Token stays stale; the next save will surface a 409 conflict instead.
    }
  };

  const submit = async (intent: "draft" | "publish" | "update") => {
    // Never allow saving an existing product whose data failed to hydrate —
    // the form would contain defaults, not real values.
    if (isEditing && !productQuery.data) {
      toast({ title: "Cannot save", description: "Product data is not loaded. Reload the page and try again.", variant: "destructive" });
      return;
    }
    const ok = await form.trigger();
    if (!ok) {
      const firstPath = firstErrorPath(form.formState.errors);
      const count = totalErrorCount;
      toast({
        title: "Please fix the highlighted fields",
        description: `${count} error${count === 1 ? "" : "s"} found. We've taken you to the first one.`,
        variant: "destructive",
      });
      focusFirstError(firstPath);
      return;
    }

    const values = form.getValues();

    // For existing products, drop top-level sections that were never stored
    // in the product's management blob AND are still identical to the form
    // defaults. Sending them would persist placeholder defaults (empty spec
    // rows, placeholder attribute sets, etc.) as real product data. Sections
    // the user actually edited differ from defaults and are kept.
    let payload = values;
    if (isEditing) {
      const stripped = { ...(values as unknown as Record<string, unknown>) };
      const defaults = productManagementDefaults as unknown as Record<string, unknown>;
      for (const key of Object.keys(productManagementDefaults)) {
        if (!storedSectionsRef.current.has(key) && deepEqual(stripped[key], defaults[key])) {
          delete stripped[key];
        }
      }
      payload = stripped as unknown as ProductManagementFormValues;
    }

    try {
      if (intent === "draft") {
        const res = await saveDraftMutation.mutateAsync({ id, values: payload, expectedUpdatedAt: concurrencyTokenRef.current });
        toast({ title: "Draft saved", description: "Your changes were saved as draft." });
        await refreshConcurrencyToken();
        if (!id) navigate(`/commerce/products/${res.id}`, { replace: true });
        return;
      }

      if (intent === "publish") {
        const res = await publishMutation.mutateAsync({ id, values: payload, expectedUpdatedAt: concurrencyTokenRef.current });
        toast({ title: "Published", description: "Product is now live (mock)." });
        await refreshConcurrencyToken();
        if (!id) navigate(`/commerce/products/${res.id}`, { replace: true });
        return;
      }

      if (!id) {
        const res = await publishMutation.mutateAsync({ id, values: payload });
        toast({ title: "Published", description: "Product created & published (mock)." });
        navigate(`/commerce/products/${res.id}`, { replace: true });
        return;
      }

      await updateMutation.mutateAsync({ id, values: payload, expectedUpdatedAt: concurrencyTokenRef.current });
      toast({ title: "Updated", description: "Product updated successfully." });
      await refreshConcurrencyToken();
      // Reset form with submitted values to reflect new status
      form.reset(values);
    } catch (e: any) {
      const message = e?.message ?? "Please try again";
      const code = String(e?.code ?? "");
      const lower = message.toLowerCase();

      // Concurrent modification: someone else saved first. Keep the user's
      // unsaved edits in the form (no reset), but adopt the latest
      // concurrency token so the next save is based on fresh server state.
      if (e?.status === 409 || code === "CONCURRENT_MODIFICATION") {
        toast({ title: "Conflict", description: message, variant: "destructive" });
        try {
          const res = await productQuery.refetch();
          const meta = (res.data as ProductManagementResponse | undefined)?._meta;
          if (typeof meta?.updatedAt === "string") concurrencyTokenRef.current = meta.updatedAt;
          if (Array.isArray(meta?.storedSections)) storedSectionsRef.current = new Set(meta.storedSections);
        } catch {
          // Token stays stale; the next save will surface another 409.
        }
        return;
      }

      // Map known backend errors onto the responsible field so the message
      // appears inline (and on the tab badge) instead of only in a toast.
      let fieldPath: string | null = null;
      if (code.startsWith("SLUG") || lower.includes("product url") || lower.includes("slug")) {
        fieldPath = "basic.slug";
      } else if (lower.includes("sub category")) {
        fieldPath = "basic.subCategoryId";
      } else if (lower.includes("category is required") || lower.includes("category")) {
        fieldPath = "basic.categoryIds";
      } else if (lower.includes("image")) {
        fieldPath = "media.images";
      }

      if (fieldPath) {
        form.setError(fieldPath as any, { type: "server", message });
        focusFirstError(fieldPath);
      }
      toast({ title: "Request failed", description: message, variant: "destructive" });
    }
  };

  const doDelete = async () => {
    if (!id) return;
    try {
      await deleteMutation.mutateAsync(id);
      toast({ title: "Deleted", description: "Product deleted successfully." });
      navigate("/commerce/products");
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.message ?? "Please try again", variant: "destructive" });
    }
  };

  const preview = () => {
    if (!id) {
      toast({ title: "Save first", description: "Please save draft or publish before preview." });
      return;
    }
    window.open(`/products/${id}/preview`, "_blank", "noopener,noreferrer");
  };

  const reset = () => {
    if (isEditing && productQuery.data) {
      hydrateForm(productQuery.data);
      toast({ title: "Reset", description: "Reverted to last saved version." });
      return;
    }
    form.reset(productManagementDefaults);
    concurrencyTokenRef.current = undefined;
    toast({ title: "Reset", description: "Cleared all fields." });
  };

  if (isEditing && productQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-4 w-96" />
          </div>
          <Skeleton className="h-10 w-52" />
        </div>
        <Skeleton className="h-12 w-full" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-[520px] lg:col-span-2" />
          <Skeleton className="h-[520px]" />
        </div>
      </div>
    );
  }

  if (productQuery.error) {
    const err = productQuery.error as { status?: number } | null;
    const notFound = err?.status === 404;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate("/commerce/products")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{notFound ? "Product not found" : "Failed to load product"}</h1>
            <p className="text-muted-foreground">
              {notFound
                ? "The product you tried to edit does not exist."
                : `${apiErrorMessage(productQuery.error, "The product could not be loaded.")} The edit form is disabled until the product loads successfully.`}
            </p>
          </div>
        </div>
        {!notFound ? (
          <Button variant="outline" onClick={() => void productQuery.refetch()} className="gap-2">
            <RefreshCcw className="h-4 w-4" />
            Retry
          </Button>
        ) : null}
      </div>
    );
  }

  // Editing mode requires hydrated data — never render an editable form of
  // defaults for an existing product.
  if (isEditing && !productQuery.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-[520px] w-full" />
      </div>
    );
  }

  return (
    <FormProvider {...form}>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate("/commerce/products")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold tracking-tight">
                  {isEditing ? "Product Management" : "Create Product"}
                </h1>
                <StatusBadge status={form.watch("basic.status")} />
                <Badge variant="outline">{form.watch("basic.visibility")}</Badge>
              </div>
              <p className="text-muted-foreground">
                Fill in the details below. Fields marked <span className="text-destructive font-medium">*</span> are required — everything else is optional.
                {totalErrorCount > 0 ? (
                  <span className="ml-2 inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                    {totalErrorCount} error{totalErrorCount === 1 ? "" : "s"} to fix
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={preview} className="gap-2">
              <Eye className="h-4 w-4" />
              Preview
            </Button>
            <Button variant="outline" onClick={reset} className="gap-2">
              <RefreshCcw className="h-4 w-4" />
              Reset
            </Button>
            <Button variant="outline" onClick={() => void submit("draft")} disabled={isBusy} className="gap-2">
              {saveDraftMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Draft
            </Button>
            <Button
              className="gradient-primary text-primary-foreground gap-2"
              onClick={() => void submit(isEditing ? "update" : "publish")}
              disabled={isBusy}
            >
              {publishMutation.isPending || updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEditing ? "Update Product" : "Publish Product"}
            </Button>
            {isEditing ? (
              <Button variant="destructive" onClick={() => setDeleteOpen(true)} disabled={isBusy} className="gap-2">
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            ) : null}
          </div>
        </div>

        <ProductFormTabs
          categoriesLoading={categoriesQuery.isLoading}
          categoryOptions={categoryOptions}
          productsLoading={catalogProductsQuery.isLoading}
          productOptions={productOptions}
          currentTab={currentTab}
          onTabChange={setCurrentTab}
        />

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between border-t pt-6">
          <Button 
            variant="outline" 
            onClick={handleCancel}
            className="gap-2"
          >
            <X className="h-4 w-4" />
            Cancel
          </Button>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentTab === 0}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              onClick={handleNext}
              disabled={currentTab === PRODUCT_FORM_SECTIONS.length - 1}
              className="gap-2"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Cancel Confirmation Dialog */}
        <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unsaved Changes</AlertDialogTitle>
              <AlertDialogDescription>
                You have unsaved changes. Are you sure you want to leave? All changes will be lost.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Continue Editing</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmCancel}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Discard Changes
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete product?</AlertDialogTitle>
              <AlertDialogDescription>
                This will delete the product from the mock catalog and remove its saved management details.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void doDelete()}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </FormProvider>
  );
}
