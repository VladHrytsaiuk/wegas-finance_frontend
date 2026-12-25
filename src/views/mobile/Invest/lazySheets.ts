import type { ComponentProps } from "react";

import { lazyPage } from "../../../utils/lazyPage";
import type { OperationSheet } from "./OperationSheet";
import type { UploadSheet } from "./UploadSheet";

// Кнопка «+» є на кожному екрані, а форма операції велика: файл вантажимо, лише
// коли людина справді її відкрила.
export const InvestAdd = lazyPage<ComponentProps<typeof OperationSheet>>(() => import("./OperationSheet").then((m) => ({ default: m.OperationSheet })));
export const InvestUpload = lazyPage<ComponentProps<typeof UploadSheet>>(() => import("./UploadSheet").then((m) => ({ default: m.UploadSheet })));
