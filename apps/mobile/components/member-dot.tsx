import { View } from "react-native";
import { DEFAULT_MEMBER_COLOR, memberDotColor } from "@home-cms/shared";
import { useTheme } from "@/components/theme-provider";

/** The dot that says whose something is. */
export function MemberDot({ color }: { color: string | null | undefined }) {
  const { mode } = useTheme();
  return (
    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: memberDotColor(color ?? DEFAULT_MEMBER_COLOR, mode) }} />
  );
}
