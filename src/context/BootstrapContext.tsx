import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type BootstrapStage = "bootstrap" | "auth" | "hidden";

interface BootstrapContextValue {
  stage: BootstrapStage;
  setStage: (stage: BootstrapStage) => void;
}

const BootstrapContext = createContext<BootstrapContextValue | undefined>(
  undefined,
);

// Екран запуску (index.html) видно лише до першого екрана й під час перевірки входу.
// Далі кожен екран показує власні обриси: src/mobile/ui/Skeleton.tsx.
const STAGE_COPY: Record<Exclude<BootstrapStage, "hidden">, string> = {
  bootstrap: "Запускаємо застосунок…",
  auth: "Перевіряємо вхід…",
};

export function BootstrapProvider({ children }: { children: ReactNode }) {
  const [stage, setStageState] = useState<BootstrapStage>("bootstrap");

  const setStage = useCallback((nextStage: BootstrapStage) => {
    setStageState((currentStage) =>
      currentStage === nextStage ? currentStage : nextStage,
    );
  }, []);

  useEffect(() => {
    const bootstrapElement = document.getElementById("app-bootstrap");
    if (!bootstrapElement) return;

    if (stage === "hidden") {
      bootstrapElement.classList.add("is-hidden");
      return;
    }

    const titleElement = bootstrapElement.querySelector(".bootstrap-title");
    if (titleElement) titleElement.textContent = STAGE_COPY[stage];

    // Одразу після входу екран запуску вже показує обриси застосунку, а не форму.
    document.documentElement.dataset.boot = localStorage.getItem("token") ? "app" : "guest";
    bootstrapElement.classList.remove("is-hidden");
  }, [stage]);

  const value = useMemo(() => ({ stage, setStage }), [stage, setStage]);

  return (
    <BootstrapContext.Provider value={value}>
      {children}
    </BootstrapContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBootstrap() {
  const context = useContext(BootstrapContext);

  if (!context) {
    throw new Error("useBootstrap must be used within BootstrapProvider");
  }

  return context;
}
