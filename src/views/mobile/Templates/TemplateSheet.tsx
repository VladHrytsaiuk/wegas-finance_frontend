import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { TEMPLATE_KEYS } from "../../../hooks/useTemplates";
import { useUserRole } from "../../../hooks/useUserRole";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountValue, CounterpartyValue } from "../../../mobile/ui/PickedValue";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { createCounterpartyApi, getCounterpartiesApi } from "../../../services/apiCounterparties";
import { getTagsApi } from "../../../services/apiTags";
import { createTemplateApi, updateTemplateApi, type OperationTemplate, type TemplateInput } from "../../../services/apiTemplates";
import { getUsersApi } from "../../../services/apiUsers";
import type { Category } from "../../../types";
import { CounterpartyPicker } from "../AddSheet/CounterpartyPicker";
import { AccountPicker, CategoryPicker } from "../AddSheet/Pickers";
import { TagPicker } from "../AddSheet/TagPicker";
import { LEADS, leadLabel } from "../Reminders/reminders";
import { emptyTemplate, TEMPLATE_REPEATS, templateRepeatLabel } from "./templates";

// Шаблон операції: що записувати, а якщо платіж регулярний, то коли і чи самому.

const ErrorText = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--m-danger);
`;

const TYPES = [
  { value: "expense", label: "Витрата" },
  { value: "income", label: "Дохід" },
  { value: "transfer", label: "Переказ" },
];

type Picker = "category" | "merchant" | "account" | "target" | "tags" | "repeat" | "lead" | null;

interface Props {
  template?: OperationTemplate;
  /** Заготовка з операції. */
  initial?: TemplateInput;
  /** Відкрито з календаря платежів: там це «платіж», а не «шаблон». */
  asPayment?: boolean;
  onClose: () => void;
}

export function TemplateSheet({ template, initial, asPayment, onClose }: Props) {
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { user, role } = useUserRole();
  const [form, setForm] = useState<TemplateInput>(() => template ?? initial ?? emptyTemplate());
  const [amount, setAmount] = useState(form.amount > 0 ? moneyInput(form.amount) : "");
  const [picker, setPicker] = useState<Picker>(null);
  const [tried, setTried] = useState(false);
  const set = (change: Partial<TemplateInput>) => setForm((f) => ({ ...f, ...change }));

  const { data: allAccounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: allCategories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: tags = [] } = useQuery({ queryKey: ["tags"], queryFn: getTagsApi });

  const accounts = allAccounts.filter((a) => !a.is_group && !a.is_archived);
  const account = accounts.find((a) => a.id === form.account_id);
  const target = accounts.find((a) => a.id === form.target_account_id);
  const isTransfer = form.type === "transfer";
  const categories = (allCategories as Category[]).filter((c) => c.type === (form.type === "income" ? "income" : "expense"));
  const merchants = counterparties.filter((c) => !c.is_group && !c.is_archived);
  const merchant = merchants.find((m) => m.id === form.counterparty_id);
  const minor = parseMinor(amount);
  const regular = form.repeat !== "";

  // Чому записати самому не вийде; тоді лишається нагадування.
  const noAuto = [account, isTransfer ? target : undefined].some((a) => a?.is_synced)
    ? "Операції цього рахунку завантажує банк, тож платіж зʼявиться сам. Ми лише нагадаємо."
    : isTransfer && account && target && account.currency !== target.currency
      ? "Курс щоразу інший, тож переказ між валютами запишете самі."
      : "";
  const auto = regular && form.auto && !noAuto;

  const problem = !form.title.trim()
    ? "Вкажіть назву"
    : !account
      ? "Оберіть рахунок"
      : isTransfer && (!target || target.id === account.id)
        ? "Оберіть, куди переказувати"
        : !isTransfer && !form.category_id
          ? "Оберіть категорію"
          : regular && !form.next_date
            ? "Вкажіть дату наступного платежу"
            : auto && minor <= 0
              ? "Щоб записувати самому, вкажіть суму"
              : "";

  const save = useMutation({
    mutationFn: () => {
      const input: TemplateInput = {
        ...form,
        title: form.title.trim(),
        note: form.note.trim(),
        amount: minor,
        target_account_id: isTransfer ? form.target_account_id : "",
        category_id: isTransfer ? "" : form.category_id,
        counterparty_id: isTransfer ? "" : form.counterparty_id,
        auto,
      };
      return template ? updateTemplateApi(template.id, input) : createTemplateApi(input);
    },
    onSuccess: async () => {
      await Promise.all(TEMPLATE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(asPayment ? (template ? "Платіж змінено" : "Платіж додано") : template ? "Шаблон змінено" : "Шаблон збережено");
      onClose();
    },
    onError: (error) => {
      const text = (isAxiosError(error) && error.response?.data?.error) || "";
      toast.error(/[а-яіїєґ]/i.test(text) ? text : "Не вдалося зберегти");
    },
  });
  const createMerchant = useMutation({
    mutationFn: createCounterpartyApi,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["counterparties"] });
      set({ counterparty_id: created.id });
      setPicker(null);
    },
    onError: () => toast.error("Не вдалося додати контрагента"),
  });

  const submit = () => {
    setTried(true);
    if (!problem) save.mutate();
    else if (!form.title.trim()) document.getElementById("template-title")?.focus();
    else if (!account) setPicker("account");
    else if (isTransfer && !target) setPicker("target");
    else if (!isTransfer && !form.category_id) setPicker("category");
    else document.getElementById(regular && !form.next_date ? "template-date" : "template-amount")?.focus();
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={asPayment ? (template ? "Змінити платіж" : "Новий платіж") : template ? "Змінити шаблон" : "Новий шаблон"}
      footer={
        <PrimaryButton type="button" disabled={save.isPending} onClick={submit}>
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Segmented label="Тип операції" value={form.type} onChange={(type) => set({ type, category_id: "" })} options={TYPES} />
      <Group>
        <Row
          title={
            <RowInput
              id="template-title"
              $align="left"
              type="text"
              name="template-title"
              autoComplete="off"
              aria-label="Назва шаблону"
              placeholder="Назва, напр. Інтернет"
              value={form.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          }
        />
        <Row
          title={account ? `Сума, ${account.currency}` : "Сума"}
          trailing={
            <RowInput
              id="template-amount"
              type="text"
              name="template-amount"
              autoComplete="off"
              inputMode="decimal"
              aria-label="Сума шаблону"
              placeholder="Щоразу інша"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ""))}
            />
          }
        />
      </Group>
      <Group>
        {!isTransfer && (
          <Row onClick={() => setPicker("category")} title="Категорія" trailing={<Meta>{categoryLabel(categories, form.category_id) ?? "Обрати"}</Meta>} chevron />
        )}
        {!isTransfer && (
          <Row
            onClick={() => setPicker("merchant")}
            title={form.type === "income" ? "Від кого" : "Де"}
            trailing={<CounterpartyValue cp={merchant} />}
            chevron
          />
        )}
        <Row onClick={() => setPicker("account")} title={isTransfer ? "Звідки" : "Рахунок"} trailing={<AccountValue account={account} empty="Обрати" />} chevron />
        {isTransfer && <Row onClick={() => setPicker("target")} title="Куди" trailing={<AccountValue account={target} empty="Обрати" />} chevron />}
        <Row
          onClick={() => setPicker("tags")}
          title="Теги"
          trailing={
            <Meta>
              {(form.tag_ids ?? [])
                .map((id) => tags.find((t) => t.id === id)?.name)
                .filter(Boolean)
                .join(", ") || "Немає"}
            </Meta>
          }
          chevron
        />
        <Row
          title={<RowInput $align="left" type="text" name="template-note" autoComplete="off" aria-label="Нотатка" placeholder="Нотатка" value={form.note} onChange={(e) => set({ note: e.target.value })} />}
        />
      </Group>

      <Section caption="Регулярний платіж">
        <Group>
          <Row onClick={() => setPicker("repeat")} title="Повторювати" trailing={<Meta>{templateRepeatLabel(form.repeat)}</Meta>} chevron />
          {regular && (
            <Row
              title="Наступний"
              trailing={
                <RowInput id="template-date" type="date" aria-label="Наступний платіж" value={form.next_date} onChange={(e) => set({ next_date: e.target.value })} />
              }
            />
          )}
          {regular && !noAuto && (
            <Row title="Записувати самому" trailing={<Switch label="Записувати самому" checked={form.auto} onChange={(on) => set({ auto: on })} />} />
          )}
          {regular && !auto && <Row onClick={() => setPicker("lead")} title="Нагадати" trailing={<Meta>{leadLabel(form.lead_days)}</Meta>} chevron />}
          {role !== "child" && users.length > 1 && (
            <Row title="Для всієї сімʼї" subtitle="Побачать усі дорослі" trailing={<Switch label="Для всієї сімʼї" checked={form.family} onChange={(on) => set({ family: on })} />} />
          )}
        </Group>
        {regular && (
          <Footnote>
            {noAuto || (auto ? "Операція зʼявиться сама в день платежу, баланс рахунку зміниться." : "Нагадаємо, а записати можна одним дотиком.")}
          </Footnote>
        )}
      </Section>
      {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}

      <CategoryPicker
        open={picker === "category"}
        onOpenChange={(open) => !open && setPicker(null)}
        categories={categories}
        value={form.category_id}
        onSelect={(id) => set({ category_id: id })}
      />
      <CounterpartyPicker
        open={picker === "merchant"}
        onOpenChange={(open) => !open && setPicker(null)}
        title={form.type === "income" ? "Від кого" : "Де"}
        counterparties={merchants}
        usage={NO_USAGE}
        typeOrder={form.type === "income" ? ["other", "person", "shop"] : ["shop", "other", "person"]}
        value={form.counterparty_id}
        onSelect={(id) => set({ counterparty_id: id })}
        onClear={() => set({ counterparty_id: "" })}
        onCreate={(data) => createMerchant.mutate(data)}
        isCreating={createMerchant.isPending}
      />
      <AccountPicker
        open={picker === "account" || picker === "target"}
        onOpenChange={(open) => !open && setPicker(null)}
        title={picker === "target" ? "Куди" : isTransfer ? "Звідки" : "Рахунок"}
        accounts={picker === "target" ? accounts.filter((a) => a.id !== form.account_id) : accounts}
        users={users}
        currentUserId={user?.id}
        value={picker === "target" ? form.target_account_id : form.account_id}
        onSelect={(id) => set(picker === "target" ? { target_account_id: id } : { account_id: id })}
        language={language}
      />
      <TagPicker open={picker === "tags"} onOpenChange={(open) => !open && setPicker(null)} value={form.tag_ids ?? []} onChange={(ids) => set({ tag_ids: ids })} />
      <ConfirmSheet
        open={picker === "repeat"}
        onOpenChange={(open) => !open && setPicker(null)}
        message="Як часто платите"
        actions={TEMPLATE_REPEATS.map((r) => ({
          label: r.value === form.repeat ? `✓ ${r.label}` : r.label,
          onSelect: () => set({ repeat: r.value, next_date: r.value ? form.next_date || format(new Date(), "yyyy-MM-dd") : "" }),
        }))}
      />
      <ConfirmSheet
        open={picker === "lead"}
        onOpenChange={(open) => !open && setPicker(null)}
        message="Коли нагадати"
        actions={LEADS.map((l) => ({ label: l.value === form.lead_days ? `✓ ${l.label}` : l.label, onSelect: () => set({ lead_days: l.value }) }))}
      />
    </Sheet>
  );
}

const NO_USAGE = new Map<string, number>();
