"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { addJournalEntry } from "@/app/actions/discovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useConfirmation,
  useUnsavedNavigation,
} from "@/components/confirmation-provider";
import {
  readDraft,
  saveDraft,
  clearDraft,
  journalDraftKey,
} from "@/lib/drafts";
import { Plus } from "lucide-react";
interface Entry {
  id: string;
  title: string;
  content: string;
  date?: Date | string;
  createdAt?: Date | string;
}
export function MarkdownJournal({
  discoveryId,
  entries: initialEntries,
}: {
  discoveryId: string;
  entries: Entry[];
}) {
  const draftKey = journalDraftKey(discoveryId);

  const ask = useConfirmation();
  const [entries, setEntries] = React.useState(initialEntries);
  const [adding, setAdding] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");
  const router = useRouter();
  const client = useQueryClient();
  React.useEffect(() => {
    const draft = readDraft<{ title: string; content: string }>(draftKey);
    if (!draft) return;
    const timer = window.setTimeout(() => {
      setTitle(draft.title);
      setContent(draft.content);
      setAdding(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey]);
  const dirty = adding && !!(title || content);
  const discardDraft = React.useCallback(
    () => clearDraft(draftKey),
    [draftKey],
  );
  useUnsavedNavigation(
    dirty,
    "Your unsaved journal entry will be discarded.",
    discardDraft,
  );
  React.useEffect(() => {
    if (adding) saveDraft(draftKey, { title, content });
  }, [adding, draftKey, title, content]);
  const cancel = async () => {
    if (
      dirty &&
      !(await ask({
        title: "Discard this entry?",
        description: "Your unsaved journal entry will be discarded.",
      }))
    )
      return;
    clearDraft(draftKey);
    setAdding(false);
    setTitle("");
    setContent("");
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !title.trim() || !content.trim()) return;
    setPending(true);
    setError("");
    try {
      const entry = await addJournalEntry(discoveryId, {
        title: title.trim(),
        content,
      });
      clearDraft(draftKey);
      setEntries((v) => [entry, ...v]);
      setTitle("");
      setContent("");
      setAdding(false);
      client.invalidateQueries({
        queryKey: ["active-dossier-map", discoveryId],
      });
      router.refresh();
    } catch {
      setError(
        "Could not save your entry. Your writing is still here; try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted)]">
          Observations and reflections, in your own words.
        </p>
        {!adding ? (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus />
            New entry
          </Button>
        ) : null}
      </div>
      {adding ? (
        <form
          onSubmit={submit}
          className="journal-writing space-y-4 rounded-[var(--radius-md)] border bg-[var(--surface)] p-5"
        >
          <label className="atlas-field">
            <span>Entry title</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              maxLength={300}
            />
          </label>
          <label className="atlas-field">
            <span>Journal entry</span>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              rows={9}
              placeholder="Write your field notes…"
              className="text-base leading-7"
            />
          </label>
          <p className="text-xs text-[var(--muted)]">
            Plain text. Line breaks and spacing are preserved.
          </p>
          {error ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={cancel}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending || !title.trim() || !content.trim()}
            >
              {pending ? "Saving…" : "Save entry"}
            </Button>
          </div>
        </form>
      ) : null}
      {!entries.length && !adding ? (
        <p className="border-l-2 py-2 pl-4 text-sm text-[var(--muted)]">
          No entries yet. Record your research or notes from the trail.
        </p>
      ) : null}
      <div className="divide-y">
        {entries.map((e) => (
          <details key={e.id} open className="py-5">
            <summary className="journal-entry-title break-words font-semibold">
              {e.title}
              <time className="mt-1 block text-xs font-normal text-[var(--muted)]">
                {e.date || e.createdAt
                  ? new Date(e.date || e.createdAt!).toLocaleDateString(
                      undefined,
                      { year: "numeric", month: "short", day: "numeric" },
                    )
                  : "Date not recorded"}
              </time>
            </summary>
            <p className="atlas-note mt-4">{e.content}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
