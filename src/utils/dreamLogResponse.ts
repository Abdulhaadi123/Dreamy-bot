type AnalysisLists = {
  themes: string[];
  visualSymbols: string[];
  tones: string[];
};

const cleanList = (list: string[] | null | undefined): string[] | null => {
  const items = (list ?? []).filter((item) => item && item.trim().length > 0);
  return items.length > 0 ? items : null;
};

// Published mobile app versions crash on [] or blank items in these fields,
// but handle null safely. Apply to every app-facing response that returns them.
export const withAppSafeAnalysisLists = <T extends AnalysisLists>(
  dreamLog: T
) => ({
  ...dreamLog,
  themes: cleanList(dreamLog.themes),
  visualSymbols: cleanList(dreamLog.visualSymbols),
  tones: cleanList(dreamLog.tones),
});
