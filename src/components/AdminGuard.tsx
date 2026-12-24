import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Navigate, Outlet } from "react-router-dom";

import { BoardPage } from "../desktop/ListDetail";
import { LoadProblem } from "../pages/admin/AdminScreen";
import { getAdminStatusApi } from "../services/apiAdminCatalog";

// Доступ перевіряє сервер на кожному запиті; тут лише вирішуємо, що показати.
// Без доступу панелі ніби не існує. Збій зв'язку — не відмова: даємо повторити.
export default function AdminGuard() {
  const { isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "status"],
    queryFn: getAdminStatusApi,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) return null;
  if (isError && axios.isAxiosError(error) && error.response?.status === 403) return <Navigate replace to="/not-found" />;

  return <BoardPage>{isError ? <LoadProblem onRetry={refetch} /> : <Outlet />}</BoardPage>;
}
