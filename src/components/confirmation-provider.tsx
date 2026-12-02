"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
interface Confirmation {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
}
type Ask = (options: Confirmation) => Promise<boolean>;
const ConfirmationContext = React.createContext<Ask | null>(null);
export function ConfirmationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [request, setRequest] = React.useState<Confirmation | null>(null);
  const pendingRef = React.useRef<{
    resolve: (value: boolean) => void;
    promise: Promise<boolean>;
  } | null>(null);
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  const ask = React.useCallback<Ask>((options) => {
    if (pendingRef.current) return pendingRef.current.promise;
    let resolve!: (value: boolean) => void;
    const promise = new Promise<boolean>((done) => {
      resolve = done;
    });
    pendingRef.current = { resolve, promise };
    setRequest(options);
    return promise;
  }, []);
  const finish = React.useCallback((accepted: boolean) => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setRequest(null);
    pending?.resolve(accepted);
  }, []);
  React.useEffect(
    () => () => {
      pendingRef.current?.resolve(false);
      pendingRef.current = null;
    },
    [],
  );
  return (
    <ConfirmationContext.Provider value={ask}>
      {children}
      <Dialog
        open={!!request}
        onOpenChange={(open) => {
          if (!open) finish(false);
        }}
      >
        <DialogContent
          className="max-w-md"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
        >
          <DialogHeader className="pr-6">
            <DialogTitle>{request?.title}</DialogTitle>
            <DialogDescription>{request?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2">
            <Button
              ref={cancelRef}
              variant="outline"
              onClick={() => finish(false)}
            >
              {request?.cancelLabel || "Keep editing"}
            </Button>
            <Button variant="destructive" onClick={() => finish(true)}>
              {request?.confirmLabel || "Discard changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmationContext.Provider>
  );
}
export function useConfirmation() {
  const ask = React.useContext(ConfirmationContext);
  if (!ask) throw Error("ConfirmationProvider is required");
  return ask;
}
export function useUnsavedNavigation(
  dirty: boolean,
  description: string,
  onDiscard?: () => void,
) {
  const ask = useConfirmation();
  const router = useRouter();
  React.useEffect(() => {
    const navigate = (event: MouseEvent) => {
      if (
        !dirty ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download"))
        return;
      const url = new URL(link.href, window.location.href);
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.hash
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      void ask({ title: "Discard unsaved changes?", description }).then(
        (accepted) => {
          if (!accepted) return;
          onDiscard?.();
          if (url.origin === window.location.origin)
            router.push(url.pathname + url.search + url.hash);
          else window.location.assign(url.href);
        },
      );
    };
    document.addEventListener("click", navigate, true);
    return () => document.removeEventListener("click", navigate, true);
  }, [dirty, description, onDiscard, ask, router]);
}
