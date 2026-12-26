import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useUserRole } from "../../../hooks/useUserRole";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { getAccountsApi } from "../../../services/apiAccounts";
import { sellAsset } from "../../../services/apiAssets";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getUsersApi } from "../../../services/apiUsers";
import type { Asset, Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { AccountPicker, CategoryPicker } from "../AddSheet/Pickers";
import { fromDateInput, SALE_KEYS, valueNow } from "./assets";

// Продаж активу: за скільки, коли і куди прийшли гроші.

const ErrorText = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--m-danger);
`;

const digits = (value: string) => value.replace(/[^\d.,\s]/g, "");

export function SellSheet({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { user } = useUserRole();
  const { convert } = useExchangeRates();
  const { data: allAccounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: allCategories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });

  const [price, setPrice] = useState(moneyInput(Math.round(valueNow(asset) / 100) * 100));
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [withIncome, setWithIncome] = useState(true);
  const [pickedAccount, setPickedAccount] = useState("");
  const [pickedCategory, setPickedCategory] = useState("");
  const [received, setReceived] = useState<string | null>(null);
  const [picker, setPicker] = useState<"account" | "category" | null>(null);
  const [tried, setTried] = useState(false);

  // Картку з банком не чіпаємо: надходження туди прийде з виписки само.
  const accounts = useMemo(
    () => allAccounts.filter((a) => !a.is_group && !a.is_archived && !a.is_synced),
    [allAccounts],
  );
  const categories = useMemo(() => (allCategories as Category[]).filter((c) => c.type === "income"), [allCategories]);
  const own = accounts.filter((a) => a.user_id === user?.id);
  const account =
    accounts.find((a) => a.id === pickedAccount) ??
    own.find((a) => a.currency === asset.currency) ??
    accounts.find((a) => a.currency === asset.currency) ??
    own[0] ??
    accounts[0];
  const categoryId = pickedCategory || (categories.find((c) => /продаж/i.test(c.name))?.id ?? "");

  const minor = parseMinor(price);
  const record = withIncome && !!account;
  const otherCurrency = record && account.currency !== asset.currency;
  const converted = otherCurrency ? convert(minor, asset.currency, account.currency) : undefined;
  const receivedText = received ?? (converted ? moneyInput(Math.round(converted / 100) * 100) : "");

  const problem =
    price.trim() === "" || (record && minor <= 0)
      ? "Вкажіть, за скільки продали"
      : !date
        ? "Вкажіть дату продажу"
        : record && !categoryId
          ? "Оберіть категорію доходу"
          : otherCurrency && parseMinor(receivedText) <= 0
            ? "Вкажіть, скільки прийшло на рахунок"
            : "";

  const sell = useMutation({
    mutationFn: () =>
      sellAsset(asset.id, {
        price: minor,
        date: fromDateInput(date),
        ...(record && { account_id: account.id, category_id: categoryId }),
        ...(otherCurrency && { amount: parseMinor(receivedText) }),
      }),
    onSuccess: async () => {
      await Promise.all(SALE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(record ? "Продаж записано як дохід" : "Позначено як продане");
      onClose();
    },
    onError: (error) => {
      const text = (isAxiosError(error) && error.response?.data?.error) || "";
      toast.error(/[а-яіїєґ]/i.test(text) ? text : "Не вдалося записати продаж");
    },
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Продаж"
      footer={
        <PrimaryButton
          type="button"
          disabled={sell.isPending}
          onClick={() => {
            setTried(true);
            if (!problem) sell.mutate();
            else if (record && minor > 0 && date && !categoryId) setPicker("category");
            else document.getElementById(!date ? "sale-date" : minor > 0 ? "sale-received" : "sale-price")?.focus();
          }}
        >
          {sell.isPending ? "Збереження…" : "Записати продаж"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row
          title="Продали за"
          trailing={
            <RowInput
              type="text"
              inputMode="decimal"
              id="sale-price"
              aria-label="Продали за"
              placeholder={formatMoney(0, asset.currency, language, false)}
              value={price}
              onChange={(e) => setPrice(digits(e.target.value))}
            />
          }
        />
        <Row
          title="Дата"
          trailing={<RowInput id="sale-date" type="date" aria-label="Дата продажу" value={date} onChange={(e) => setDate(e.target.value)} />}
        />
      </Group>

      {accounts.length > 0 && (
        <div>
          <Group>
            <Row
              title="Записати як дохід"
              trailing={<Switch label="Записати як дохід" checked={withIncome} onChange={setWithIncome} />}
            />
            {record && (
              <>
                <Row onClick={() => setPicker("account")} title="Рахунок" trailing={<AccountValue account={account} />} chevron />
                {otherCurrency && (
                  <Row
                    title={`Прийшло, ${account.currency}`}
                    trailing={
                      <RowInput
                        type="text"
                        inputMode="decimal"
                        id="sale-received"
                        aria-label="Прийшло на рахунок"
                        placeholder="0,00"
                        value={receivedText}
                        onChange={(e) => setReceived(digits(e.target.value))}
                      />
                    }
                  />
                )}
                <Row
                  onClick={() => setPicker("category")}
                  title="Категорія"
                  trailing={<Meta>{categoryId ? categoryLabel(categories, categoryId) : "Обрати"}</Meta>}
                  chevron
                />
              </>
            )}
          </Group>
          <Footnote>
            {withIncome
              ? "Гроші зʼявляться на рахунку й у доходах. Якщо вони прийшли на картку, яку читає банк, вимкніть: операція завантажиться сама."
              : "Рахунки не зміняться: актив лише перейде до проданих."}
          </Footnote>
        </div>
      )}
      {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}

      <AccountPicker
        open={picker === "account"}
        onOpenChange={(open) => !open && setPicker(null)}
        title="Куди прийшли гроші"
        accounts={accounts}
        users={users}
        currentUserId={user?.id}
        value={account?.id ?? ""}
        onSelect={(id) => {
          setPickedAccount(id);
          setReceived(null);
        }}
        language={language}
      />
      <CategoryPicker
        open={picker === "category"}
        onOpenChange={(open) => !open && setPicker(null)}
        categories={categories}
        value={categoryId}
        onSelect={setPickedCategory}
      />
    </Sheet>
  );
}
