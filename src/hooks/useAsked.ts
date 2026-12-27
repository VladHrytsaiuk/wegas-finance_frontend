import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/**
 * Сповіщення відкриває екран з «?ask=…»: потрібний аркуш відкривається сам, один раз на
 * дотик. Позначку з адреси прибираємо, щоб «Назад» чи фільтр не відкрили його знову.
 */
export function useAsked(name: string) {
  const { key, search, state } = useLocation();
  const navigate = useNavigate();
  const visit = new URLSearchParams(search).get("ask") === name ? key : "";
  const [open, setOpen] = useState(!!visit);
  const [seen, setSeen] = useState(visit);
  if (visit !== seen) {
    setSeen(visit);
    if (visit) setOpen(true);
  }

  useEffect(() => {
    if (!visit) return;
    const rest = new URLSearchParams(search);
    rest.delete("ask");
    navigate({ search: rest.toString() }, { replace: true, state });
  }, [visit, search, state, navigate]);

  return [open, setOpen] as const;
}
