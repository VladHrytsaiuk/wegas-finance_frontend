import type {
  CredentialCreationOptionsJSON,
  CredentialRequestOptionsJSON,
  PublicKeyCredentialWithAssertionJSON,
  PublicKeyCredentialWithAttestationJSON,
} from "@github/webauthn-json";

import api from "./Axios";
import type { AuthResponse } from "./apiAuth";

export interface Passkey {
  id: string;
  /** «Safari, iPhone» — звідки ключ увімкнули. */
  device: string;
  /** Ключ у звʼязці iCloud чи Google: той самий на всіх пристроях людини. */
  synced: boolean;
  created_at: number;
  last_used_at: number;
}

export interface Ceremony<T> {
  options: T;
  session_id: string;
}

export const getPasskeysApi = async () => (await api.get<Passkey[]>("/users/passkeys")).data;
export const removePasskeyApi = async (id: string) => {
  await api.delete(`/users/passkeys/${id}`);
};

export const beginPasskeyApi = async () =>
  (await api.post<Ceremony<CredentialCreationOptionsJSON>>("/webauthn/register/options")).data;
export const finishPasskeyApi = async (session_id: string, response: PublicKeyCredentialWithAttestationJSON) =>
  (await api.post<Passkey>("/webauthn/register/verify", { session_id, response })).data;

export const beginPasskeySignInApi = async () =>
  (await api.post<Ceremony<CredentialRequestOptionsJSON>>("/webauthn/login/options")).data;
export const finishPasskeySignInApi = async (session_id: string, response: PublicKeyCredentialWithAssertionJSON) =>
  (await api.post<AuthResponse>("/webauthn/login/verify", { session_id, response })).data;
