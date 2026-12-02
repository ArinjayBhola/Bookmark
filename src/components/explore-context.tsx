"use client";
import * as React from "react";
type View = "map" | "list";
function useStateStore() {
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<string | null>(null);
  const [mobileView, setMobileView] = React.useState<View>("list");
  const [directoryVisible, setDirectoryVisible] = React.useState(true);
  const [locationVisible, setLocationVisible] = React.useState(true);
  const listScrollRef = React.useRef(0);
  return {
    directoryVisible,
    setDirectoryVisible,
    locationVisible,
    setLocationVisible,
    search,
    setSearch,
    selected,
    setSelected,
    mobileView,
    setMobileView,
    listScrollRef,
  };
}
const Context = React.createContext<ReturnType<typeof useStateStore> | null>(
  null,
);
export function ExploreProvider({ children }: { children: React.ReactNode }) {
  const store = useStateStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useExploreState() {
  const store = React.useContext(Context);
  if (!store) throw Error("ExploreProvider is required");
  return store;
}
