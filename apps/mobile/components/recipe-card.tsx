import { memo } from "react";
import { Pressable, View, Text, Image } from "react-native";
import type { Recipe, AvoidanceFlag } from "@home-cms/shared";
import { ComplexityBadge } from "./complexity-badge";
import { AvoidanceFlagList } from "./avoidance-flag";
import { useImageUrl } from "@/lib/hooks/use-image-url";

export interface RecipeCardProps {
  recipe: Recipe;
  avoidanceFlags?: AvoidanceFlag[];
  size: "compact" | "card" | "featured";
  onPress?: () => void;
}

function RecipeCardBase({ recipe, avoidanceFlags, size, onPress }: RecipeCardProps) {
  const flags = avoidanceFlags ?? recipe.avoidanceFlags ?? [];
  const photo = useImageUrl(recipe.imageUrl);

  if (size === "compact") {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={recipe.name}
        className="min-h-[64px] overflow-hidden rounded-md bg-background"
      >
        {photo && <Image source={{ uri: photo }} className="h-24 w-full" accessibilityIgnoresInvertColors />}
        <View className="p-2">
          <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
            {recipe.name}
          </Text>
          {recipe.cuisine && (
            <Text className="text-xs text-muted-foreground" numberOfLines={1}>
              {recipe.cuisine}
            </Text>
          )}
        </View>
      </Pressable>
    );
  }

  if (size === "featured") {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={recipe.name}>
        <View className="min-h-[220px] items-center gap-2 rounded-lg bg-card p-4">
          {photo ? (
            <Image
              source={{ uri: photo }}
              className="h-[120px] w-full rounded-md"
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View className="h-[120px] w-full items-center justify-center rounded-md bg-secondary">
              <Text className="text-sm text-muted-foreground">No photo yet</Text>
            </View>
          )}
          <Text className="text-center text-xl font-bold text-foreground">{recipe.name}</Text>
          {recipe.complexity !== null && <ComplexityBadge complexity={recipe.complexity} />}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={recipe.name}>
      <View className="gap-1 rounded-lg bg-card p-3">
        {photo && (
          <Image
            source={{ uri: photo }}
            className="h-[100px] w-full rounded-md"
            accessibilityIgnoresInvertColors
          />
        )}
        <Text className="text-lg font-bold text-foreground">{recipe.name}</Text>
        {recipe.description && (
          <Text className="text-sm text-muted-foreground" numberOfLines={2}>
            {recipe.description}
          </Text>
        )}
        <View className="flex-row flex-wrap items-center gap-2">
          {recipe.complexity !== null && <ComplexityBadge complexity={recipe.complexity} />}
          {recipe.cuisine && <Text className="text-xs text-muted-foreground">{recipe.cuisine}</Text>}
          {recipe.avgRating != null && (
            <Text className="text-xs text-muted-foreground">★ {recipe.avgRating.toFixed(1)}</Text>
          )}
        </View>
        <AvoidanceFlagList flags={flags} />
      </View>
    </Pressable>
  );
}

export const RecipeCard = memo(RecipeCardBase);
