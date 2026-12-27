import { useAsked } from "../../../hooks/useAsked";
import { HiOutlineTag } from "react-icons/hi2";

import { useCategoryReview } from "../../../hooks/useCategoryReview";
import { plural } from "../../../mobile/plural";
import { Group, Row } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import type { ReviewGroup } from "../../../services/apiCategoryReview";
import { CategoryReviewSheet } from "./CategoryReviewSheet";

/** Рядок, що відкриває «Уточніть категорії». */
export function CategoryReviewRow({ groups, onOpen }: { groups: ReviewGroup[]; onOpen: () => void }) {
  const count = groups.reduce((sum, g) => sum + g.ids.length, 0);
  return (
    <Row
      onClick={onOpen}
      leading={<Tile icon={<HiOutlineTag size={20} />} tint="blue" />}
      title="Уточніть категорії"
      subtitle={`${count} ${plural(count, "операція", "операції", "операцій")}: ${groups.slice(0, 3).map((g) => g.name).join(", ")}`}
      chevron
    />
  );
}

/** Те саме над стрічкою операцій. Коли питати нема про що, блока немає. */
export function CategoryReviewBlock() {
  const { groups } = useCategoryReview();
  // Відкрите вікно лишається й після останньої відповіді: людина закриє його сама.
  const [open, setOpen] = useAsked("category");
  return (
    <>
      {groups.length > 0 && (
        <Group>
          <CategoryReviewRow groups={groups} onOpen={() => setOpen(true)} />
        </Group>
      )}
      <CategoryReviewSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
