import { useNavigate } from "react-router-dom";

/** «Назад»; якщо сторінку відкрито за посиланням і повертатися нікуди — на головну. */
export function useMoveBack() {
  const navigate = useNavigate();
  return () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/", { replace: true }));
}
