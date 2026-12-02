"use client";

import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { createDiscovery, updateDiscovery } from "@/app/actions/discovery";
import { Loader2, Upload, Plus, Trash2, ExternalLink } from "lucide-react";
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
  required?: boolean;
}

function SearchableManageSelect({
  storageKey,
  value,
  onChange,
  placeholder,
  defaultOptions,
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
        <SelectTrigger aria-label={placeholder}>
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
    whySaved?: string | null;
    expeditionDreams?: string | null;
    futureIdeas?: string | null;
    emotionalNotes?: string | null;
    comparisons?: string | null;
    media?: MediaItem[];
    externalLinks?: string[];
    customInfo?: unknown;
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
      linksList: string[];
      customInfoList: Array<{ label: string; value: string }>;
      newLink: string;
    }>(draftKey),
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [uploadingMedia, setUploadingMedia] = React.useState(false);
  const [mediaList, setMediaList] = React.useState<MediaItem[]>(
    storedDraft?.mediaList || initialData?.media || [],
  );
  const [linksList, setLinksList] = React.useState<string[]>(
    storedDraft?.linksList || initialData?.externalLinks || [],
  );
  const [customInfoList, setCustomInfoList] = React.useState<
    Array<{ label: string; value: string }>
  >(
    storedDraft?.customInfoList ||
      (Array.isArray(initialData?.customInfo)
        ? (initialData.customInfo as Array<{ label: string; value: string }>)
        : []),
  );
  const [newLink, setNewLink] = React.useState(storedDraft?.newLink || "");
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
        ...Object.fromEntries(
          [
            "routeNotes",
            "technicality",
            "waterSources",
            "campsites",
            "permits",
            "riskNotes",
            "acclimatization",
            "crowdLevel",
          ].map((k) => [k, initialData[k] || ""]),
        ),
        difficulty: (initialData.difficulty ||
          undefined) as DiscoveryFormValues["difficulty"],
        altitudeGain: (initialData.altitudeGain as number) ?? undefined,
        remotenessScore: (initialData.remotenessScore as number) ?? undefined,
        name: initialData.name || "",
        localName: initialData.localName || "",
        latitude: initialData.latitude ?? undefined,
        longitude: initialData.longitude ?? undefined,
        elevation: initialData.elevation ?? undefined,
        region: initialData.region || "",
        state: initialData.state || "",
        country: initialData.country || "",
        bestSeason: initialData.bestSeason || "",
        whySaved: initialData.whySaved || "",
        expeditionDreams: initialData.expeditionDreams || "",
        futureIdeas: initialData.futureIdeas || "",
        emotionalNotes: initialData.emotionalNotes || "",
        comparisons: initialData.comparisons || "",
        ...storedDraft?.values,
      });
    }
  }, [initialData, form, storedDraft]);

  const dirty =
    !!storedDraft ||
    !!newLink.trim() ||
    form.formState.isDirty ||
    JSON.stringify(mediaList) !== JSON.stringify(initialData?.media || []) ||
    JSON.stringify(linksList) !==
      JSON.stringify(initialData?.externalLinks || []) ||
    JSON.stringify(customInfoList) !==
      JSON.stringify(initialData?.customInfo || []);
  React.useEffect(() => {
    onDirtyChange?.(dirty || uploadingMedia || isSubmitting);
  }, [dirty, uploadingMedia, isSubmitting, onDirtyChange]);
  const discardDraft = React.useCallback(
    () => clearDraft(draftKey),
    [draftKey],
  );
  useUnsavedNavigation(
    dirty,
    "Your unsaved discovery details will be discarded.",
    discardDraft,
  );
  const draftValues = useWatch({ control: form.control });
  React.useEffect(() => {
    if (dirty)
      saveDraft(draftKey, {
        values: draftValues,
        mediaList,
        linksList,
        customInfoList,
        newLink,
      });
  }, [
    dirty,
    draftKey,
    draftValues,
    mediaList,
    linksList,
    customInfoList,
    newLink,
  ]);

  const watchedState = useWatch({ control: form.control, name: "state" });
  const watchedRegion = useWatch({ control: form.control, name: "region" });
  const watchedCountry = useWatch({ control: form.control, name: "country" });

  const handleAddLink = () => {
    if (newLink && /^https?:\/\//i.test(newLink.trim())) {
      setLinksList([...linksList, newLink.trim()]);
      setNewLink("");
    } else {
      setAutofillModal({
        isOpen: true,
        title: "Use a complete web address",
        description: "Start your reference link with https:// or http://.",
        type: "error",
      });
    }
  };

  const handleRemoveLink = (index: number) => {
    setLinksList(linksList.filter((_, i) => i !== index));
  };

  const handleAddCustomInfo = () => {
    setCustomInfoList([...customInfoList, { label: "", value: "" }]);
  };

  const handleUpdateCustomInfo = (
    index: number,
    field: "label" | "value",
    val: string,
  ) => {
    setCustomInfoList((items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: val } : item)),
    );
  };

  const handleRemoveCustomInfo = (index: number) => {
    setCustomInfoList(customInfoList.filter((_, i) => i !== index));
  };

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
    const draft = newLink.trim();
    if (draft && !/^https?:\/\//i.test(draft)) {
      setAutofillModal({
        isOpen: true,
        title: "Check your reference URL",
        description:
          "Use a complete web address starting with https:// or http://.",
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
        altitudeGain: values.altitudeGain ?? null,
        remotenessScore: values.remotenessScore ?? null,
        externalLinks:
          draft && !linksList.includes(draft)
            ? [...linksList, draft]
            : linksList,
        customInfo:
          JSON.stringify(customInfoList) ===
            JSON.stringify(initialData?.customInfo) ||
          (!Array.isArray(initialData?.customInfo) &&
            initialData?.customInfo &&
            !customInfoList.length)
            ? initialData?.customInfo
            : customInfoList.filter((item) => item.label.trim() !== ""),
        media: mediaList,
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
    localName: "e.g. A local name or alternative spelling",
    latitude: "e.g. 30.5379",
    longitude: "e.g. 79.4553",
    elevation: "e.g. 2350",
    bestSeason: "e.g. September–October, after the monsoon",
    whySaved: "What caught your attention? What would you like to explore?",
    expeditionDreams: "Describe the route or expedition you have in mind.",
    futureIdeas: "Ideas, questions, or places to research next.",
    emotionalNotes: "What draws you to this place?",
    comparisons: "How does this place compare with other discoveries?",
    routeNotes:
      "Describe the trailhead, approach, route, and estimated duration.",
    technicality: "Terrain, climbing grades, equipment, or skills required.",
    waterSources: "Where can water be found? Note seasonal availability.",
    campsites: "Possible camping spots, elevations, and facilities.",
    permits: "Permit requirements, issuing office, and application details.",
    riskNotes: "Known hazards, exposed sections, and conditions to check.",
    acclimatization: "Possible acclimatization stops or rest days.",
    crowdLevel: "e.g. Quiet on weekdays; busier during peak season",
    altitudeGain: "e.g. 1200",
    remotenessScore: "A whole number from 1 to 10",
  };
  const field = (
    name: keyof DiscoveryFormValues,
    label: string,
    multiline = false,
  ) => (
    <label className="atlas-field" key={name}>
      <span>{label}</span>
      {multiline ? (
        <Textarea
          {...form.register(name)}
          rows={3}
          placeholder={placeholders[name] || `Add ${label.toLowerCase()}`}
        />
      ) : (
        <Input
          {...form.register(name)}
          placeholder={placeholders[name] || `Add ${label.toLowerCase()}`}
        />
      )}
    </label>
  );
  return (
    <form
      onSubmit={form.handleSubmit(onSubmit, (errors) => {
        const name = Object.keys(errors)[0];
        const input = document.querySelector<HTMLElement>(`[name="${name}"]`);
        const section = input?.closest("details");
        if (section) section.open = true;
        requestAnimationFrame(() => input?.focus());
      })}
      className="space-y-8"
      noValidate
    >
      <p className="text-sm text-[var(--muted)]">
        Start with a name and state. Add more research whenever you’re ready.
      </p>
      <fieldset className="space-y-5">
        <legend className="mb-4 text-lg font-semibold">Place & location</legend>
        <label className="atlas-field">
          <span>
            Place name <span className="text-[var(--danger)]">*</span>
          </span>
          <Input
            {...form.register("name")}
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
        {field("localName", "Local or alternative name")}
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
                {...form.register(f.name)}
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
      <fieldset className="space-y-5 border-t pt-6">
        <legend className="mb-3 pt-6 text-lg font-semibold">
          Personal notes
        </legend>
        {field("whySaved", "Why save this place?", true)}
        {field("bestSeason", "Best season / target date")}
        <details>
          <summary className="text-sm font-medium text-[var(--accent)]">
            More personal notes
          </summary>
          <div className="mt-4 space-y-4">
            {field("expeditionDreams", "Expedition ideas", true)}
            {field("futureIdeas", "Future ideas", true)}
            {field("emotionalNotes", "Personal reflections", true)}
            {field("comparisons", "Comparisons", true)}
          </div>
        </details>
      </fieldset>
      <details className="border-t pt-6">
        <summary className="text-lg font-semibold">Route & logistics</summary>
        <div className="mt-5 space-y-5">
          {field("routeNotes", "Route notes", true)}
          <label className="atlas-field">
            <span>Difficulty</span>
            <Controller
              control={form.control}
              name="difficulty"
              render={({ field }) => (
                <Select
                  value={field.value || "UNRATED"}
                  onValueChange={(v) =>
                    field.onChange(v === "UNRATED" ? null : v)
                  }
                >
                  <SelectTrigger
                    aria-label="Difficulty"
                    ref={field.ref}
                    onBlur={field.onBlur}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UNRATED">Unrated</SelectItem>
                    {[
                      "EASY",
                      "MODERATE",
                      "STRENUOUS",
                      "TECHNICAL",
                      "EXTREME",
                    ].map((v) => (
                      <SelectItem value={v} key={v}>
                        {v.charAt(0) + v.slice(1).toLowerCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </label>
          {field("technicality", "Technicality", true)}
          {field("waterSources", "Water sources", true)}
          {field("campsites", "Campsites", true)}
          {field("permits", "Permits", true)}
          {field("riskNotes", "Risk notes", true)}
          {field("acclimatization", "Acclimatization", true)}
          {field("crowdLevel", "Crowd level")}
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { name: "altitudeGain" as const, label: "Elevation gain (m)" },
              { name: "remotenessScore" as const, label: "Remoteness (1–10)" },
            ].map((f) => (
              <label className="atlas-field" key={f.name}>
                <span>{f.label}</span>
                <Input
                  type="number"
                  {...form.register(f.name)}
                  placeholder={placeholders[f.name]}
                />
                {form.formState.errors[f.name] ? (
                  <span className="text-[var(--danger)]">
                    {form.formState.errors[f.name]?.message}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
        </div>
      </details>
      <details
        className="border-t pt-6"
        open={customInfoList.length > 0 ? true : undefined}
      >
        <summary className="text-lg font-semibold">Custom fields</summary>
        <div className="mt-4 space-y-3">
          <p className="text-sm text-[var(--muted)]">
            Keep useful details such as the nearest village, valley, or road.
          </p>
          {customInfoList.map((item, i) => (
            <div key={i} className="flex items-end gap-3">
              <label className="atlas-field flex-1">
                <span>Label</span>
                <Input
                  value={item.label}
                  placeholder="e.g. Nearest village"
                  onChange={(e) =>
                    handleUpdateCustomInfo(i, "label", e.target.value)
                  }
                />
              </label>
              <label className="atlas-field flex-1">
                <span>Value</span>
                <Input
                  value={item.value}
                  placeholder="e.g. Urgam"
                  onChange={(e) =>
                    handleUpdateCustomInfo(i, "value", e.target.value)
                  }
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove custom field ${i + 1}`}
                onClick={() => handleRemoveCustomInfo(i)}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={handleAddCustomInfo}>
            <Plus />
            Add field
          </Button>
        </div>
      </details>
      <fieldset className="space-y-4 border-t pt-6">
        <legend className="mb-3 pt-6 text-lg font-semibold">
          Attachments & references
        </legend>
        <p className="text-sm text-[var(--muted)]">
          Images, videos, documents, maps, or GPX tracks. Tracks can fill empty
          location fields.
        </p>
        <label className="atlas-field">
          <span>{uploadingMedia ? "Uploading file…" : "Attach a file"}</span>
          <input
            type="file"
            aria-label="Attach a file"
            onChange={handleFileUpload}
            disabled={uploadingMedia || isSubmitting}
            className="w-full rounded border bg-white p-3 text-sm file:mr-4 file:rounded file:border-0 file:bg-[var(--accent-soft)] file:px-3 file:py-2 file:text-[var(--accent)]"
          />
        </label>
        <ul className="divide-y">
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
        <label className="atlas-field">
          <span>Reference URL</span>
          <div className="flex gap-2">
            <Input
              type="url"
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder="https://example.com/route-notes"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={handleAddLink}>
              Add link
            </Button>
          </div>
        </label>
        <ul className="divide-y">
          {linksList.map((url, i) => (
            <li key={i} className="flex items-center gap-3 py-2">
              <ExternalLink className="size-4 shrink-0 text-[var(--muted)]" />
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 break-all text-sm text-[var(--accent)]"
              >
                {url}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove reference ${i + 1}`}
                onClick={() => handleRemoveLink(i)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      </fieldset>
      {autofillModal.isOpen ? (
        <div
          role={autofillModal.type === "error" ? "alert" : "status"}
          className={`rounded border p-4 text-sm ${autofillModal.type === "error" ? "border-[var(--danger)] bg-[var(--danger-soft)]" : "bg-[var(--accent-soft)]"}`}
        >
          <p className="font-semibold">{autofillModal.title}</p>
          <p className="mt-1 whitespace-pre-line">
            {autofillModal.description}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAutofillModal((v) => ({ ...v, isOpen: false }))}
          >
            Dismiss
          </Button>
        </div>
      ) : null}
      {Object.keys(form.formState.errors).length ? (
        <p role="alert" className="text-sm text-[var(--danger)]">
          Check the highlighted fields before saving.
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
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
          disabled={isSubmitting || uploadingMedia || isAutofilling}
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
