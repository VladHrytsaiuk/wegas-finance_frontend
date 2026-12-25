// Хто кого може обрати; те саме перевіряє сервер (backend/services/family_roles.go).

export type AvatarKey = "tato" | "mama" | "syn" | "donka";

export const AVATAR_LABELS: Record<AvatarKey, string> = { tato: "Тато", mama: "Мама", syn: "Хлопчик", donka: "Дівчинка" };

export const avatarsFor = (roleId?: string): AvatarKey[] => (roleId === "child" ? ["syn", "donka"] : ["tato", "mama"]);

/** Обраний аватар, якщо він пасує ролі: після зміни ролі чужий не показуємо. */
export const avatarOf = (value?: string, roleId?: string) => avatarsFor(roleId).find((key) => key === value);
