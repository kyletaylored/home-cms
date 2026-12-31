import { useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FamilyMember, Poll } from "@home-cms/shared";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { ErrorMessage } from "@/components/error-message";
import { MemberDot } from "@/components/member-dot";
import { useTheme } from "@/components/theme-provider";
import { apiClient, ApiOfflineError } from "@/lib/api/client";

// The server's own text isn't written for people, so each case is worded here.
const REFUSED: Record<string, string> = {
  CONFLICT: "This poll has ended.",
  NOT_FOUND: "This poll isn't there any more.",
};

function endTime(iso: string, timeZone: string | undefined): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}

/** A poll's question, choices and voters. A grown-up can also vote for someone else, by tapping their name first. */
export function PollCard({
  poll,
  members,
  ownId,
  timeZone,
  kids = false,
  onChange,
  onStale,
  actions,
  winnerAction,
}: {
  poll: Poll;
  members: FamilyMember[];
  ownId: string | null;
  timeZone: string | undefined;
  /** Bigger, and only for their own vote. */
  kids?: boolean;
  onChange: (poll: Poll) => void;
  /** Gets the polls again: this one has ended or changed on another device. */
  onStale: () => void;
  /** Buttons for managers. */
  actions?: ReactNode;
  /** A button for managers under each winning choice. */
  winnerAction?: (option: Poll["options"][number]) => ReactNode;
}) {
  const { colors } = useTheme();
  const own = poll.voters.some((voter) => voter.memberId === ownId) ? ownId : null;
  const [picked, setPicked] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);

  const voterId = picked ?? own;
  const nameOf = (id: string) => members.find((member) => member.id === id)?.name ?? "Someone";
  const colorOf = (id: string) => members.find((member) => member.id === id)?.avatarColor;
  const votedCount = poll.voters.filter((voter) => voter.voted).length;
  const target = kids ? 56 : 44;
  const text = kids ? "text-lg" : "text-base";
  const note = kids ? "text-base text-muted-foreground" : "text-sm text-muted-foreground";

  async function vote(optionId: string) {
    if (!voterId || sending.current) return;
    sending.current = true;
    setSaving(true);
    setError(null);
    setSaved(null);
    let lost = false;
    const res = await apiClient
      .put("/polls/{id}/vote", { path: { id: poll.id }, body: { memberId: voterId, optionId } })
      .catch((e) => {
        lost = e instanceof ApiOfflineError && e.reason !== "unreachable";
        return null;
      });
    sending.current = false;
    setSaving(false);
    if (!res?.data) {
      setError(
        lost
          ? "The server didn't answer, so the vote may not be saved. Vote again to be sure."
          : (REFUSED[res?.error?.code ?? ""] ?? "The vote couldn't be saved. Try again."),
      );
      if (lost || res?.error) onStale();
      return;
    }
    setSaved(voterId === own ? "Your vote is saved." : `${nameOf(voterId)}'s vote is saved.`);
    setPicked(null); // the next person taps their own name
    onChange(res.data);
  }

  const status = !poll.open ? "Ended" : poll.closesAt ? `Ends ${endTime(poll.closesAt, timeZone)}` : "Open until someone ends it";

  function hint() {
    if (voterId && voterId !== own) return `${nameOf(voterId)}, tap your choice.`;
    if (own) return poll.myOptionId ? "You can change your vote until the poll ends." : "Tap your choice.";
    return kids ? "This poll is for someone else." : "Tap a name, then their choice.";
  }

  const winners = poll.options.filter((option) => option.won).length;
  return (
    <View className="gap-3 rounded-lg bg-card p-4">
      <View className="gap-1">
        <Text accessibilityRole="header" className={`${kids ? "text-xl" : "text-lg"} font-bold text-foreground`}>
          {poll.question}
        </Text>
        <Text className={note}>
          {status}, {votedCount} of {poll.voters.length} voted
        </Text>
      </View>

      {poll.open && (
        <View className="flex-row flex-wrap gap-2">
          {poll.voters.map(({ memberId, voted }) => {
            const selected = !kids && memberId === voterId;
            const label = (
              <>
                <MemberDot color={colorOf(memberId)} />
                <Text className={selected ? "font-medium text-primary-text" : "text-foreground"}>{nameOf(memberId)}</Text>
                {voted && <Ionicons name="checkmark" size={16} color={selected ? colors.primaryText : colors.mutedForeground} />}
              </>
            );
            const spoken = `${nameOf(memberId)}${voted ? ", has voted" : ""}`;
            return kids ? (
              <View key={memberId} accessible accessibilityLabel={spoken} className="flex-row items-center gap-2 pr-2">
                {label}
              </View>
            ) : (
              <Pressable
                key={memberId}
                onPress={() => {
                  setSaved(null);
                  setPicked(memberId);
                }}
                disabled={saving}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: saving }}
                accessibilityLabel={spoken}
                className={`flex-row items-center gap-2 rounded-md border px-3 ${selected ? "border-primary bg-primary-light" : "border-border bg-card"}`}
                style={{ minHeight: target }}
              >
                {label}
              </Pressable>
            );
          })}
        </View>
      )}

      <View className="gap-2">
        {poll.options.map((option) => {
          if (!poll.open) {
            const votes = option.votes ?? 0;
            return (
              <View key={option.id} className="gap-1.5">
                <View accessible className="flex-row items-baseline justify-between gap-3">
                  <Text className={`flex-1 ${text} text-foreground ${option.won ? "font-medium" : ""}`}>
                    {option.label}
                    {option.won && <Text className="text-primary-text">{winners > 1 ? " · Tie" : " · Winner"}</Text>}
                  </Text>
                  <Text className={note}>
                    {votes} {votes === 1 ? "vote" : "votes"}
                  </Text>
                </View>
                <View className="h-1.5 overflow-hidden rounded-full bg-secondary">
                  <View
                    className={`h-full rounded-full ${option.won ? "bg-primary" : "bg-muted-foreground"}`}
                    style={{ width: `${votedCount ? (votes / votedCount) * 100 : 0}%` }}
                  />
                </View>
                {option.won && <AvoidanceFlagList flags={option.avoidanceFlags} large={kids} />}
                {option.won && winnerAction?.(option)}
              </View>
            );
          }
          const mine = voterId !== null && voterId === own && poll.myOptionId === option.id;
          const disabled = !voterId || saving;
          return (
            <View key={option.id} className="gap-1.5">
              <Pressable
                onPress={() => vote(option.id)}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ checked: mine, disabled }}
                accessibilityLabel={option.label}
                className={`flex-row items-center justify-between gap-3 rounded-md border px-4 py-2 ${
                  mine ? "border-primary bg-primary-light" : "border-input bg-card"
                } ${disabled ? "opacity-50" : ""}`}
                style={{ minHeight: target }}
              >
                <Text className={`flex-1 ${text} ${mine ? "font-medium text-primary-text" : "text-foreground"}`}>{option.label}</Text>
                {mine && <Ionicons name="checkmark" size={20} color={colors.primaryText} />}
              </Pressable>
              <AvoidanceFlagList flags={option.avoidanceFlags} large={kids} />
            </View>
          );
        })}
      </View>

      {poll.open && <Text className={note}>{hint()}</Text>}
      {poll.open && saved && (
        <Text className={`${text} text-primary-text`} accessibilityLiveRegion="polite">
          {saved}
        </Text>
      )}
      <ErrorMessage>{error}</ErrorMessage>
      {actions}
    </View>
  );
}
