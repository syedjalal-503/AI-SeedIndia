import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const AppContext = createContext(null);

const MAX_COMPARE = 3;

/** Global UI state: Farmer/Researcher view and the compare selection (max 3). */
export function AppProvider({ children }) {
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem("ai-seed-india-view");
    return saved === "farmer" ? "farmer" : "researcher";
  });
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("ai-seed-india-view", view);
  }, [view]);

  const toggleCompare = useCallback((id) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (current.length >= MAX_COMPARE) return current;
      return [...current, id];
    });
  }, []);

  const removeCompare = useCallback((id) => {
    setCompareIds((current) => current.filter((x) => x !== id));
  }, []);

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const value = useMemo(
    () => ({
      view,
      setView,
      isFarmer: view === "farmer",
      compareIds,
      compareOpen,
      setCompareOpen,
      toggleCompare,
      removeCompare,
      clearCompare,
      maxCompare: MAX_COMPARE,
    }),
    [view, compareIds, compareOpen, toggleCompare, removeCompare, clearCompare],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
