import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addRelayMember,
  changeRelayMemberRole,
  getMyRelayMembership,
  getRelayMembers,
  removeRelayMember,
} from "@/shared/api/tauriRelayMembers";
import type { RelayMember, RelayRole } from "@/shared/api/tauriRelayMembers";

export const relayMembersQueryKey = ["relay-members"] as const;
export const myRelayMembershipQueryKey = ["relay-members", "me"] as const;

export function useMyRelayMembershipQuery() {
  return useQuery<RelayMember | null>({
    queryKey: myRelayMembershipQueryKey,
    queryFn: getMyRelayMembership,
    retry: false,
    staleTime: 30_000,
  });
}

export function useRelayMembersQuery(enabled: boolean) {
  return useQuery<RelayMember[]>({
    enabled,
    queryKey: relayMembersQueryKey,
    queryFn: getRelayMembers,
    staleTime: 15_000,
  });
}

export function useAddRelayMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pubkey,
      role,
    }: {
      pubkey: string;
      role: Exclude<RelayRole, "owner">;
    }) => addRelayMember(pubkey, role),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: relayMembersQueryKey }),
        queryClient.invalidateQueries({ queryKey: myRelayMembershipQueryKey }),
      ]);
    },
  });
}

export function useRemoveRelayMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeRelayMember,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: relayMembersQueryKey }),
        queryClient.invalidateQueries({ queryKey: myRelayMembershipQueryKey }),
      ]);
    },
  });
}

export function useChangeRelayMemberRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pubkey,
      role,
    }: {
      pubkey: string;
      role: Exclude<RelayRole, "owner">;
    }) => changeRelayMemberRole(pubkey, role),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: relayMembersQueryKey }),
        queryClient.invalidateQueries({ queryKey: myRelayMembershipQueryKey }),
      ]);
    },
  });
}
