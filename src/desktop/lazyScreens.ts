import type { ComponentProps } from "react";

import { lazyPage } from "../utils/lazyPage";
import type { DesktopOverview as Screen } from "./DesktopOverview";

/** Огляд ПК малює графік; телефону ця бібліотека на першому екрані не потрібна. */
export const DesktopOverview = lazyPage<ComponentProps<typeof Screen>>(() =>
  import("./DesktopOverview").then((module) => ({ default: module.DesktopOverview })),
);

/** Один на всі місця: сторінка на телефоні, панель і стрічка на ПК. */
export const Transaction = lazyPage(() => import("../views/mobile/Transaction/MobileTransaction"));
