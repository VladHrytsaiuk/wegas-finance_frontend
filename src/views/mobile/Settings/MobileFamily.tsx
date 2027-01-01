import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineArrowRightOnRectangle, HiOutlineLink, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { useWebSocketAuth } from "../../../hooks/useWebSocketAuth";
import { getUsersApi, leaveFamilyApi, type UserProfile } from "../../../services/apiUsers";
import { clearSavedQueries } from "../../../offline/savedQueries";
import { AvatarFace } from "../../../mobile/ui/Avatar";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavButton } from "../../../mobile/ui/NavBar";
import { Tile } from "../../../mobile/ui/Tile";
import { ChoresSection } from "../Child/ChoresSection";
import { PocketSection } from "../Child/PocketSection";
import { InviteSheet } from "./InviteSheet";
import { JoinSheet } from "./JoinSheet";
import { MemberSheet } from "./MemberSheet";
import { SettingsScreen } from "./SettingsScreen";
import { deletionDay, errorText, roleOf } from "./family";
import { Empty } from "../../../mobile/ui/Empty";

// Родина: учасники з ролями; адмін додає (вручну чи за кодом), змінює й вилучає.

const Avatar = styled.span<{ $color: string }>`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 17px;
  font-weight: 600;
  color: ${(p) => p.$color};
  background: ${(p) => p.$color}24;
`;

export default function MobileFamily() {
  usePageTitle("Родина");
  const queryClient = useQueryClient();
  const { user: me, canManageTeam } = useUserRole();
  const [addChoice, setAddChoice] = useState(false);
  const [adding, setAdding] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const members = Array.isArray(data) ? data : [];

  const leave = useMutation({
    mutationFn: leaveFamilyApi,
    onSuccess: () => {
      // Збережене на пристрої — дані старої родини.
      clearSavedQueries();
      window.location.assign("/");
    },
    onError: (err) => toast.error(errorText(err, "Не вдалося вийти з родини")),
  });

  // Хтось приєднався за кодом — оновлюємо список і закриваємо код.
  const onMessage = useCallback(
    (msg: { type?: string }) => {
      if (msg.type === "member_joined") {
        toast.success("Новий учасник приєднався!");
        queryClient.invalidateQueries({ queryKey: ["users"] });
        setInviting(false);
      }
    },
    [queryClient],
  );
  useWebSocketAuth(onMessage);

  return (
    <SettingsScreen
      title="Родина"
      trailing={
        canManageTeam ? (
          <NavButton type="button" aria-label="Додати учасника" onClick={() => setAddChoice(true)}>
            <HiPlus size={24} />
          </NavButton>
        ) : undefined
      }
    >
      {isLoading ? (
        <ScreenState loading />
      ) : members.length === 0 ? (
        <Empty pose="rodyna" title="Родина порожня" />
      ) : (
        <Section caption={`Учасники · ${members.length}`}>
          <Group>
            {members.map((member) => {
              const role = roleOf(member.role_id);
              const self = member.id === me?.id;
              return (
                <Row
                  key={member.id}
                  onClick={canManageTeam ? () => setEditing(member) : undefined}
                  leading={
                    <Avatar $color={role.color} aria-hidden="true">
                      <AvatarFace person={member} />
                    </Avatar>
                  }
                  title={self ? `${member.name} (ви)` : member.name}
                  subtitle={member.delete_at ? `Акаунт буде видалено ${deletionDay(member.delete_at)}` : member.email}
                  trailing={<Meta>{role.label}</Meta>}
                  chevron={canManageTeam}
                />
              );
            })}
          </Group>
        </Section>
      )}

      {me && me.role_id !== "child" && (
        <>
          <PocketSection members={members} />
          <ChoresSection members={members} />
        </>
      )}

      <Group>
        <Row
          onClick={() => setJoining(true)}
          leading={<Tile icon={<HiOutlineLink size={18} />} tint="gray" size={30} />}
          title="Приєднатися до родини за кодом"
          chevron
        />
        {members.length > 1 && me?.role_id !== "child" && (
          <Row
            onClick={leave.isPending ? undefined : () => setLeaving(true)}
            leading={<Tile icon={<HiOutlineArrowRightOnRectangle size={18} />} tint="gray" size={30} />}
            title={<span style={{ color: "var(--m-danger)" }}>Вийти з родини</span>}
            trailing={leave.isPending ? <Meta>…</Meta> : undefined}
          />
        )}
      </Group>

      <ConfirmSheet
        open={addChoice}
        onOpenChange={setAddChoice}
        message="Додати учасника"
        actions={[
          { label: "Запросити за кодом", onSelect: () => setInviting(true) },
          { label: "Створити вручну", onSelect: () => setAdding(true) },
        ]}
      />
      <ConfirmSheet
        open={leaving}
        onOpenChange={setLeaving}
        message="Вийти з родини? Ваші рахунки з усіма операціями, особисті ліміти, цілі, активи й чеки перейдуть із вами. Сімейні ліміти й чужі рахунки лишаться родині."
        actions={[{ label: "Вийти", destructive: true, onSelect: () => leave.mutate() }]}
      />
      {adding && <MemberSheet open={adding} onOpenChange={(open) => !open && setAdding(false)} />}
      {editing && (
        <MemberSheet
          key={editing.id}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          member={editing}
          isSelf={editing.id === me?.id}
        />
      )}
      {inviting && <InviteSheet open={inviting} onOpenChange={(open) => !open && setInviting(false)} familyId={me?.family_id} />}
      {joining && <JoinSheet open={joining} onOpenChange={(open) => !open && setJoining(false)} />}
    </SettingsScreen>
  );
}
