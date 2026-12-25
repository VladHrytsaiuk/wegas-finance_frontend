import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { deleteTemplateApi, getTemplatesApi, skipTemplateApi, unskipTemplateApi, type OperationTemplate } from "../services/apiTemplates";
import { undoToast } from "../mobile/undoToast";

/** Регулярний платіж видно і в шаблонах, і в нагадуваннях. */
export const TEMPLATE_KEYS = ["templates", "reminders"];

export function useTemplates(enabled = true) {
  const { data: templates = [], isLoading, isSuccess } = useQuery({ queryKey: ["templates"], queryFn: getTemplatesApi, enabled });
  return { templates, isLoading, isSuccess };
}

export function useTemplateActions() {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all(TEMPLATE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const unskip = async (id: string, date: string) => {
    try {
      await unskipTemplateApi(id, date);
    } catch {
      toast.error("Не вдалося повернути дату");
    }
    await refresh();
  };
  const skip = useMutation({
    mutationFn: (t: OperationTemplate) => skipTemplateApi(t.id),
    onSuccess: async (_data, t) => {
      undoToast("Перенесено на наступну дату", () => void unskip(t.id, t.next_date));
      await refresh();
    },
    onError: () => toast.error("Не вдалося перенести платіж"),
  });
  const remove = useMutation({
    mutationFn: (t: OperationTemplate) => deleteTemplateApi(t.id),
    onSuccess: async () => {
      toast.success("Шаблон видалено");
      await refresh();
    },
    onError: () => toast.error("Не вдалося видалити шаблон"),
  });
  return { skip, remove };
}
