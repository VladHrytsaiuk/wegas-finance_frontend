import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import toast from "react-hot-toast";

/** Відмови панелі сервер пояснює українською; технічний текст людині не показуємо. */
export function adminError(err: unknown, fallback = "Не вдалося виконати. Спробуйте ще раз.") {
  const text = (err as AxiosError<{ error?: string }>)?.response?.data?.error;
  return text && /[а-яіїєґ]/i.test(text) ? text : fallback;
}

/**
 * Дія в панелі. Довідники й користувачі зачіпають увесь застосунок, тож після
 * неї застарілим стає все завантажене, а не лише сама сторінка.
 */
export function useAdminAction<T>(run: (input: T) => Promise<unknown>, done: (input: T) => string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (_, input) => {
      toast.success(done(input));
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      toast.error(adminError(err));
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}
