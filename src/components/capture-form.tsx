"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  discoverySchema,
  type DiscoveryFormValues,
} from "@/lib/discovery-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileType } from "@/db/enums";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createDiscovery, updateDiscovery } from "@/app/actions/discovery";
import { ExternalLink, Loader2, Upload, Trash2, Plus } from "lucide-react";
import { getMediaUrl } from "@/lib/media";
import { useUnsavedNavigation } from "@/components/confirmation-provider";
import {
  readDraft,
  saveDraft,
  clearDraft,
  captureDraftKey,
} from "@/lib/drafts";
import { readGPX } from "@/lib/gpx";

interface SearchableManageSelectProps {
  storageKey: string;
  defaultOptions: string[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  addLabel: string;
  className?: string;
  required?: boolean;
}

function SearchableManageSelect({
  storageKey,
  value,
  onChange,
  placeholder,
  defaultOptions,
  className,
}: SearchableManageSelectProps) {
  const [options, setOptions] = React.useState<string[]>(() => {
    if (typeof window === "undefined") return defaultOptions;
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(stored)
        ? stored.filter((v): v is string => typeof v === "string")
        : defaultOptions;
    } catch {
      return defaultOptions;
    }
  });
  const [creating, setCreating] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const choices = Array.from(new Set([...options, ...(value ? [value] : [])]));
  const save = (next: string[]) => {
    setOptions(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Storage may be unavailable. */
    }
  };
  return (
    <div>
      <Select
        value={value || ""}
        onValueChange={(v) => {
          if (!v) return;
          if (v === "__clear__") {
            onChange("");
            return;
          }
          if (v === "__new__") {
            setCreating(true);
            setDraft("");
          } else onChange(v);
        }}
      >
        <SelectTrigger aria-label={placeholder} className={className}>
          <SelectValue
            placeholder={`Choose ${placeholder.replace(" *", "").toLowerCase()}`}
          />
        </SelectTrigger>
        <SelectContent>
          {choices.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
          {value ? (
            <SelectItem value="__clear__">Clear selection</SelectItem>
          ) : null}
          <SelectItem value="__new__">+ Add a new location</SelectItem>
        </SelectContent>
      </Select>
      {creating ? (
        <div className="mt-2 space-y-2 rounded border bg-[var(--background)] p-3">
          <Input
            autoFocus
            aria-label={`New ${placeholder}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a location"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (draft.trim()) {
                  save([...new Set([...options, draft.trim()])]);
                  onChange(draft.trim());
                  setCreating(false);
                }
              }
            }}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!draft.trim()}
              onClick={() => {
                save([...new Set([...options, draft.trim()])]);
                onChange(draft.trim());
                setCreating(false);
              }}
            >
              Use location
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCreating(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {options.length > 0 ? (
        <details className="mt-2 text-xs font-normal text-[var(--muted)]">
          <summary>Manage saved choices</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                type="button"
                key={o}
                onClick={() => save(options.filter((v) => v !== o))}
                aria-label={`Remove saved choice ${o}`}
                className="rounded border px-2 py-1"
              >
                {o} ×
              </button>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
interface MediaItem {
  name: string;
  fileType: FileType;
  url: string;
  key: string;
  size: number;
  mimeType: string;
  id?: string;
}

interface CaptureFormProps {
  initialData?: {
    id?: string;
    name?: string;
    localName?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    elevation?: number | null;
    region?: string | null;
    state?: string | null;
    country?: string | null;
    bestSeason?: string | null;
    media?: MediaItem[];
    externalLinks?: string[];
    [key: string]: unknown;
  };
  onSuccess: (discovery: { id: string }) => void;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function CaptureForm({
  initialData,
  onSuccess,
  onCancel,
  onDirtyChange,
}: CaptureFormProps) {
  const draftKey = captureDraftKey(initialData?.id);
  const [storedDraft] = React.useState(() =>
    readDraft<{
      values: Partial<DiscoveryFormValues>;
      mediaList: MediaItem[];
      referenceInputs?: string[];
      referenceLinks: string[];
      referenceInput: string;
    }>(draftKey),
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [uploadingMedia, setUploadingMedia] = React.useState(false);
  const [mediaList, setMediaList] = React.useState<MediaItem[]>(
    storedDraft?.mediaList || initialData?.media || [],
  );
  const [initialMedia] = React.useState(
    () => storedDraft?.mediaList || initialData?.media || [],
  );
  const [initialReferenceLinks] = React.useState(
    () => {
      const saved = (storedDraft?.referenceInputs || storedDraft?.referenceLinks || initialData?.externalLinks || [])
        .map((link) => link.trim())
        .filter(Boolean);
      const pending = storedDraft?.referenceInput?.trim();
      return pending && !saved.includes(pending) ? [...saved, pending] : saved;
    },
  );
  const [referenceInputs, setReferenceInputs] = React.useState<string[]>(
    () => [...initialReferenceLinks, ""],
  );
  const [isAutofilling, setIsAutofilling] = React.useState(false);
  const [autofillModal, setAutofillModal] = React.useState<{
    isOpen: boolean;
    title: string;
    description: string;
    type: "success" | "error" | "info";
  }>({
    isOpen: false,
    title: "",
    description: "",
    type: "info",
  });
  React.useEffect(() => {
    if (!autofillModal.isOpen) return;
    const timer = window.setTimeout(
      () => setAutofillModal((current) => ({ ...current, isOpen: false })),
      3000,
    );
    return () => window.clearTimeout(timer);
  }, [autofillModal.isOpen, autofillModal.title, autofillModal.description]);

  const form = useForm<DiscoveryFormValues>({
    resolver: zodResolver(
      discoverySchema,
    ) as unknown as import("react-hook-form").Resolver<DiscoveryFormValues>,
    defaultValues: storedDraft?.values ||
      (initialData as DiscoveryFormValues) || {
        name: "",
        localName: "",
        latitude: undefined,
        longitude: undefined,
        elevation: undefined,
        region: "",
        state: "",
        country: "",
        bestSeason: "",
      },
  });

  React.useEffect(() => {
    if (initialData) {
      form.reset({
        name: initialData.name || "",
        localName: initialData.localName || "",
        latitude: initialData.latitude ?? undefined,
        longitude: initialData.longitude ?? undefined,
        elevation: initialData.elevation ?? undefined,
        region: initialData.region || "",
        state: initialData.state || "",
        country: initialData.country || "",
        bestSeason: initialData.bestSeason || "",
        ...storedDraft?.values,
      });
    }
  }, [initialData, form, storedDraft]);

  const dirty =
    form.formState.isDirty ||
    JSON.stringify(mediaList) !== JSON.stringify(initialMedia) ||
    JSON.stringify(referenceInputs.map((link) => link.trim()).filter(Boolean)) !==
      JSON.stringify(initialReferenceLinks);
  React.useEffect(() => {
    onDirtyChange?.(dirty || uploadingMedia || isSubmitting);
  }, [dirty, uploadingMedia, isSubmitting, onDirtyChange]);
  const discardDraft = React.useCallback(
    () => clearDraft(draftKey),
    [draftKey],
  );
  useUnsavedNavigation(
    dirty && !!initialData?.id,
    "Your unsaved discovery details will be discarded.",
    discardDraft,
  );
  const draftValues = useWatch({ control: form.control });
  React.useEffect(() => {
    if (dirty)
      saveDraft(draftKey, {
        values: draftValues,
        mediaList,
        referenceInputs,
      });
  }, [
    dirty,
    draftKey,
    draftValues,
    mediaList,
    referenceInputs,
  ]);

  const watchedState = useWatch({ control: form.control, name: "state" });
  const watchedRegion = useWatch({ control: form.control, name: "region" });
  const watchedCountry = useWatch({ control: form.control, name: "country" });

  const triggerReverseGeocoding = async (lat: number, lon: number) => {
    setIsAutofilling(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`,
        {
          headers: {
            "Accept-Language": "en",
          },
          signal: AbortSignal.timeout(10000),
        },
      );
      if (res.ok) {
        const data = await res.json();
        if (
          Number(form.getValues("latitude")) !== lat ||
          Number(form.getValues("longitude")) !== lon
        )
          return;
        if (data && data.address) {
          const addr = data.address;
          const country = addr.country || "";
          const state = addr.state || addr.province || addr.region || "";
          const region =
            addr.county || addr.suburb || addr.city || addr.municipality || "";

          let filledAny = false;
          if (country && !form.getValues("country")) {
            form.setValue("country", country, {
              shouldValidate: true,
              shouldDirty: true,
            });
            filledAny = true;
          }
          if (state && !form.getValues("state")) {
            form.setValue("state", state, {
              shouldValidate: true,
              shouldDirty: true,
            });
            filledAny = true;
          }
          if (region && !form.getValues("region")) {
            form.setValue("region", region, {
              shouldValidate: true,
              shouldDirty: true,
            });
            filledAny = true;
          }

          if (filledAny) {
            setAutofillModal({
              isOpen: true,
              title: "Autofill Success",
              description: `Location details successfully retrieved:\n• Country: ${country || "N/A"}\n• State: ${state || "N/A"}\n• Region: ${region || "N/A"}`,
              type: "success",
            });
          } else {
            setAutofillModal({
              isOpen: true,
              title: "No New Information",
              description:
                "Coordinates resolved, but the fields (Country, State, Region) are already populated or have no new details.",
              type: "info",
            });
          }
        } else {
          setAutofillModal({
            isOpen: true,
            title: "No Location Found",
            description:
              "Could not find any location details for the specified coordinates.",
            type: "error",
          });
        }
      } else {
        setAutofillModal({
          isOpen: true,
          title: "Autofill Error",
          description:
            "Failed to retrieve location details from reverse geocoding service.",
          type: "error",
        });
      }
    } catch (err) {
      console.error("Reverse geocoding error:", err);
      setAutofillModal({
        isOpen: true,
        title: "Network Error",
        description:
          "A network error occurred while resolving coordinates. Please try again later.",
        type: "error",
      });
    } finally {
      setIsAutofilling(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAutofillModal((v) => ({ ...v, isOpen: false }));
    setUploadingMedia(true);
    try {
      let fileType: FileType = FileType.DOCUMENT;
      let folder = "documents";
      if (file.type.startsWith("image/")) {
        fileType = FileType.IMAGE;
        folder = "images";
      } else if (file.type.startsWith("video/")) {
        fileType = FileType.VIDEO;
        folder = "videos";
      } else if (file.name.toLowerCase().endsWith(".gpx")) {
        fileType = FileType.GPX;
        folder = "gpx";

        const text = await file.text();
        const track = readGPX(text);
        const xml = new DOMParser().parseFromString(text, "application/xml");
        const name = xml.getElementsByTagName("name")[0]?.textContent;
        const empty = (key: "latitude" | "longitude" | "elevation") =>
          form.getValues(key) == null || String(form.getValues(key)) === "";
        if (name && !form.getValues("name"))
          form.setValue("name", name.trim(), { shouldDirty: true });
        if (empty("latitude"))
          form.setValue("latitude", track[0].lat, { shouldDirty: true });
        if (empty("longitude"))
          form.setValue("longitude", track[0].lon, { shouldDirty: true });
        const elevations = track.flatMap((p) => (p.ele == null ? [] : [p.ele]));
        if (elevations.length && empty("elevation"))
          form.setValue(
            "elevation",
            Math.round(elevations.reduce((a, b) => Math.max(a, b))),
            { shouldDirty: true },
          );
        const lat = Number(form.getValues("latitude"));
        const lon = Number(form.getValues("longitude"));
        if (Number.isFinite(lat) && Number.isFinite(lon))
          void triggerReverseGeocoding(lat, lon);
      }

      // Direct server-backed upload to bypass Cloudflare R2 CORS restrictions
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Upload failed");
      }

      const { url, key, size, mimeType, name } = await res.json();

      setMediaList([
        ...mediaList,
        {
          name: name || file.name,
          fileType,
          url,
          key,
          size: size || file.size,
          mimeType: mimeType || file.type,
        },
      ]);
    } catch (error) {
      console.error("Upload error:", error);
      setAutofillModal({
        isOpen: true,
        title: "Upload Failed",
        description:
          error instanceof Error
            ? `${error.message} Your existing attachments are unchanged. Select the file again to retry.`
            : "Upload failed. Select the file again to retry.",
        type: "error",
      });
    } finally {
      setUploadingMedia(false);
      e.target.value = "";
    }
  };

  const onSubmit = async (values: DiscoveryFormValues) => {
    if (isSubmitting || uploadingMedia || isAutofilling) return;
    const linksToSave = referenceInputs.map((link) => link.trim()).filter(Boolean);
    const invalidLink = linksToSave.find((link) => {
      try {
        const url = new URL(link);
        return url.protocol !== "http:" && url.protocol !== "https:";
      } catch {
        return true;
      }
    });
    if (invalidLink) {
      setAutofillModal({
        isOpen: true,
        title: "Enter a valid link",
        description: "Reference links must start with https:// or http://.",
        type: "error",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...values,
        latitude: values.latitude ?? null,
        longitude: values.longitude ?? null,
        elevation: values.elevation ?? null,
        media: mediaList,
        externalLinks: linksToSave,
      };

      let result;
      if (initialData?.id) {
        result = await updateDiscovery(initialData.id, payload);
      } else {
        result = await createDiscovery(payload);
      }
      if (!result) throw new Error("Failed to save discovery");
      clearDraft(draftKey);
      onDirtyChange?.(false);
      onSuccess(result);
    } catch (error) {
      console.error("Submission error:", error);
      setAutofillModal({
        isOpen: true,
        title: "Save Failed",
        description:
          "Failed to save mountain discovery record. Please check your network and try again.",
        type: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const placeholders: Partial<Record<keyof DiscoveryFormValues, string>> = {
    latitude: "e.g. 30.5379",
    longitude: "e.g. 79.4553",
    elevation: "e.g. 2350",
  };
  const changedFieldClass = (name: keyof DiscoveryFormValues) =>
    form.formState.dirtyFields[name]
      ? "border-[var(--accent)] bg-[var(--accent-soft)]/30 ring-1 ring-[var(--accent)]/25"
      : "";
  return (
    <form
      onSubmit={form.handleSubmit(onSubmit, (errors) => {
        const name = Object.keys(errors)[0];
        const input = document.querySelector<HTMLElement>(`[name="${name}"]`);
        const section = input?.closest("details");
        if (section) section.open = true;
        requestAnimationFrame(() => input?.focus());
      })}
      className="flex flex-col gap-4"
      noValidate
    >
      <fieldset className="space-y-5">
        <legend className="mb-4 text-lg font-semibold">Place & location</legend>
        <label className="atlas-field">
          <span>
            Place name <span className="text-[var(--danger)]">*</span>
          </span>
          <Input
            {...form.register("name")}
            className={changedFieldClass("name")}
            aria-required="true"
            aria-invalid={!!form.formState.errors.name}
            aria-describedby={
              form.formState.errors.name ? "name-error" : undefined
            }
            autoFocus
            placeholder="Mountain, valley, lake, or route"
          />
          {form.formState.errors.name ? (
            <span id="name-error" className="text-[var(--danger)]">
              {form.formState.errors.name.message}
            </span>
          ) : null}
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              name: "state" as const,
              label: "State / province *",
              value: watchedState,
              key: "user_states_v2",
            },
            {
              name: "region" as const,
              label: "Region",
              value: watchedRegion,
              key: "user_regions_v2",
            },
            {
              name: "country" as const,
              label: "Country",
              value: watchedCountry,
              key: "user_countries_v2",
            },
          ].map((f) => (
            <div key={f.name} className="atlas-field">
              <span>{f.label}</span>
              <SearchableManageSelect
                storageKey={f.key}
                defaultOptions={[]}
                value={f.value || ""}
                onChange={(v) =>
                  form.setValue(f.name, v, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
                placeholder={f.label}
                searchPlaceholder="Search saved choices"
                addLabel="Save choice"
                className={changedFieldClass(f.name)}
              />
              {form.formState.errors[f.name] ? (
                <span role="alert" className="text-[var(--danger)]">
                  {form.formState.errors[f.name]?.message}
                </span>
              ) : null}
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--muted)]">
          Type a location or use a saved choice. New choices are remembered in
          this browser.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { name: "latitude" as const, label: "Latitude (°)" },
            { name: "longitude" as const, label: "Longitude (°)" },
            { name: "elevation" as const, label: "Elevation (m)" },
          ].map((f) => (
            <label key={f.name} className="atlas-field">
              <span>{f.label}</span>
              <Input
                type="number"
                step="any"
                {...form.register(f.name, {
                  setValueAs: (value) =>
                    value === "" ? undefined : Number(value),
                })}
                className={changedFieldClass(f.name)}
                placeholder={placeholders[f.name]}
                aria-invalid={!!form.formState.errors[f.name]}
              />
              {form.formState.errors[f.name] ? (
                <span className="text-[var(--danger)]">
                  {form.formState.errors[f.name]?.message}
                </span>
              ) : null}
            </label>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={isAutofilling}
          onClick={() => {
            const lat = form.getValues("latitude");
            const lon = form.getValues("longitude");
            if (
              lat != null &&
              lon != null &&
              String(lat) !== "" &&
              String(lon) !== "" &&
              Number.isFinite(Number(lat)) &&
              Number.isFinite(Number(lon))
            )
              triggerReverseGeocoding(Number(lat), Number(lon));
            else
              setAutofillModal({
                isOpen: true,
                title: "Coordinates needed",
                description:
                  "Enter both latitude and longitude to look up geography. You can always type geography manually.",
                type: "error",
              });
          }}
        >
          {isAutofilling
            ? "Looking up geography…"
            : "Fill empty geography from coordinates"}
        </Button>
      </fieldset>
      <fieldset className="space-y-3 border-t pt-6">
        <legend className="mb-3 pt-6 text-lg font-semibold">
          Photos & files
        </legend>
        <label className="atlas-field">
          <span>{uploadingMedia ? "Uploading file…" : "Attach a file"}</span>
          <input
            type="file"
            aria-label="Attach a file"
            onChange={handleFileUpload}
            disabled={uploadingMedia || isSubmitting}
            className={`w-full rounded border bg-white p-3 text-sm file:mr-4 file:rounded file:border-0 file:bg-[var(--accent-soft)] file:px-3 file:py-2 file:text-[var(--accent)] ${JSON.stringify(mediaList) !== JSON.stringify(initialMedia) ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/25" : ""}`}
          />
        </label>
        {mediaList.length ? (
          <ul className="divide-y rounded-xl border px-4">
            {mediaList.map((m, i) => (
              <li key={m.id || i} className="flex items-center gap-3 py-3">
                <Upload className="size-4 shrink-0 text-[var(--muted)]" />
                <a
                  href={getMediaUrl(m)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 break-words text-sm text-[var(--accent)]"
                >
                  {m.name}
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {m.fileType.toLowerCase()}
                  </span>
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove attachment ${m.name}`}
                  disabled={uploadingMedia}
                  onClick={() =>
                    setMediaList(mediaList.filter((_, idx) => idx !== i))
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>
      <fieldset className="space-y-4 border-t pt-6">
        <legend className="mb-3 pt-6 text-lg font-semibold">
          References <span className="text-sm font-normal text-[var(--muted)]">(optional)</span>
        </legend>
        <p className="text-sm text-[var(--muted)]">
          Add YouTube videos, blogs, guides, or any other useful links.
        </p>
        <div className="space-y-3">
          {referenceInputs.map((url, index) => (
            <div key={index} className="flex items-center gap-2">
              <ExternalLink className="hidden size-4 shrink-0 text-[var(--muted)] sm:block" />
              <Input
                type="url"
                value={url}
                onChange={(event) =>
                  setReferenceInputs((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? event.target.value : item,
                    ),
                  )
                }
                placeholder={index === 0 ? "YouTube, blog, or guide URL" : "Add another reference URL"}
                aria-label={`Reference link ${index + 1}`}
                className={url.trim() !== (initialReferenceLinks[index] || "") ? "border-[var(--accent)] bg-[var(--accent-soft)]/30 ring-1 ring-[var(--accent)]/25" : ""}
              />
              {referenceInputs.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove reference input ${index + 1}`}
                  onClick={() =>
                    setReferenceInputs((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  <Trash2 />
                </Button>
              ) : null}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReferenceInputs((current) => [...current, ""])}
          >
            <Plus />
            Add another link
          </Button>
        </div>
      </fieldset>
      {autofillModal.isOpen ? (
        <div
          role={autofillModal.type === "error" ? "alert" : "status"}
          className={`capture-toast ${autofillModal.type === "error" ? "capture-toast-error" : "capture-toast-info"}`}
          aria-live="polite"
        >
          <p className="font-semibold">{autofillModal.title}</p>
          <p className="mt-1 whitespace-pre-line text-sm">
            {autofillModal.description}
          </p>
        </div>
      ) : null}
      {Object.keys(form.formState.errors).length ? (
        <p role="alert" className="text-sm text-[var(--danger)]">
          Check the highlighted fields before saving.
        </p>
      ) : null}
      <div className="capture-form-actions sticky bottom-0 z-20 -mx-5 flex flex-wrap justify-end gap-2 border-t px-5 sm:-mx-8 sm:px-8">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting || uploadingMedia || isAutofilling}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!dirty || isSubmitting || uploadingMedia || isAutofilling}
        >
          {isSubmitting ? <Loader2 className="animate-spin" /> : null}
          {isSubmitting
            ? "Saving…"
            : initialData
              ? "Save changes"
              : "Save discovery"}
        </Button>
      </div>
    </form>
  );
}
