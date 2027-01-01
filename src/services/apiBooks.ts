import { isAxiosError } from "axios";

import api from "./Axios";

export type ReadingStatus = "want" | "reading" | "done";

export interface BookReader {
  user_id: string;
  status: ReadingStatus;
  /** 1–5; 0 — без оцінки. */
  rating: number;
  /** Чужої нотатки сервер не віддає. */
  note: string;
  done_at: string;
}

export interface BookLoan {
  id: string;
  user_id: string;
  counterparty_id: string;
  person: string;
  given_at: string;
  due_at: string;
}

export interface Book {
  id: string;
  created_at: number;
  user_id: string;
  /** Порожньо — спільна. */
  owner_id: string;
  title: string;
  author: string;
  isbn: string;
  language: string;
  shelf: string;
  photo: string;
  price: number;
  currency: string;
  purchase_date: number;
  purchase_transaction_id: string;
  readers: BookReader[];
  loan: BookLoan | null;
  can_edit: boolean;
}

export type BookInput = Pick<Book, "title" | "author" | "isbn" | "language" | "shelf" | "owner_id" | "price" | "currency" | "purchase_date"> & {
  /** Рядок чека, з якого додаємо. */
  transaction_id?: string;
  item?: string;
  /** Взяти обкладинку з каталогу. */
  cover?: boolean;
};

export interface BookInfo {
  isbn: string;
  /** Порожньо — каталоги цієї книжки не знають. */
  title: string;
  author: string;
  language: string;
  cover: boolean;
  /** Українську назву записано латинкою. */
  latin: boolean;
}

export interface BookOffer {
  transaction_id: string;
  name: string;
  price: number;
  currency: string;
  date: number;
}

export interface ReadingGoal {
  user_id: string;
  books: number;
  from_date: string;
  to_date: string;
  amount: number;
  currency: string;
  read: number;
  reward: "" | "waiting" | "given" | "declined";
  answer?: string;
}

/** null — сервер ще старий і бібліотеки не має. */
async function known<T>(path: string, params?: Record<string, string>): Promise<T | null> {
  try {
    const { data } = await api.get<T>(path, { params });
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export const getBooksApi = () => known<Book[]>("/books");
export const getReadingGoalsApi = () => known<ReadingGoal[]>("/reading-goals");
export const getBookOffersApi = (transactionId: string) => known<BookOffer[]>("/book-offers", { transaction_id: transactionId });
export const getBookInfoApi = async (isbn: string) => (await api.get<BookInfo>(`/book-info/${isbn}`)).data;

export const saveBookApi = async (book: BookInput, id?: string) =>
  (id ? await api.put<Book>(`/books/${id}`, book) : await api.post<Book>("/books", book)).data;
export const deleteBookApi = (id: string) => api.delete(`/books/${id}`);
export const removeBookPhotoApi = (id: string) => api.delete(`/books/${id}/photo`);
export const saveBookPhotoApi = (id: string, file: File) => {
  const form = new FormData();
  form.append("file", file);
  return api.post(`/books/${id}/photo`, form, { headers: { "Content-Type": "multipart/form-data" } });
};

/** Порожній статус прибирає позначку. */
export const saveReadingApi = (id: string, reading: { status: ReadingStatus | ""; rating?: number; note?: string; done_at?: string }) => api.put(`/books/${id}/reading`, reading);
export const lendBookApi = (id: string, loan: { counterparty_id: string; due_at: string }) => api.post(`/books/${id}/loan`, loan);
export const returnBookApi = (id: string) => api.delete(`/books/${id}/loan`);

export const saveReadingGoalApi = (userId: string, goal: { books: number; to_date: string; amount: number }) => api.put(`/reading-goals/${userId}`, goal);
export const deleteReadingGoalApi = (userId: string) => api.delete(`/reading-goals/${userId}`);
