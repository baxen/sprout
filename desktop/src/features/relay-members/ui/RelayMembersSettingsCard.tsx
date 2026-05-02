import { Crown, Shield, UserPlus, UsersRound, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import {
  useAddRelayMemberMutation,
  useChangeRelayMemberRoleMutation,
  useMyRelayMembershipQuery,
  useRelayMembersQuery,
  useRemoveRelayMemberMutation,
} from "@/features/relay-members/hooks";
import { useUsersBatchQuery } from "@/features/profile/hooks";
import type { RelayMember, RelayRole } from "@/shared/api/tauriRelayMembers";
import { normalizePubkey } from "@/shared/lib/pubkey";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

function normalizeRelayPubkeyInput(value: string): string {
  const trimmed = value.trim();
  const withoutPrefix = trimmed.toLowerCase().startsWith("nostr:")
    ? trimmed.slice("nostr:".length)
    : trimmed;
  return normalizePubkey(withoutPrefix);
}

function isValidHexPubkey(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}

function formatDisplayName(member: RelayMember, displayName?: string | null) {
  return (
    displayName?.trim() ||
    `${member.pubkey.slice(0, 10)}…${member.pubkey.slice(-6)}`
  );
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function roleBadgeClass(role: RelayRole): string {
  switch (role) {
    case "owner":
      return "bg-amber-500/10 text-amber-500";
    case "admin":
      return "bg-blue-500/10 text-blue-500";
    case "member":
      return "bg-muted text-muted-foreground";
  }
}

function RoleBadge({ role }: { role: RelayRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${roleBadgeClass(role)}`}
    >
      {role}
    </span>
  );
}

function RelayMemberRow({
  currentRole,
  currentPubkey,
  displayName,
  member,
}: {
  currentRole: RelayRole;
  currentPubkey?: string;
  displayName?: string | null;
  member: RelayMember;
}) {
  const removeMutation = useRemoveRelayMemberMutation();
  const changeRoleMutation = useChangeRelayMemberRoleMutation();
  const isSelf = currentPubkey
    ? normalizePubkey(currentPubkey) === normalizePubkey(member.pubkey)
    : false;
  const isBusy = removeMutation.isPending || changeRoleMutation.isPending;
  const canRemove =
    !isSelf &&
    member.role !== "owner" &&
    (currentRole === "owner" || member.role === "member");
  const canPromote = currentRole === "owner" && member.role === "member";
  const canDemote = currentRole === "owner" && member.role === "admin";

  async function mutateWithToast(
    action: () => Promise<unknown>,
    success: string,
  ) {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Relay membership update failed",
      );
    }
  }

  return (
    <div
      className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-background/60 px-3 py-2.5"
      data-testid={`relay-member-row-${member.pubkey}`}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {member.role === "owner" ? (
            <Crown className="h-3.5 w-3.5 text-amber-500" />
          ) : null}
          {member.role === "admin" ? (
            <Shield className="h-3.5 w-3.5 text-blue-500" />
          ) : null}
          <span className="truncate text-sm font-medium">
            {formatDisplayName(member, displayName)}
          </span>
          {isSelf ? (
            <span className="text-xs text-muted-foreground">you</span>
          ) : null}
          <RoleBadge role={member.role} />
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          {member.pubkey}
        </p>
        <p className="text-xs text-muted-foreground">
          Added {formatDate(member.createdAt)}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-1">
        {canPromote ? (
          <Button
            disabled={isBusy}
            onClick={() =>
              void mutateWithToast(
                () =>
                  changeRoleMutation.mutateAsync({
                    pubkey: member.pubkey,
                    role: "admin",
                  }),
                "Promoted relay admin",
              )
            }
            size="sm"
            variant="outline"
          >
            Make admin
          </Button>
        ) : null}
        {canDemote ? (
          <Button
            disabled={isBusy}
            onClick={() =>
              void mutateWithToast(
                () =>
                  changeRoleMutation.mutateAsync({
                    pubkey: member.pubkey,
                    role: "member",
                  }),
                "Demoted to relay member",
              )
            }
            size="sm"
            variant="outline"
          >
            Demote
          </Button>
        ) : null}
        {canRemove ? (
          <Button
            disabled={isBusy}
            onClick={() =>
              void mutateWithToast(
                () => removeMutation.mutateAsync(member.pubkey),
                "Removed relay member",
              )
            }
            size="sm"
            variant="ghost"
          >
            <X className="h-3.5 w-3.5" />
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function RelayMembersSettingsCard({
  currentPubkey,
}: {
  currentPubkey?: string;
}) {
  const myMembershipQuery = useMyRelayMembershipQuery();
  const currentRole = myMembershipQuery.data?.role ?? null;
  const canManageRelay = currentRole === "owner" || currentRole === "admin";
  const membersQuery = useRelayMembersQuery(canManageRelay);
  const members = membersQuery.data ?? [];
  const profilesQuery = useUsersBatchQuery(
    members.map((member) => member.pubkey),
    {
      enabled: canManageRelay && members.length > 0,
    },
  );
  const addMutation = useAddRelayMemberMutation();
  const [pubkeyInput, setPubkeyInput] = React.useState("");
  const [role, setRole] = React.useState<Exclude<RelayRole, "owner">>("member");

  if (myMembershipQuery.isLoading) {
    return (
      <section className="min-w-0" data-testid="settings-relay-members">
        <p className="text-sm text-muted-foreground">
          Checking relay permissions…
        </p>
      </section>
    );
  }

  if (!canManageRelay || !currentRole) {
    return null;
  }

  const normalizedInput = normalizeRelayPubkeyInput(pubkeyInput);
  const canGrantAdmin = currentRole === "owner";
  const canAdd =
    isValidHexPubkey(normalizedInput) &&
    !addMutation.isPending &&
    (role === "member" || canGrantAdmin);

  async function handleAddMember(event: React.FormEvent) {
    event.preventDefault();
    if (!canAdd) return;
    try {
      await addMutation.mutateAsync({ pubkey: normalizedInput, role });
      toast.success(
        role === "admin" ? "Added relay admin" : "Added relay member",
      );
      setPubkeyInput("");
      setRole("member");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add relay member",
      );
    }
  }

  return (
    <section className="min-w-0 space-y-4" data-testid="settings-relay-members">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <UsersRound className="h-4 w-4 text-primary" />
          Relay Access
        </h2>
        <p className="text-sm text-muted-foreground">
          Manage who can connect to this relay. Owners can invite admins or
          members; admins can invite members.
        </p>
      </div>

      <form
        className="rounded-lg border border-border/70 bg-background/70 p-3"
        onSubmit={handleAddMember}
      >
        <label
          className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          htmlFor="relay-member-pubkey"
        >
          Invite by pubkey
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            id="relay-member-pubkey"
            onChange={(event) => setPubkeyInput(event.target.value)}
            placeholder="64-char hex pubkey"
            value={pubkeyInput}
          />
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            disabled={!canGrantAdmin}
            onChange={(event) =>
              setRole(event.target.value as Exclude<RelayRole, "owner">)
            }
            value={role}
          >
            <option value="member">Member</option>
            {canGrantAdmin ? <option value="admin">Admin</option> : null}
          </select>
          <Button disabled={!canAdd} type="submit">
            <UserPlus className="h-4 w-4" />
            Invite
          </Button>
        </div>
        {pubkeyInput.trim().length > 0 && !isValidHexPubkey(normalizedInput) ? (
          <p className="mt-2 text-xs text-destructive">
            Enter a 64-character hex pubkey.
          </p>
        ) : null}
      </form>

      {membersQuery.error instanceof Error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {membersQuery.error.message}
        </p>
      ) : null}

      <div className="space-y-2">
        {membersQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">
            Loading relay members…
          </p>
        ) : null}
        {members.map((member) => (
          <RelayMemberRow
            currentPubkey={currentPubkey}
            currentRole={currentRole}
            displayName={
              profilesQuery.data?.profiles[normalizePubkey(member.pubkey)]
                ?.displayName
            }
            key={member.pubkey}
            member={member}
          />
        ))}
      </div>
    </section>
  );
}
