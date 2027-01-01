import type { z } from "zod";
import {
  LoginRequestSchema,
  AuthTokensSchema,
  UserSchema,
  AvoidanceFlagSchema,
  RecipeSchema,
  CreateRecipeSchema,
  UpdateRecipeSchema,
  ImportRecipeUrlRequestSchema,
  ImportedRecipeIngredientSchema,
  ImportedRecipeDraftSchema,
  ImportRecipeUrlResponseSchema,
  ImportRecipeUrlAiResponseSchema,
  IngredientSchema,
  RecipeComponentSchema,
  IngredientGroupSchema,
  CatalogItemSchema,
  CreateCatalogItemSchema,
  MealRatingSchema,
  CreateMealRatingSchema,
  MealPlanSchema,
  MealPlanEntrySchema,
  CreateEntrySchema,
  UpdateEntrySchema,
  ShoppingItemSchema,
  ShoppingListSchema,
  SetShoppingCheckSchema,
  ShoppingCheckStateSchema,
  AvoidanceSchema,
  CreateAvoidanceSchema,
  BulkCreateAvoidancesSchema,
  UpdateAvoidanceSchema,
  FamilyMemberSchema,
  CreateFamilyMemberSchema,
  UpdateFamilyMemberSchema,
  KidsPickSchema,
  CreateKidsPickSchema,
  KidsPickWithRecipeSchema,
  ChoreSchema,
  CreateChoreSchema,
  UpdateChoreSchema,
  ChoreAssignmentSchema,
  CreateChoreAssignmentSchema,
  UpdateChoreAssignmentSchema,
  ChoreBoardItemSchema,
  SkipTurnResponseSchema,
  ChoreCompletionSchema,
  CreateChoreCompletionSchema,
  RewardSchema,
  CreateRewardSchema,
  UpdateRewardSchema,
  BankTransactionSchema,
  RedeemRewardRequestSchema,
  CreatePayoutRequestSchema,
  MemberBalanceSchema,
  ListSchema,
  PollSchema,
  PhotoSchema,
  IdleScreenSchema,
  CreateListSchema,
  UpdateListSchema,
  ListItemSchema,
  CreateListItemSchema,
  UpdateListItemSchema,
  DigitizeEventRequestSchema,
  DigitizedEventSchema,
  CalendarEventSchema,
  CreateCalendarEventSchema,
  UpdateCalendarEventSchema,
  TaskSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  CalendarSyncConflictSchema,
  CalendarSyncConflictDetailSchema,
  CalendarSyncErrorInfoSchema,
  CalendarSyncStatusSchema,
  CalendarViewPreferenceSchema,
  UpdateCalendarViewPreferenceSchema,
  UnifiedCalendarItemSchema,
  GenerateRecipeRequestSchema,
  GeneratedRecipeSchema,
  PexelsPhotoSchema,
  JobScheduleSchema,
  ScheduledJobSchema,
  BackupSettingsSchema,
  UpdateBackupSettingsSchema,
  BackupEntrySchema,
  BackupLastRunSchema,
  BackupOverviewSchema,
  RunBackupResponseSchema,
  UpdateCheckSettingsSchema,
  UpdateStatusSchema,
  UpdateCheckRunResponseSchema,
  DeviceSchema,
  CreateDeviceResponseSchema,
  DeviceRequestSchema,
  DeviceRequestStartedSchema,
  DeviceRequestClaimSchema,
  McpConnectionSchema,
  CreateMcpConnectionResponseSchema,
  AssistantActionSchema,
} from "./schemas";

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthTokens = z.infer<typeof AuthTokensSchema>;
export type User = z.infer<typeof UserSchema>;
export type AvoidanceFlag = z.infer<typeof AvoidanceFlagSchema>;
export type Recipe = z.infer<typeof RecipeSchema>;
export type CreateRecipe = z.infer<typeof CreateRecipeSchema>;
export type UpdateRecipe = z.infer<typeof UpdateRecipeSchema>;
export type ImportRecipeUrlRequest = z.infer<typeof ImportRecipeUrlRequestSchema>;
export type ImportedRecipeIngredient = z.infer<typeof ImportedRecipeIngredientSchema>;
export type ImportedRecipeDraft = z.infer<typeof ImportedRecipeDraftSchema>;
export type ImportRecipeUrlResponse = z.infer<typeof ImportRecipeUrlResponseSchema>;
export type ImportRecipeUrlAiResponse = z.infer<typeof ImportRecipeUrlAiResponseSchema>;
export type Ingredient = z.infer<typeof IngredientSchema>;
export type RecipeComponent = z.infer<typeof RecipeComponentSchema>;
export type IngredientGroup = z.infer<typeof IngredientGroupSchema>;
export type CatalogItem = z.infer<typeof CatalogItemSchema>;
export type CreateCatalogItem = z.infer<typeof CreateCatalogItemSchema>;
export type MealRating = z.infer<typeof MealRatingSchema>;
export type CreateMealRating = z.infer<typeof CreateMealRatingSchema>;
export type MealPlan = z.infer<typeof MealPlanSchema>;
export type MealPlanEntry = z.infer<typeof MealPlanEntrySchema>;
export type CreateEntry = z.infer<typeof CreateEntrySchema>;
export type UpdateEntry = z.infer<typeof UpdateEntrySchema>;
export type ShoppingItem = z.infer<typeof ShoppingItemSchema>;
export type ShoppingList = z.infer<typeof ShoppingListSchema>;
export type SetShoppingCheck = z.infer<typeof SetShoppingCheckSchema>;
export type ShoppingCheckState = z.infer<typeof ShoppingCheckStateSchema>;
export type Avoidance = z.infer<typeof AvoidanceSchema>;
export type CreateAvoidance = z.infer<typeof CreateAvoidanceSchema>;
export type BulkCreateAvoidances = z.infer<typeof BulkCreateAvoidancesSchema>;
export type UpdateAvoidance = z.infer<typeof UpdateAvoidanceSchema>;
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;
export type CreateFamilyMember = z.infer<typeof CreateFamilyMemberSchema>;
export type UpdateFamilyMember = z.infer<typeof UpdateFamilyMemberSchema>;
export type KidsPick = z.infer<typeof KidsPickSchema>;
export type CreateKidsPick = z.infer<typeof CreateKidsPickSchema>;
export type KidsPickWithRecipe = z.infer<typeof KidsPickWithRecipeSchema>;
export type Chore = z.infer<typeof ChoreSchema>;
export type CreateChore = z.infer<typeof CreateChoreSchema>;
export type UpdateChore = z.infer<typeof UpdateChoreSchema>;
export type ChoreAssignment = z.infer<typeof ChoreAssignmentSchema>;
export type CreateChoreAssignment = z.infer<typeof CreateChoreAssignmentSchema>;
export type UpdateChoreAssignment = z.infer<typeof UpdateChoreAssignmentSchema>;
export type ChoreBoardItem = z.infer<typeof ChoreBoardItemSchema>;
export type SkipTurnResponse = z.infer<typeof SkipTurnResponseSchema>;
export type ChoreCompletion = z.infer<typeof ChoreCompletionSchema>;
export type CreateChoreCompletion = z.infer<typeof CreateChoreCompletionSchema>;
export type Reward = z.infer<typeof RewardSchema>;
export type CreateReward = z.infer<typeof CreateRewardSchema>;
export type UpdateReward = z.infer<typeof UpdateRewardSchema>;
export type BankTransaction = z.infer<typeof BankTransactionSchema>;
export type RedeemRewardRequest = z.infer<typeof RedeemRewardRequestSchema>;
export type CreatePayoutRequest = z.infer<typeof CreatePayoutRequestSchema>;
export type MemberBalance = z.infer<typeof MemberBalanceSchema>;
export type Poll = z.infer<typeof PollSchema>;
export type Photo = z.infer<typeof PhotoSchema>;
export type IdleScreen = z.infer<typeof IdleScreenSchema>;
export type List = z.infer<typeof ListSchema>;
export type CreateList = z.infer<typeof CreateListSchema>;
export type UpdateList = z.infer<typeof UpdateListSchema>;
export type Device = z.infer<typeof DeviceSchema>;
export type CreateDeviceResponse = z.infer<typeof CreateDeviceResponseSchema>;
export type DeviceRequest = z.infer<typeof DeviceRequestSchema>;
export type DeviceRequestStarted = z.infer<typeof DeviceRequestStartedSchema>;
export type DeviceRequestClaim = z.infer<typeof DeviceRequestClaimSchema>;
export type McpConnection = z.infer<typeof McpConnectionSchema>;
export type CreateMcpConnectionResponse = z.infer<typeof CreateMcpConnectionResponseSchema>;
export type AssistantAction = z.infer<typeof AssistantActionSchema>;
export type ListItem = z.infer<typeof ListItemSchema>;
export type CreateListItem = z.infer<typeof CreateListItemSchema>;
export type UpdateListItem = z.infer<typeof UpdateListItemSchema>;
export type DigitizeEventRequest = z.infer<typeof DigitizeEventRequestSchema>;
export type DigitizedEvent = z.infer<typeof DigitizedEventSchema>;
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;
export type CreateCalendarEvent = z.infer<typeof CreateCalendarEventSchema>;
export type UpdateCalendarEvent = z.infer<typeof UpdateCalendarEventSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type CreateTask = z.infer<typeof CreateTaskSchema>;
export type UpdateTask = z.infer<typeof UpdateTaskSchema>;
export type CalendarSyncConflict = z.infer<typeof CalendarSyncConflictSchema>;
export type CalendarSyncConflictDetail = z.infer<typeof CalendarSyncConflictDetailSchema>;
export type CalendarSyncErrorInfo = z.infer<typeof CalendarSyncErrorInfoSchema>;
export type CalendarSyncStatus = z.infer<typeof CalendarSyncStatusSchema>;
export type CalendarViewPreference = z.infer<typeof CalendarViewPreferenceSchema>;
export type UpdateCalendarViewPreferenceRequest = z.infer<typeof UpdateCalendarViewPreferenceSchema>;
export type UnifiedCalendarItem = z.infer<typeof UnifiedCalendarItemSchema>;
export type GenerateRecipeRequest = z.infer<typeof GenerateRecipeRequestSchema>;
export type GeneratedRecipe = z.infer<typeof GeneratedRecipeSchema>;
export type PexelsPhoto = z.infer<typeof PexelsPhotoSchema>;
export type JobSchedule = z.infer<typeof JobScheduleSchema>;
export type ScheduledJob = z.infer<typeof ScheduledJobSchema>;
export type BackupSettings = z.infer<typeof BackupSettingsSchema>;
export type UpdateBackupSettings = z.infer<typeof UpdateBackupSettingsSchema>;
export type BackupEntry = z.infer<typeof BackupEntrySchema>;
export type BackupLastRun = z.infer<typeof BackupLastRunSchema>;
export type BackupOverview = z.infer<typeof BackupOverviewSchema>;
export type RunBackupResponse = z.infer<typeof RunBackupResponseSchema>;
export type UpdateCheckSettings = z.infer<typeof UpdateCheckSettingsSchema>;
export type UpdateStatus = z.infer<typeof UpdateStatusSchema>;
export type UpdateCheckRunResponse = z.infer<typeof UpdateCheckRunResponseSchema>;
