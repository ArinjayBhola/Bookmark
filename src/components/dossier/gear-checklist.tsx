"use client";
import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getExpeditionGear,
  createGearItem,
  toggleGearItem,
  deleteGearItem,
  loadGearPresets,
} from "@/app/actions/gear";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
export function GearChecklist({
  discoveryId,
}: {
  discoveryId: string;
  category?: string;
}) {
  const client = useQueryClient();
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("Equipment");
  const {
    data: items = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["gear-checklist", discoveryId],
    queryFn: () => getExpeditionGear(discoveryId),
  });
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["gear-checklist", discoveryId] });
  };
  const add = useMutation({
    mutationFn: () =>
      createGearItem({ discoveryId, itemName: name.trim(), category }),
    onSuccess: () => {
      refresh();
      setName("");
    },
  });
  const toggle = useMutation({
    mutationFn: ({ id, packed }: { id: string; packed: boolean }) =>
      toggleGearItem(id, packed, discoveryId),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteGearItem(id, discoveryId),
    onSuccess: refresh,
  });
  const preset = useMutation({
    mutationFn: (type: string) => loadGearPresets(discoveryId, type),
    onSuccess: refresh,
  });
  const busy =
    add.isPending || toggle.isPending || remove.isPending || preset.isPending;
  const categories = Array.from(
    new Set([
      "Camp & Pack",
      "Apparel",
      "Equipment",
      "Safety & Navigation",
      ...items.map((i) => i.category),
    ]),
  );
  if (isPending)
    return (
      <p role="status" className="text-sm text-[var(--muted)]">
        Loading packing list…
      </p>
    );
  if (isError)
    return (
      <div role="alert">
        <p className="mb-3 text-sm text-[var(--danger)]">
          Could not load your packing list.
        </p>
        <Button variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  const packed = items.filter((i) => i.packed).length;
  return (
    <div className="space-y-6">
      {items.length ? (
        <div>
          <p className="mb-2 text-sm text-[var(--muted)]">
            {packed} of {items.length} items packed
          </p>
          <progress
            aria-label="Packing progress"
            value={packed}
            max={items.length}
            className="h-2 w-full accent-[var(--accent)]"
          />
        </div>
      ) : (
        <p className="text-sm text-[var(--muted)]">
          Build a list for this place, or start with a preset.
        </p>
      )}
      <details>
        <summary className="text-sm font-medium text-[var(--accent)]">
          Add items from a preset
        </summary>
        <p className="my-3 text-xs text-[var(--muted)]">
          Adds missing items only. Existing entries and packed states are
          preserved. Adapt these starting lists to your expedition.
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            ["ROUTE", "Route essentials"],
            ["GLACIER", "Glacier equipment"],
            ["CAMPSITE", "Camp essentials"],
          ].map(([v, label]) => (
            <Button
              key={v}
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => preset.mutate(v)}
            >
              {preset.isPending && preset.variables === v ? "Adding…" : label}
            </Button>
          ))}
        </div>
      </details>
      <div className="space-y-5">
        {categories.map((cat) => {
          const group = items.filter((i) => i.category === cat);
          return group.length ? (
            <div key={cat}>
              <h3 className="mb-2 text-sm font-semibold">{cat}</h3>
              <ul className="divide-y">
                {group.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-1">
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
                      <input
                        type="checkbox"
                        checked={item.packed}
                        disabled={busy}
                        onChange={(e) =>
                          toggle.mutate({
                            id: item.id,
                            packed: e.target.checked,
                          })
                        }
                        className="size-4 shrink-0 accent-[var(--accent)]"
                      />
                      <span
                        className={`break-words text-sm ${item.packed ? "text-[var(--muted)] line-through" : ""}`}
                      >
                        {item.itemName}
                      </span>
                    </label>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.itemName}`}
                      disabled={busy}
                      onClick={() => remove.mutate(item.id)}
                      className="text-[var(--muted)]"
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !busy) add.mutate();
        }}
        className="grid items-end gap-3 rounded border bg-[var(--surface)] p-4 sm:grid-cols-[minmax(0,1fr)_180px_auto]"
      >
        <label className="atlas-field">
          <span>Item</span>
          <Input
            placeholder="Add a packing item"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <label className="atlas-field">
          <span>Category</span>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Packing category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button type="submit" disabled={busy || !name.trim()}>
          <Plus />
          {add.isPending ? "Adding…" : "Add item"}
        </Button>
      </form>
      {[add, toggle, remove, preset].some((m) => m.isError) ? (
        <p role="alert" className="text-sm text-[var(--danger)]">
          The change could not be saved. Your list is unchanged; try again.
        </p>
      ) : null}
    </div>
  );
}
