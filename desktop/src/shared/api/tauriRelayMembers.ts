import { invokeTauri } from "@/shared/api/tauri";

export type RelayRole = "owner" | "admin" | "member";

export type RelayMember = {
  pubkey: string;
  role: RelayRole;
  addedBy: string | null;
  createdAt: string;
};

type RawRelayMember = {
  pubkey: string;
  role: RelayRole;
  added_by: string | null;
  created_at: string;
};

function fromRawRelayMember(member: RawRelayMember): RelayMember {
  return {
    pubkey: member.pubkey,
    role: member.role,
    addedBy: member.added_by,
    createdAt: member.created_at,
  };
}

export async function getMyRelayMembership(): Promise<RelayMember | null> {
  const member = await invokeTauri<RawRelayMember | null>(
    "get_my_relay_membership",
  );
  return member ? fromRawRelayMember(member) : null;
}

export async function getRelayMembers(): Promise<RelayMember[]> {
  const members = await invokeTauri<RawRelayMember[]>("get_relay_members");
  return members.map(fromRawRelayMember);
}

export async function addRelayMember(
  pubkey: string,
  role: Exclude<RelayRole, "owner">,
): Promise<void> {
  await invokeTauri("add_relay_member", { pubkey, role });
}

export async function removeRelayMember(pubkey: string): Promise<void> {
  await invokeTauri("remove_relay_member", { pubkey });
}

export async function changeRelayMemberRole(
  pubkey: string,
  role: Exclude<RelayRole, "owner">,
): Promise<void> {
  await invokeTauri("change_relay_member_role", { pubkey, role });
}
