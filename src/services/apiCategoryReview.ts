import api from "./Axios";

/** Операції тій самій людині чи в той самий магазин із загальною категорією. */
export interface ReviewGroup {
  name: string;
  type: "expense" | "income";
  currency: string;
  total: number;
  last_date: number;
  category_id: string;
  ids: string[];
}

export interface CategoryReview {
  groups: ReviewGroup[];
  /** Що найчастіше вибирали для таких операцій, за типом. */
  suggestions: Partial<Record<ReviewGroup["type"], string[]>>;
  /** «Перекази» цієї сім'ї. */
  transfer_category: string;
}

export interface CategoryAnswer {
  ids: string[];
  /** Порожньо — лишити ту, що є. */
  category_id: string;
  undo?: boolean;
}

export const getCategoryReviewApi = async () => (await api.get<CategoryReview>("/transactions/category-review")).data;

export const answerCategoryApi = async (answer: CategoryAnswer) => {
  await api.put("/transactions/category-review", answer);
};
