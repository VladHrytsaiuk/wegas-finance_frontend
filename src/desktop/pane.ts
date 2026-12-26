import { createContext, useContext } from "react";

// Де саме намальовано екран на ПК. Той самий екран на телефоні займає все вікно,
// а на ПК лежить у колонці, тож йому треба знати, чи показувати «‹ Назад».

/** Ширина, з якої починається розкладка ПК (та сама межа, що в useIsMobile). */
export const desk = "@media (min-width: 768px)";

export interface Pane {
  /**
   * phone — телефон; list — колонка списку; detail — деталі поруч;
   * page — екран на всю ширину; panel — операція праворуч поверх екрана.
   */
  kind: "phone" | "list" | "detail" | "page" | "panel";
  /** Екран глибше за деталі (аналітика лічильника): «Назад» потрібне. */
  back?: boolean;
  /** Адреса розділу («/goals»): посилання на його деталі зберігають фільтри списку. */
  base?: string;
  /** Список порожній: деталей не буде, тож він займає всю ширину. */
  onEmpty?: (empty: boolean) => void;
}

export const PaneContext = createContext<Pane>({ kind: "phone" });

export const usePane = () => useContext(PaneContext);
