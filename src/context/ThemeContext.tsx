import { createContext, useContext, type ReactNode } from "react";

type Theme = "dark";

interface ThemeCtx {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <Ctx.Provider value={{ theme: "dark", toggle: () => undefined, setTheme: () => undefined }}>
      {children}
    </Ctx.Provider>
  );
}

export function useTheme() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useTheme fuera de ThemeProvider");
  return value;
}
