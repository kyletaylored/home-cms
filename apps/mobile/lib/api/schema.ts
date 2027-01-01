// Generated from apps/server/openapi by `pnpm --filter server openapi:generate`. Do not edit.
/* eslint-disable */

export interface paths {
    "/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Log in with username/email + password */
        post: operations["postAuthLogin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Invalidate a refresh token (mobile Bearer-token flow)
         * @description Distinct from POST /auth/logout-web, which clears the web app's httpOnly session cookies.
         */
        post: operations["postAuthLogout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout-web": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Clear the web app's session cookies
         * @description Reads/deletes the `accessToken`/`refreshToken` httpOnly cookies directly; no body.
         */
        post: operations["postAuthLogoutWeb"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current authenticated user's profile */
        get: operations["getAuthMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update the current user's own profile
         * @description Self-service edit — name/email, and optionally a password change (requires currentPassword). Never touches role; that's admin-only via PATCH /users/{id}.
         */
        patch: operations["patchAuthMe"];
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Exchange a refresh token for a new access + refresh token pair
         * @description Rotates the refresh token: the old one is invalidated on use. Sent again within a minute, it returns the same new pair, in case the first answer was lost, unless that pair has been used or ended since.
         */
        post: operations["postAuthRefresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/forgot-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Request a password reset email
         * @description Always returns 200 regardless of whether the identifier matched an account, whether that account has an email, or whether SMTP is configured — this endpoint never reveals account existence.
         */
        post: operations["postAuthForgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/reset-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Complete a password reset using an emailed token
         * @description Ends every session of this login, and the AI assistants connected as this person or by them.
         */
        post: operations["postAuthResetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/verify-pin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Verify the household's shared Kids Mode PIN
         * @description Used to gate PIN-protected actions (reward redemption, payouts) — see POST /settings/kids-pin to set it. Wrong attempts are rate limited and shared with every other PIN-gated route (see the 429 response).
         */
        post: operations["postAuthVerifyPin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all login accounts (admin only) */
        get: operations["getUsers"];
        put?: never;
        /**
         * Create a login account (admin only)
         * @description Either links to an existing loginless family_members row via familyMemberId, or creates a new one alongside the user.
         */
        post: operations["postUsers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/users/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Delete a user's login account (admin only)
         * @description Nulls out the linked family_members.userId first (that row's own data — name, avoidances, chore/recipe attribution — is kept); refuses to delete the last remaining admin.
         */
        delete: operations["deleteUsersById"];
        options?: never;
        head?: never;
        /**
         * Update another user's account (admin only)
         * @description Refuses to demote the last remaining admin. A new password for someone else signs them out everywhere.
         */
        patch: operations["patchUsersById"];
        trace?: never;
    };
    "/users/{id}/sign-out": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sign a user out everywhere (admin only)
         * @description Ends every session and every AI assistant they connected, for example when a device is lost. Access tokens already issued stop working at once.
         */
        post: operations["postUsersByIdSignOut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List all family members
         * @description Each member includes its avoidances joined in.
         */
        get: operations["getFamilyMembers"];
        put?: never;
        /** Create a family member (family_manager or admin only) */
        post: operations["postFamilyMembers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Delete a family member (family_manager or admin only)
         * @description recipes.createdByMemberId and mealRatings.ratedByMemberId referencing this member are nulled out first (that content is kept, just unattributed) since those FKs lost their ON DELETE action via a later ALTER TABLE migration. Any uploaded member avatar file on disk is also removed. Someone who has a login can't be removed until an admin deletes the login (DELETE /users/{id}).
         */
        delete: operations["deleteFamilyMembersById"];
        options?: never;
        head?: never;
        /**
         * Update a family member (family_manager or admin only)
         * @description All fields optional — only the fields present in the body are changed.
         */
        patch: operations["patchFamilyMembersById"];
        trace?: never;
    };
    "/family-members/{id}/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload a custom avatar photo for a family member (family_manager or admin only)
         * @description Multipart upload, not JSON — form field `image` must be a JPEG/PNG/WebP file under 5MB. Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives the saved extension from those bytes. Saved to disk next to the SQLite file under uploads/members/, replaces any previous uploaded member avatar file, and updates family_members.avatar_url.
         */
        post: operations["postFamilyMembersByIdAvatar"];
        /**
         * Remove a family member's custom avatar photo (family_manager or admin only)
         * @description Clears avatarUrl to null and removes any stored uploaded file from disk, reverting to icon/initials.
         */
        delete: operations["deleteFamilyMembersByIdAvatar"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members/{id}/avoidances": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List a family member's food avoidances */
        get: operations["getFamilyMembersByIdAvoidances"];
        put?: never;
        /**
         * Add a food avoidance to a family member (family_manager or admin only)
         * @description Links to a catalog ingredient (`catalogId`), an ingredient group (`groupId`), or (for legacy callers) free text (`avoidanceValue`). Linked entries upsert by (memberId, catalogId) or (memberId, groupId) — updating an existing link returns 200 instead of duplicating.
         */
        post: operations["postFamilyMembersByIdAvoidances"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members/{id}/avoidances/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add or update multiple food avoidances at once (family_manager or admin only)
         * @description Saves several linked catalog ingredients and/or ingredient groups for a family member in one request, each with its own severity (`avoid` or `dislike`). Existing links for the same member are updated in place.
         */
        post: operations["postFamilyMembersByIdAvoidancesBulk"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members/{id}/avoidances/{avoidanceId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a family member's food avoidance (family_manager or admin only) */
        delete: operations["deleteFamilyMembersByIdAvoidancesByAvoidanceId"];
        options?: never;
        head?: never;
        /**
         * Update a family member's food avoidance (family_manager or admin only)
         * @description Updates severity or reason, or converts a legacy unmatched text avoidance to link to a `catalogId` or `groupId`. If the member already has an avoidance for the target, merges them without downgrading `avoid` to `dislike`.
         */
        patch: operations["patchFamilyMembersByIdAvoidancesByAvoidanceId"];
        trace?: never;
    };
    "/family-members/{id}/balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get a family member's computed reward balance
         * @description Points and currency balances are never stored — computed live as the sum of chore-completion reward amounts plus bank transactions (redemptions/payouts/corrections) for the member. A child's login can only read their own.
         */
        get: operations["getFamilyMembersByIdBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/family-members/{id}/payout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Record a manual payout or balance correction (PIN-gated)
         * @description Records a manual bank transaction — the offline-cash-payout case (hand the kid cash, then zero out their currency balance) and admin corrections. Requires the household's shared Kids Mode PIN in the body (see POST /auth/verify-pin, POST /settings/kids-pin), same as reward redemption — this is the spend side of the bank, not the earn side. `amount` is signed: negative records as transactionType "payout", positive as "adjustment". The body's `memberId` must match the `{id}` path segment.
         */
        post: operations["postFamilyMembersByIdPayout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List recipes
         * @description Supports filtering (search/cuisine/complexity range/kid_friendly/food_group) and pagination. Each item includes computed avgRating and avoidanceFlags (based on all family members' avoidances, not scoped to any one member).
         */
        get: operations["getRecipes"];
        put?: never;
        /**
         * Create a recipe (family_manager+)
         * @description createdByMemberId is derived server-side from the authenticated user's linked family_members row, never accepted from the client. Accepts components and ingredients inline alongside the core recipe fields.
         */
        post: operations["postRecipes"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes/import-url": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extract a draft recipe from a web address (family_manager+)
         * @description Fetches an HTML page from a public http/https URL (blocking private/local/reserved IPv4 and IPv6 addresses, including after redirects, with DNS IP pinning, strict timeout, content-type check, and a 2 MB streaming limit), extracts schema.org Recipe JSON-LD, and matches ingredient lines to catalog items by whole name (catalogMatch is null otherwise). Does not save to the database or download remote images; returns a draft for user review.
         */
        post: operations["postRecipesImportUrl"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes/images/bulk-fetch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Fetch missing recipe images from Pexels (family_manager+)
         * @description Finds recipes with no imageUrl (optionally filtered by recipeIds, capped at 50 per request), searches Pexels sequentially using each recipe's name, validates the image URL is https://images.pexels.com, downloads up to 5MB with magic-byte validation, saves the image locally, and updates recipes.imageUrl.
         */
        post: operations["postRecipesImagesBulkFetch"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes/import-url/ai": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extract a draft recipe from a web address with AI fallback (family_manager+)
         * @description Fetches an HTML page using the same SSRF-safe fetcher as POST /recipes/import-url. Checks schema.org Recipe JSON-LD first and returns it with extractionMethod "json-ld" without calling AI. When no JSON-LD Recipe is found, strips non-content HTML to plain text (without sending any household or avoidance data) and calls the configured AI provider with a strict timeout and Zod schema validation. Matches ingredient lines to catalog items by whole name only (catalogMatch is null otherwise). Does not save to the database or download remote images.
         */
        post: operations["postRecipesImportUrlAi"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a recipe with its components, ingredients, and ratings */
        get: operations["getRecipesById"];
        put?: never;
        post?: never;
        /** Delete a recipe (family_manager+) */
        delete: operations["deleteRecipesById"];
        options?: never;
        head?: never;
        /**
         * Update a recipe (family_manager+)
         * @description Partial update of core recipe fields only (see UpdateRecipeSchema) — components/ingredients are not editable through this route.
         */
        patch: operations["patchRecipesById"];
        trace?: never;
    };
    "/recipes/{id}/image": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload a recipe's photo (family_manager+)
         * @description multipart/form-data, not JSON — field name `image`. JPEG/PNG/WebP only, 5MB max. Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives the saved extension from those bytes. Stored on disk next to the SQLite file (see lib/images/uploads.ts) and served back through /api/uploads/*, not Next static file serving. Sets the recipe's imageUrl to the new path.
         */
        post: operations["postRecipesByIdImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/recipes/{id}/ratings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List a recipe's ratings */
        get: operations["getRecipesByIdRatings"];
        put?: never;
        /**
         * Rate a cooked recipe
         * @description Any authenticated household member can rate — no role restriction. Not upsert-by-uniqueness: repeated calls create additional rating rows (there's no unique constraint on recipeId+ratedByMemberId+cookedOn), which is what feeds avgRating on the recipe.
         */
        post: operations["postRecipesByIdRatings"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ingredient-groups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List ingredient groups (allergens and dietary categories)
         * @description Returns all allergen and dietary groups ordered with common allergens first, including the count of catalog ingredients in each group.
         */
        get: operations["getIngredientGroups"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Browse or search the ingredient catalog
         * @description Supports searching by name (`search`), filtering by `category` or `groupId`, or browsing the full catalog when omitted. Each item includes its linked ingredient groups.
         */
        get: operations["getCatalog"];
        put?: never;
        /**
         * Add a custom ingredient to the catalog (family_manager+)
         * @description Idempotent by normalized name: if an item with the same lowercased/trimmed name already exists, attaches any newly specified `groupIds` and returns that existing item with 200 instead of creating a duplicate (isBuiltin: 0 items only originate here; seeded items have isBuiltin: 1).
         */
        post: operations["postCatalog"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/kids-picks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List a week's kid-submitted recipe picks
         * @description `week_start` query param is required.
         */
        get: operations["getKidsPicks"];
        put?: never;
        /**
         * Submit a kid's recipe pick for a week
         * @description Any grown-up's login can submit for anyone (kids mode typically drives this), a child's login only for themselves. Idempotent on (recipeId, memberId, weekStart): a duplicate call returns the existing pick with 200 rather than creating a second row.
         */
        post: operations["postKidsPicks"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/kids-picks/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove a kid's pick
         * @description Any grown-up's login can remove any pick, a child's login only their own.
         */
        delete: operations["deleteKidsPicksById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/meal-plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get (or implicitly create) the meal plan for a given week
         * @description Looks up the plan whose weekStart matches the `week_start` query param; if none exists yet, creates an empty one attributed to the caller. Always returns the plan with that week's entries joined in, each entry carrying its serialized recipe (if entryKind is "recipe").
         */
        get: operations["getMealPlans"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/meal-plans/{planId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update a meal plan's notes */
        patch: operations["patchMealPlansByPlanId"];
        trace?: never;
    };
    "/meal-plans/{planId}/entries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add an entry to a meal plan
         * @description Body shape depends on entryKind (discriminated union): "recipe" requires recipeId, "leftovers" requires leftoverSourceEntryId (another entry in the same plan), "freeform" requires a non-empty freeformLabel.
         */
        post: operations["postMealPlansByPlanIdEntries"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/meal-plans/{planId}/entries/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove an entry from a meal plan
         * @description If the entry has a linked Google Calendar event (gcalEventId), best-effort deletes that event too (failures are swallowed — the entry is removed either way).
         */
        delete: operations["deleteMealPlansByPlanIdEntriesById"];
        options?: never;
        head?: never;
        /**
         * Reschedule a meal plan entry
         * @description Only dayOfWeek and/or mealSlot can be changed — moves the entry within the plan grid.
         */
        patch: operations["patchMealPlansByPlanIdEntriesById"];
        trace?: never;
    };
    "/meal-plans/{planId}/autofill": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Auto-populate a week's dinner entries (family manager or admin only)
         * @description Not a preview/suggestion endpoint — it directly inserts new "recipe" dinner entries (one per day, Monday–Sunday) into the plan and returns the ones it created. Selection weighs recipe rating, kid-friendliness, and under-represented food groups (per the household's nutrition goals setting) against complexity caps (COMPLEXITY_WEEKDAY_MAX/WEEKEND_MAX) and exclusions: recipes hard-avoided by any family member (severity "avoid"), recipes cooked within the last 14 days, and — if Kids Mode is enabled — non-kid-friendly recipes; a top-5-by-score shortlist is then picked via weighted random choice, so re-running autofill does not always produce the same plan. With overwriteExisting: false, days that already have a dinner entry are left untouched and skipped (they won't appear in the response); with true, those entries are deleted and replaced. Only the "dinner" meal slot is touched — breakfast/lunch/snack entries are never created or removed by this endpoint. A day is also silently skipped (not an error) if no recipe candidates remain after filtering.
         */
        post: operations["postMealPlansByPlanIdAutofill"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/meal-plans/{planId}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export a meal plan's dinners as an .ics calendar file
         * @description Not a JSON envelope response — success returns raw text/calendar content (RFC 5545) with a Content-Disposition: attachment header, for households that don't want to link Google Calendar (same event-time logic as the Google Calendar sync feature, computeEventTimes, just written to a file instead of pushed via the Calendar API). Only "dinner" slot entries are included; leftovers/freeform entries with no resolvable recipe are still included with a best-effort summary ("Leftovers" or the freeform label) and zero duration. Error responses (e.g. 404) fall back to the normal { data, error } JSON envelope.
         */
        get: operations["getMealPlansByPlanIdExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shopping-list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the aggregated shopping list for a given week
         * @description Aggregates ingredients across that week's "dinner" entries only (leftovers/freeform entries contribute nothing). Quantities are summed when every source uses the same unit; otherwise they're joined as a literal "3 cups + 2 tbsp" string and the item is flagged ambiguous: true. Items are split into needToBuy vs. checkPantry by ingredient category (staples default to needToBuy), and merged with persisted household tick state from shopping_list_checks. If no plan exists yet for week_start, returns an empty list rather than 404 — unlike GET /meal-plans, this endpoint never creates a plan as a side effect.
         */
        get: operations["getShoppingList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shopping-list/checks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Set whether a shopping list item is ticked for a week
         * @description Idempotently marks a catalog ingredient as picked up (checked: true, upserting a shopping_list_checks row attributed to the caller's linked family member) or unticked (checked: false, deleting the row). Ticks are shared across the household for the week and survive reloads and meal-plan edits. Never creates a meal plan as a side effect.
         */
        put: operations["putShoppingListChecks"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all chores, each with its assignments joined in */
        get: operations["getChores"];
        put?: never;
        /**
         * Create a chore (family_manager or admin only)
         * @description Must offer at least one of pointsValue/currencyValueCents (enforced by CreateChoreSchema's refinement). Attributed to the creating user's family_members row, not the users row.
         */
        post: operations["postChores"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a single chore with its assignments */
        get: operations["getChoresById"];
        put?: never;
        post?: never;
        /**
         * Delete a chore (family_manager or admin only)
         * @description chore_assignments and chore_completions cascade at the DB level — verified against a test DB, no manual cleanup needed.
         */
        delete: operations["deleteChoresById"];
        options?: never;
        head?: never;
        /**
         * Update a chore (family_manager or admin only)
         * @description Partial update. The route re-validates that the merged result (existing values overlaid with the patch) still offers at least one of pointsValue/currencyValueCents, since UpdateChoreSchema allows both to be omitted or nulled independently.
         */
        patch: operations["patchChoresById"];
        trace?: never;
    };
    "/chores/{id}/assignments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List a chore's assignments */
        get: operations["getChoresByIdAssignments"];
        put?: never;
        /**
         * Assign a chore to a family member (family_manager or admin only)
         * @description One assignment per (chore, member) pair — assigning the same member twice conflicts.
         */
        post: operations["postChoresByIdAssignments"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores/{id}/assignments/{assignmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a chore assignment (family_manager or admin only) */
        delete: operations["deleteChoresByIdAssignmentsByAssignmentId"];
        options?: never;
        head?: never;
        /** Update a chore assignment's schedule (family_manager or admin only) */
        patch: operations["patchChoresByIdAssignmentsByAssignmentId"];
        trace?: never;
    };
    "/chores/{id}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Log a chore completion
         * @description Self-service, same auth tier as meal_ratings/kids_picks — any authenticated household session (including the shared kiosk display) can log a completion, no PIN required. Only spending the resulting reward (redeem/payout) is PIN-gated. The chore must be active. The reward earned (rewardType/rewardAmount) is computed server-side via resolveReward(chore, member) and recorded on the completion row — it is NOT a bank_transactions entry; earned rewards accrue as a computed balance (see GET /family-members/{id}/balance) rather than being posted as a transaction. A completion from a paired kitchen screen is recorded for `memberId`, like any other. A screen or a child's login can only complete a chore that is that member's or anyone's, due today and not done yet. For a child, `memberId` has to be their own, and `completedOn` is ignored.
         */
        post: operations["postChoresByIdComplete"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores/{id}/completions/{completionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Undo a chore completion
         * @description Deletes a chore_completions row and cleans up any notifications emitted for it (sourceType: "chore_completion", sourceId: completionId) in one transaction. Because balances are always computed live from chore_completions + bank_transactions, removing the row automatically reverses either points or currency earned. family_manager and admin can undo any completion; a household_member can undo their own completion or one belonging to a non-login family member (shared kiosk profile), but gets 403 for another login-linked member's completion or an orphaned completion. A paired kitchen screen can undo only for members without a login.
         */
        delete: operations["deleteChoresByIdCompletionsByCompletionId"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores/{id}/skip-turn": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Skip the current turn on a rotating chore (family_manager or admin only)
         * @description Advances rotationIndex by 1 without recording a completion or awarding points/cash. Returns the updated rotationIndex and resolved currentTurnMemberId.
         */
        post: operations["postChoresByIdSkipTurn"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chores/board": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the computed "due today" chore board
         * @description Mobile has no server-side rendering of its own, so this gives it the same due-today + completion-status computation the web page gets for free as a Server Component (getChoreBoard()). No query params — always computed for today's date server-side. Returns one board item per (chore, assignment) pair; unassigned chores appear once with memberId: null as an open "Anyone" pool. Also returns the full family_members list alongside, since the board UI needs to render member names/avatars without a second round trip.
         */
        get: operations["getChoresBoard"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rewards": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the redeemable reward catalog */
        get: operations["getRewards"];
        put?: never;
        /**
         * Create a reward (family_manager or admin only)
         * @description Attributed to the creating user's family_members row, not the users row.
         */
        post: operations["postRewards"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rewards/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a single reward */
        get: operations["getRewardsById"];
        put?: never;
        post?: never;
        /**
         * Delete a reward (family_manager or admin only)
         * @description bank_transactions.reward_id sets null on delete (fresh CREATE TABLE, verified against a test DB) — past redemptions keep their transaction record, they just lose the link to a reward that no longer exists.
         */
        delete: operations["deleteRewardsById"];
        options?: never;
        head?: never;
        /** Update a reward (family_manager or admin only) */
        patch: operations["patchRewardsById"];
        trace?: never;
    };
    "/rewards/{id}/redeem": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Redeem a reward from a family member's balance
         * @description Always PIN-gated (checkKidsModePin against the household's shared Kids Mode PIN, set via POST /settings/kids-pin) — even a points-only reward still needs a parent to actually hand over the treat/movie night, unlike POST /chores/{id}/complete which is self-service. The PIN is checked right after the body is validated and before the reward or member is looked up, so a wrong PIN always returns 403, even for a reward id that doesn't exist or is retired. The reward must be active, and the target member's computed balance (GET /family-members/{id}/balance) in the reward's costType currency must cover its cost. On success, inserts a negative-amount bank_transactions row (transactionType: "redemption", linked to this reward and the recording user's family_members id) — this is the side effect that actually debits the member's balance, since balances are always a computed aggregate over bank_transactions + chore_completions, never stored directly. On a paired kitchen screen, `recordedByMemberId` is null.
         */
        post: operations["postRewardsByIdRedeem"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List standalone calendar events
         * @description Only standalone events (sourceType null) — meal/task/chore-linked calendar rows are created by their own domain routes, not returned here. Soft-deleted events (deletedAt set) are excluded. Any authenticated user may read/write — a family calendar event is inherently collaborative, same as a planned dinner.
         */
        get: operations["getCalendarEvents"];
        put?: never;
        /** Create a standalone calendar event */
        post: operations["postCalendarEvents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar-events/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a single calendar event */
        get: operations["getCalendarEventsById"];
        put?: never;
        post?: never;
        /**
         * Delete a calendar event
         * @description Always a soft delete (deletedAt set), never a hard delete — a Google-linked event needs to survive long enough for the sync engine to push the cancellation upstream (DELETE to Google, best-effort) before it's gone. Standalone events with no googleEventId are soft-deleted too, for one uniform code path.
         */
        delete: operations["deleteCalendarEventsById"];
        options?: never;
        head?: never;
        /** Update a calendar event */
        patch: operations["patchCalendarEventsById"];
        trace?: never;
    };
    "/calendar-events/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export the household's calendar events as an .ics file
         * @description Not a JSON envelope response - success returns raw text/calendar content (RFC 5545), one VEVENT per live standalone event (sourceType null, not soft-deleted), ordered by start. All-day events are written as DATE values. Optional start/end (YYYY-MM-DD) bound events by start date. Cookie or bearer auth, so a plain browser link works. Requires family_manager or admin. Error responses (400, 401, 403) use the normal { data, error } envelope.
         */
        get: operations["getCalendarEventsExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List the signed-in user's writable Google calendars
         * @description Requires the user to have completed the `google-calendar` OAuth link (see /api/google-auth/*, documented separately). Filtered server-side to calendars where the Google `accessRole` is `owner` or `writer` — read-only subscribed calendars are excluded since this list is meant for picking a sync target.
         */
        get: operations["getCalendarList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar/sync-status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Google Calendar sync status, sanitized last error, and recent resolved conflicts
         * @description Reads existing scheduled job status, sync cursor state, and the last 7 days of calendar_sync_conflicts audit rows (deleted events left out) to surface Google Calendar sync health in the UI. Error messages are always mapped to safe user-facing summaries with no OAuth tokens, secrets, or stack traces.
         */
        get: operations["getCalendarSyncStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Push one week's meal plan to the linked Google Calendar (family_manager or admin only)
         * @description Triggers syncWeekToCalendar(weekStart, userId): pushes the given week's meal-plan entries to the user's linked Google Calendar as events. The response is only a { synced, failed } counter pair — per-entry failures inside the sync loop are caught and counted into `failed`, not returned as structured detail. Error responses return safe user-facing messages with no tokens or upstream exception text. For background sync status and recorded edit conflicts, call GET /calendar/sync-status. If no meal plan exists for weekStart, resolves to { synced: 0, failed: 0 } rather than erroring.
         */
        post: operations["postCalendarSync"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar/unified": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the merged calendar/meal/task/chore view for a date range
         * @description Backs the shared-display/calendar UI: merges standalone calendar events, planned meals, tasks, and chores into one sorted list via getUnifiedRange(start, end), discriminated by `kind` (`event` | `meal` | `task` | `chore`). Both start and end are required (unlike GET /calendar-events, where they're optional bounds). Chore occurrences are projected across the full range from each chore_assignment's actual recurrence (via projectChoreOccurrences), not just the current day. `event` and `task` items carry a nullable `memberId` (from calendar_events.assignedMemberId / tasks.assignedMemberId) alongside `chore`'s existing `memberId`, for calendar UI color-coding by person; `meal` items carry no member attribution since meals aren't assigned to an individual.
         */
        get: operations["getCalendarUnified"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/calendar/view-preference": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the signed-in member's calendar view preference
         * @description Resolves the signed-in user's linked family_members row and returns its view/filter preference row (default view, and which item kinds show by default). If no preference has ever been saved, or the account has no linked family member, returns the built-in defaults (week view, chores filtered off) rather than 404ing.
         */
        get: operations["getCalendarViewPreference"];
        /**
         * Upsert the signed-in member's calendar view preference
         * @description Creates the preference row on first save, otherwise merges the given fields into the existing row. Requires the signed-in account to have a linked family_members row.
         */
        put: operations["putCalendarViewPreference"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tasks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all tasks */
        get: operations["getTasks"];
        put?: never;
        /** Create a task */
        post: operations["postTasks"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tasks/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a single task */
        get: operations["getTasksById"];
        put?: never;
        post?: never;
        /**
         * Delete a task
         * @description Hard delete, unlike calendar events (which are soft-deleted) — tasks have no Google-sync dependency requiring a tombstone.
         */
        delete: operations["deleteTasksById"];
        options?: never;
        head?: never;
        /**
         * Update a task, or mark it complete/reopened
         * @description Setting/clearing `completedAt` in the body is also how a task gets marked complete or reopened — there's no separate action route. A kitchen screen can only send `completedAt`.
         */
        patch: operations["patchTasksById"];
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Liveness/readiness check
         * @description No auth required — used by container health checks and uptime monitors.
         */
        get: operations["getHealth"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/household": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Household details every signed-in person's app needs
         * @description Any signed-in person, whatever their role. Work out "today" and the current week in `timeZone`, not in UTC or the device's own zone. `UTC` when no zone is saved. `currency` is the ISO 4217 code for every amount of money, `USD` when none is saved. `theme` is the look an admin picked in Settings, the standard one when none is saved.
         */
        get: operations["getHousehold"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/google-auth/{nextauth}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * NextAuth Google OAuth redirect/callback handler
         * @description Catch-all route delegating to NextAuth's internal handler for the `google-calendar` and `google-login` providers (sign-in kickoff, OAuth callback, CSRF/session endpoints, etc). This isn't a conventional JSON API — NextAuth issues redirects (302) to Google or back into the app, and sets/reads its own session cookies. No auth token is required (this *is* part of how a session gets established), and there's no meaningful request/response schema to model beyond "NextAuth handled it." `{nextauth}` covers paths like `signin/google-login`, `callback/google-calendar`, `csrf`, `session`, etc.
         */
        get: operations["getGoogleAuthByNextauth"];
        put?: never;
        /**
         * NextAuth Google OAuth redirect/callback handler (POST variant)
         * @description Same catch-all handler as GET /google-auth/{nextauth} — used by NextAuth for e.g. the sign-in POST that kicks off the Google OAuth redirect.
         */
        post: operations["postGoogleAuthByNextauth"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ai/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Generate a recipe from a natural-language prompt via Gemini
         * @description Calls Gemini with a built prompt (incorporating constraints/cuisine/excluded recipe names), then tries to parse+validate its response as a GeneratedRecipe. Each generated ingredient is matched (best-effort, LIKE query) against the household's ingredient catalog. This only returns the candidate recipe for review — saving it is a separate POST /recipes call.
         */
        post: operations["postAiGenerate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ai/digitize-event": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extract a calendar event from a photo and/or pasted text via Gemini
         * @description Accepts free text, a base64 image, or both, and asks Gemini to extract a structured event for an editable confirm step — like /ai/generate, this doesn't create anything itself; the client is responsible for the follow-up POST /calendar-events once the user confirms.
         */
        post: operations["postAiDigitizeEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/images/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Search stock photos via Pexels
         * @description Used for recipe/event imagery when there's no uploaded photo.
         */
        get: operations["getImagesSearch"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/lists": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all active shopping/todo-style lists, with their items */
        get: operations["getLists"];
        put?: never;
        /**
         * Create a new list
         * @description Attributed to the authenticated user's linked family_members row, if any.
         */
        post: operations["postLists"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/lists/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a single list with its items */
        get: operations["getListsById"];
        put?: never;
        post?: never;
        /**
         * Delete a list
         * @description list_items cascades at the DB level — no separate item cleanup needed.
         */
        delete: operations["deleteListsById"];
        options?: never;
        head?: never;
        /** Update a list (rename, change icon, archive via active) */
        patch: operations["patchListsById"];
        trace?: never;
    };
    "/lists/{id}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add an item to a list
         * @description Attributed to the authenticated user's linked family_members row, if any; sortOrder is appended (current item count).
         */
        post: operations["postListsByIdItems"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/lists/{id}/items/{itemId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Delete a list item
         * @description A child's login can only delete items they added.
         */
        delete: operations["deleteListsByIdItemsByItemId"];
        options?: never;
        head?: never;
        /**
         * Update a list item (label, checked, sortOrder)
         * @description A kitchen screen or a child's login can only send `checked`.
         */
        patch: operations["patchListsByIdItemsByItemId"];
        trace?: never;
    };
    "/profile/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload a custom profile avatar
         * @description Multipart upload, not JSON — form field `image` must be a JPEG/PNG/WebP file under 5MB. Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives the saved extension from those bytes. Saved to disk next to the SQLite file (not /public) and the user's `avatarUrl` column is updated to point at it.
         */
        post: operations["postProfileAvatar"];
        /** Remove the custom avatar, reverting to the Gravatar/initials fallback */
        delete: operations["deleteProfileAvatar"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/uploads/avatars/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fetch an uploaded avatar image
         * @description Publicly readable, like a Gravatar URL — profile photos aren't sensitive data, and mobile's <Image>/web's <Avatar> can't attach the app's auth cookie/header to a plain image request anyway. No Authorization header required. Content-Type is derived from the file's magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.
         */
        get: operations["getUploadsAvatarsByFilename"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/uploads/members/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fetch an uploaded family member avatar image
         * @description Publicly readable, like profile avatars — household member photos aren't sensitive data, and mobile's <Image>/web's <img> can't attach the app's auth cookie/header to a plain image request anyway. No Authorization header required. Content-Type is derived from the file's magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.
         */
        get: operations["getUploadsMembersByFilename"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/uploads/recipes/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fetch an uploaded recipe/meal photo
         * @description Publicly readable, like the Pexels URLs a recipe image can also point to — these are meal photos, not sensitive data. No Authorization header required. Content-Type is derived from the file's magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.
         */
        get: operations["getUploadsRecipesByFilename"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get all non-sensitive settings (admin only)
         * @description Filters out every sensitive key: any key ending in `_encrypted`, `_iv` or `_hash` (the kids-mode PIN hash and all encrypted key material: AI providers, Pexels, Google OAuth, SMTP password) before returning — those are only ever exposed indirectly, e.g. as a boolean "is it set" via the dedicated key-management endpoints below.
         */
        get: operations["getSettings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update non-sensitive settings (admin only)
         * @description Rejects (400, VALIDATION_ERROR) any attempt to set a sensitive key (ending in `_encrypted`, `_iv` or `_hash`) through this generic endpoint — those have their own POST/DELETE endpoints (gemini-key, openai-key, anthropic-key, pexels-key, google-oauth, smtp, kids-pin) so they can be encrypted/hashed rather than stored as plain text. Also 400 when `household_timezone` is not a valid IANA time zone name, when `custom_code` is longer than 50,000 characters, or when `theme` is not JSON like `{"surface":"warm","accent":"#095c34","corners":"soft","mode":"auto"}`. `custom_code` is HTML, scripts included, that the web app adds to its pages for everyone in the household. A new `household_timezone` also moves synced calendar events to that clock, so it is refused with 409 while a calendar sync runs.
         */
        patch: operations["patchSettings"];
        trace?: never;
    };
    "/settings/gemini-key": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the household's Gemini API key (admin only)
         * @description Validates the key against the Gemini API before storing it AES-256-GCM-encrypted; the raw key is never echoed back or logged, only whether it validated.
         */
        post: operations["postSettingsGeminiKey"];
        /** Clear the household's Gemini API key (admin only) */
        delete: operations["deleteSettingsGeminiKey"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/openai-key": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the household's OpenAI API key (admin only)
         * @description Validates the key against the OpenAI API before storing it AES-256-GCM-encrypted, mirroring the Gemini key endpoint exactly. The raw key is never echoed back or logged.
         */
        post: operations["postSettingsOpenaiKey"];
        /** Clear the household's OpenAI API key (admin only) */
        delete: operations["deleteSettingsOpenaiKey"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/anthropic-key": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the household's Anthropic API key (admin only)
         * @description Validates the key with a minimal 1-token message (Anthropic has no lightweight list-models endpoint) before storing it AES-256-GCM-encrypted. The raw key is never echoed back or logged.
         */
        post: operations["postSettingsAnthropicKey"];
        /** Clear the household's Anthropic API key (admin only) */
        delete: operations["deleteSettingsAnthropicKey"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/active-provider": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get which AI provider is active
         * @description Which of gemini/openai/anthropic generateWithActiveProvider() (lib/ai/activeProvider.ts) dispatches to for recipe generation and calendar digitize-from-photo. Defaults to 'gemini' if never explicitly set, preserving pre-existing behavior from before multi-provider support.
         */
        get: operations["getSettingsActiveProvider"];
        /**
         * Set which AI provider is active (admin only)
         * @description Only changes which provider generation calls dispatch to — does not validate that the corresponding provider's key is actually configured; an unconfigured active provider simply makes generation calls fail with AI_NOT_CONFIGURED until a key is added.
         */
        put: operations["putSettingsActiveProvider"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/calendar-sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Turn two-way Google Calendar sync on or off (admin only)
         * @description Turning it on needs `calendarId`, one of the signed-in admin's own calendars from GET /calendar/list, and makes that admin's Google account the one sync uses. Choosing another calendar than last time removes the events that came from the old one from Home CMS, and leaves Google as it is. Turning it off keeps every event. The `calendar-sync` job does the syncing: call POST /jobs/calendar-sync/run to start it right away.
         */
        put: operations["putSettingsCalendarSync"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/nav-orientation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the signed-in member's nav layout preference
         * @description 'auto' (default) follows viewport orientation via CSS — portrait shows a horizontal bottom bar, landscape shows the vertical sidebar. 'vertical'/'horizontal' force that layout regardless of orientation. Returns 'auto' if the account has no linked family member or no preference has ever been saved.
         */
        get: operations["getSettingsNavOrientation"];
        /**
         * Set the signed-in member's nav layout preference
         * @description Upserts on the member's ui_preferences row. Requires a linked family_members row.
         */
        put: operations["putSettingsNavOrientation"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/pexels-key": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the household's Pexels API key (admin only)
         * @description Validates the key against the Pexels API before storing it encrypted; the raw key is never echoed back or logged.
         */
        post: operations["postSettingsPexelsKey"];
        /** Clear the household's Pexels API key (admin only) */
        delete: operations["deleteSettingsPexelsKey"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/google-oauth": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the source of the active Google OAuth client credentials (admin only)
         * @description Never returns the client secret itself — only where the active credentials came from, e.g. "database" (an admin-supplied override) vs. an env-var fallback.
         */
        get: operations["getSettingsGoogleOauth"];
        put?: never;
        /**
         * Set a database-stored Google OAuth client id/secret override (admin only)
         * @description Stored AES-256-GCM-encrypted; takes effect on the next OAuth request (built per-request).
         */
        post: operations["postSettingsGoogleOauth"];
        /** Clear the database-stored Google OAuth override, reverting to the env-var default (admin only) */
        delete: operations["deleteSettingsGoogleOauth"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/kids-pin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the household's shared Kids Mode PIN (admin only)
         * @description 4-6 digit numeric PIN, stored bcrypt-hashed — see POST /auth/verify-pin for how it's later checked.
         */
        post: operations["postSettingsKidsPin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/smtp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Check whether SMTP is configured (admin only)
         * @description Never returns the stored host/user/password — only a boolean.
         */
        get: operations["getSettingsSmtp"];
        put?: never;
        /**
         * Configure outbound SMTP (admin only)
         * @description Used for password-reset emails and the test-email endpoint below.
         */
        post: operations["postSettingsSmtp"];
        /** Clear SMTP configuration (admin only) */
        delete: operations["deleteSettingsSmtp"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/smtp/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send a test email to the current admin's own address (admin only)
         * @description Requires the admin's own account to have an email set — this isn't a general "send to any address" endpoint.
         */
        post: operations["postSettingsSmtpTest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/factory-reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Wipe household data, optionally including logins/settings (admin only, destructive)
         * @description Requires `confirm: "RESET"` as a guard against accidental calls. Two modes: `data-only` deletes everything the household entered (recipes, ingredients, meal plans/ratings, kids' picks, chores, rewards and balances, lists, tasks, calendar events, notifications, per-person preferences, family members and uploaded images), then recreates family_members rows for existing logins. Logins, kitchen screens and settings (API keys, Google/OTel/RUM config) are preserved, except that two-way calendar sync is turned off so it can't bring deleted events back. Nothing is deleted in Google. `full` does all of that plus deletes every refresh token, user login, kitchen screen, and setting (resetting settings to DEFAULT_SETTINGS) — genuinely back to a first-boot install; the next page load lands on /setup. There is no undo.
         */
        post: operations["postSettingsFactoryReset"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/layout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the signed-in member's dashboard layout
         * @description Resolves the signed-in user's linked family_members row and returns its dashboard_layouts row (auto-provisioned at server boot for every login-linked member, see lib/dashboard/provisionDefaultLayout.ts) with widgets ordered by sortOrder, plus the full widget catalog so the client can compute which widget types aren't on the layout yet (for the "Add widget" picker). Returns an empty widgets array (no layoutId) if the account has no linked family member or no layout yet, rather than 404ing.
         */
        get: operations["getDashboardLayout"];
        /**
         * Save the signed-in member's whole dashboard
         * @description Replaces the dashboard with the widgets in the body, all or nothing. The grid has four columns; x and y count from 0. The order of the array is the order in which a phone stacks the widgets. Each widget type can be there once. A type that was already there keeps its id and configJson; one that is left out is removed, with its configJson. Creates the layout if the member has none yet.
         */
        put: operations["putDashboardLayout"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/weather": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the current forecast for the household's configured location
         * @description Backs the weather widget. The household_location setting is a US ZIP code, geocoded to lat/lon via Zippopotam.us (no key, cached ~24h) before being passed to Open-Meteo (no key, cached ~20min) for the actual forecast. Returns null, not an error, when no location has been configured in Settings yet, or when an upstream fetch fails and there's no cached value to fall back to.
         */
        get: operations["getDashboardWeather"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/layout/reorder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Persist the signed-in member's dashboard grid layout
         * @description Persists a react-grid-layout drag/resize — gridX/gridY/widthCols/heightRows are the real positioning signal; sortOrder, the order on a phone, is reset to follow the grid (y * 1000 + x). The web app uses PUT /dashboard/layout, which keeps an order of its own. layout must cover the complete set of widget ids already on the member's layout — a partial list, or any id not belonging to the member's layout, rejects the whole request rather than applying it partially.
         */
        put: operations["putDashboardLayoutReorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/layout/widgets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add a widget to the signed-in member's dashboard
         * @description Lazily creates the member's dashboard_layouts row on first add if one doesn't exist yet (see lib/dashboard/layoutHelpers.ts's ensureLayoutId). Rejects widgetDefinitionId values that don't exist in the catalog, and rejects adding a widget type already on the layout — each widget type can appear at most once per layout in v1.
         */
        post: operations["postDashboardLayoutWidgets"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/dashboard/layout/widgets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove a widget from the signed-in member's dashboard
         * @description Verifies the widget row belongs to a dashboard_layouts row owned by the signed-in member before deleting, so one member can't delete another household member's widget by guessing its id — returns 404 (not 403) for both "doesn't exist" and "belongs to someone else" to avoid confirming which ids are valid.
         */
        delete: operations["deleteDashboardLayoutWidgetsById"];
        options?: never;
        head?: never;
        /**
         * Set a widget instance's config
         * @description Sets configJson on a single widget instance — e.g. the list_preview widget's { listId }. Each widget type owns its own config shape; this route is a passthrough, not a per-type validator. Same ownership check as DELETE on this route: 404s for both "doesn't exist" and "belongs to someone else".
         */
        patch: operations["patchDashboardLayoutWidgetsById"];
        trace?: never;
    };
    "/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the signed-in member's notifications (bell dropdown)
         * @description Newest first, at most 50. Notifications about how things are now (task_due, dinner_tonight) are brought up to date first: a task that is done has none. Returns an empty array if the account has no linked family member.
         */
        get: operations["getNotifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications/{id}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark a single notification read */
        post: operations["postNotificationsByIdRead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications/read-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark all of the signed-in member's unread notifications read */
        post: operations["postNotificationsReadAll"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List the kinds of notification the signed-in member can get, and which are on
         * @description Only the kinds for their role. Empty if the account has no linked family member.
         */
        get: operations["getNotificationsPreferences"];
        /** Turn one kind of notification on or off for the signed-in member */
        put: operations["putNotificationsPreferences"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/starter-packs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add ready-made sets of chores, rewards, lists or recipes
         * @description The packs themselves are STARTER_PACKS in @home-cms/shared. Leave out `items` to add a whole pack. Anything the household already has under the same name is skipped, so repeating a request is safe. Chore, reward and recipe packs need family_manager or admin; list packs need only a signed-in user.
         */
        post: operations["postStarterPacks"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List code-defined scheduled jobs and their latest run state
         * @description Admin only. Returns every job defined in code along with its persisted last run status, timestamps, duration, summary/error, and next scheduled run in the household time zone.
         */
        get: operations["getJobs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{id}/run": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run a scheduled job immediately
         * @description Admin only. Runs the job synchronously and returns its updated state. When a job has nothing to do because it is turned off or unconfigured, it records `lastStatus: "skipped"` with a plain-English `lastSummary`. Job execution failures are recorded on the job (`lastStatus: "failed"`, `lastError`) and returned as 200. Returns 409 if the job is already running and 404 if the job id is unknown.
         */
        post: operations["postJobsByIdRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get backup settings, status, disk warning, and stored backup archives
         * @description Admin only. Returns backup configuration, effective destination path, whether backups share the same disk as the database (`sameDisk`), latest run status and integrity result, next scheduled run, and available `.tar.gz` archives.
         */
        get: operations["getBackups"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update backup schedule, retention, and optional destination folder
         * @description Admin only. Validates frequency (`hourly`, `daily`, `weekly`), retention count (`1`–`90`), and optional absolute destination directory (cannot point inside `uploads/` or at the database file).
         */
        patch: operations["patchBackups"];
        trace?: never;
    };
    "/backups/run": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run a verified backup immediately
         * @description Admin only. Runs the `backup` scheduled job synchronously using the shared job lock. Creates an online SQLite snapshot with `VACUUM INTO`, verifies it with `PRAGMA integrity_check`, archives the database and `uploads/` (excluding `ENCRYPTION_KEY` and `.env`) into a `.tar.gz`, and prunes older backups only after verification succeeds. Failures are recorded on the job, notify all admins, and are returned as 200 with `job.lastStatus: "failed"`.
         */
        post: operations["postBackupsRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/{filename}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download a stored backup archive
         * @description Admin only. Streams a single verified `.tar.gz` backup archive with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`. Strict filename and path checks reject traversal attempts and symlinks.
         */
        get: operations["getBackupsByFilenameDownload"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/updates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get current version, latest available release, and update-check setting
         * @description Admin only. Returns the running app version, release channel (`stable` or `prerelease`), whether daily automatic update checks are enabled, the latest known release from GitHub (if any), a validated release-notes link, and the next scheduled check time. Never sends household data when checking GitHub and never updates automatically.
         */
        get: operations["getUpdates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Enable or disable daily automatic update checks
         * @description Admin only. Toggles the scheduled `update-check` job on or off. Manual checks remain available via `POST /updates/check`.
         */
        patch: operations["patchUpdates"];
        trace?: never;
    };
    "/updates/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Check GitHub Releases for a newer version immediately
         * @description Admin only. Runs the `update-check` scheduled job synchronously using the shared job lock. Sends no household data, cookies, tokens, or instance identifiers. Network, timeout, and response-format failures are handled gracefully and returned as 200 with `status.lastOutcome: "unavailable"`.
         */
        post: operations["postUpdatesCheck"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List the kitchen screens that work without a login
         * @description Family manager or admin. `status` is `pending` until the setup link is used, `expired` if it wasn't used in time, and then `paired`.
         */
        get: operations["getDevices"];
        put?: never;
        /**
         * Add a kitchen screen and get its setup link
         * @description Family manager or admin. Returns a six-character code and a link that each set up the same screen, once, within 10 minutes. Only their hashes are stored, so they can't be fetched again. The link carries its token after `#`, which browsers don't send to the server.
         */
        post: operations["postDevices"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove a kitchen screen
         * @description Family manager or admin. The screen loses access at once, and an unused setup link stops working.
         */
        delete: operations["deleteDevicesById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/pair": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Turn this browser into a kitchen screen
         * @description Public, because a new tablet has no login. Send `code` or `token` from the setup link. On success the response sets the httpOnly `deviceToken` and `kiosk_mode` cookies and ends any login in this browser. Wrong codes are limited to 10 per address and 30 for the whole server within 15 minutes. Tokens can't be guessed and aren't limited.
         */
        post: operations["postDevicesPair"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ask to become a kitchen screen
         * @description Public, because a new tablet has no login. Show `code` on the tablet, for a Family manager or admin to approve within 10 minutes, and keep `secret` there. Only the newest 5 from each address wait at the same time, and 50 for the whole server.
         */
        post: operations["postDevicesRequests"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/requests/claim": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Turn this browser into a kitchen screen once it is approved
         * @description Public. Ask every few seconds with the `secret`. Once approved, the response says `paired`, sets the httpOnly `deviceToken` and `kiosk_mode` cookies and ends any login in this browser. The same secret gives the same answer for another minute, in case it got lost.
         */
        post: operations["postDevicesRequestsClaim"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/requests/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * See which tablet is asking
         * @description Family manager or admin. The code may be in lower case or have a dash. `deviceLabel` is what the tablet says it is.
         */
        get: operations["getDevicesRequestsByCode"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/devices/requests/{code}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve a tablet as a kitchen screen
         * @description Family manager or admin. Adds the screen with this name. The tablet then collects its access with its secret.
         */
        post: operations["postDevicesRequestsByCodeApprove"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/mcp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * The MCP endpoint for AI assistants
         * @description Model Context Protocol over streamable HTTP, without sessions. The body is one JSON-RPC message, and so is the answer: use an MCP client rather than calling it by hand. `tools/list` returns the tools this connection may use. Settings, users, keys, PINs, backups, resets and spending have no tool. Errors before the protocol starts use the usual envelope. The limit is 120 requests per minute for each connection, and 256 KB for each request.
         */
        post: operations["postMcp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/mcp-connections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List the AI assistants that are connected
         * @description Family manager or admin. Disconnected ones are left out. `effectivePermissions` is what is left of `permissions` under the member's current role.
         */
        get: operations["getMcpConnections"];
        put?: never;
        /**
         * Connect an AI assistant and get its secret
         * @description Family manager or admin. The assistant acts as `memberId`, who needs a login and can't have more rights than the person making the request. The secret is only in this response: the server keeps its hash. It works for the MCP endpoint and nowhere else in this API. Permission to change an area includes seeing it.
         */
        post: operations["postMcpConnections"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/mcp-connections/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Disconnect an AI assistant
         * @description Family manager or admin. The secret stops working at once and can't be restored.
         */
        delete: operations["deleteMcpConnectionsById"];
        options?: never;
        head?: never;
        /**
         * Rename a connection or change what it can do
         * @description Family manager or admin, with at least the rights of the connection's family member. Applies from the assistant's next request.
         */
        patch: operations["patchMcpConnectionsById"];
        trace?: never;
    };
    "/assistant-actions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List what AI assistants changed
         * @description Family manager or admin. Newest first. Only changes are logged, not what an assistant looked at. A nightly job keeps 90 days and at most 1,000 entries.
         */
        get: operations["getAssistantActions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/polls": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List polls, open ones first
         * @description At most 50: open ones, newest first, then the last to end. While a poll is open, only who has voted is shown, plus the signed-in person's own vote (not in kiosk mode). The counts come when it ends.
         */
        get: operations["getPolls"];
        put?: never;
        /**
         * Start a poll (family_manager+)
         * @description A choice is text, or `{ recipeId }` for a recipe, which gives it the recipe's name.
         */
        post: operations["postPolls"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/polls/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a poll and its votes (family_manager+) */
        delete: operations["deletePollsById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/polls/{id}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * End a poll now (family_manager+)
         * @description Shows the result. A poll that has already ended stays as it is.
         */
        post: operations["postPollsByIdClose"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/polls/{id}/vote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Vote, or change a vote
         * @description One vote per family member. A kitchen screen and any login but a child's can vote for whoever is in front of it; a child's login only for that child.
         */
        put: operations["putPollsByIdVote"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/idle-screen": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What a kitchen screen shows when nobody touches it
         * @description The photos that aren't hidden, the last one added first, and the next calendar event in the next seven days, today included.
         */
        get: operations["getIdleScreen"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/photos": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List every photo, hidden ones too
         * @description The last one added first. A household keeps at most 500. Not for a child's login.
         */
        get: operations["getPhotos"];
        put?: never;
        /**
         * Add a photo
         * @description A JPEG, PNG or WebP file of at most 5MB, checked by its content. It is kept as it was sent, so make it small and take out its location first: the web app sends JPEG files of at most 1920 pixels, without any details. Not for a child's login.
         */
        post: operations["postPhotos"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/photos/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Delete a photo and its file
         * @description For whoever added it, and for a family_manager or admin.
         */
        delete: operations["deletePhotosById"];
        options?: never;
        head?: never;
        /**
         * Hide a photo from the kitchen screen, or show it again
         * @description For whoever added it, and for a family_manager or admin.
         */
        patch: operations["patchPhotosById"];
        trace?: never;
    };
    "/photos/{id}/image": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The picture itself
         * @description Unlike `/uploads`, this needs a login or a paired screen. A hidden photo answers 404 to a screen and to a child's login.
         */
        get: operations["getPhotosByIdImage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ActiveAiProviderRequest: {
            /** @enum {string} */
            provider: "gemini" | "openai" | "anthropic";
        };
        AddDashboardWidgetRequest: {
            widgetDefinitionId: string;
        };
        AdminUpdateUser: {
            name?: string;
            /** Format: email */
            email?: string | null;
            /** @enum {string} */
            role?: "admin" | "family_manager" | "household_member" | "child";
            password?: string;
        };
        AnthropicKeyRequest: {
            apiKey: string;
        };
        ApplyStarterPacks: {
            packs: {
                /** @enum {string} */
                id: "daily-basics" | "kitchen-helper" | "school-routine" | "bedroom-laundry" | "pet-care" | "outdoor" | "small-treats" | "big-goals" | "weekly-reset" | "weekend-trip" | "babysitter-notes" | "quick-weeknights" | "kid-favourites" | "vegetarian" | "slow-cooker" | "weekend-cooking";
                items?: string[];
            }[];
        };
        AssistantAction: {
            id: string;
            connectionId: string | null;
            connectionName: string;
            memberId: string | null;
            memberName: string | null;
            tool: string;
            summary: string;
            createdAt: string;
        };
        AuthTokens: {
            accessToken: string;
            refreshToken: string;
        };
        AvoidanceFlag: {
            memberId: string;
            memberName: string;
            avoidanceValue: string;
            /** @enum {string} */
            severity: "dislike" | "avoid";
            catalogId?: string | null;
            groupId?: string | null;
            matchedIngredientName?: string | null;
            unmatched?: boolean;
        };
        Avoidance: {
            id: string;
            memberId: string;
            avoidanceValue: string;
            reason: string | null;
            /** @enum {string} */
            severity: "dislike" | "avoid";
            catalogId?: string | null;
            groupId?: string | null;
            groupSlug?: string | null;
            needsReview?: boolean;
        };
        BackupEntry: {
            filename: string;
            sizeBytes: number;
            createdAt: string;
        };
        /** @enum {string} */
        BackupFrequency: "hourly" | "daily" | "weekly";
        BackupLastRun: {
            /** @enum {string|null} */
            status: "running" | "success" | "skipped" | "failed" | null;
            startedAt: string | null;
            finishedAt: string | null;
            durationMs: number | null;
            summary: string | null;
            error: string | null;
            /** @enum {string|null} */
            integrityStatus: "ok" | "failed" | null;
            latestSizeBytes: number | null;
        };
        BackupOverview: {
            settings: {
                enabled: boolean;
                /** @enum {string} */
                frequency: "hourly" | "daily" | "weekly";
                retentionCount: number;
                destinationDir: string | null;
                envBackupDir: string | null;
            };
            effectiveDestinationDir: string;
            defaultDestinationDir: string;
            sameDisk: boolean;
            sameDiskWarning: string | null;
            destinationWritable: boolean;
            destinationError: string | null;
            scheduleLabel: string;
            timeZone: string;
            nextRunAt: string | null;
            lastRun: {
                /** @enum {string|null} */
                status: "running" | "success" | "skipped" | "failed" | null;
                startedAt: string | null;
                finishedAt: string | null;
                durationMs: number | null;
                summary: string | null;
                error: string | null;
                /** @enum {string|null} */
                integrityStatus: "ok" | "failed" | null;
                latestSizeBytes: number | null;
            };
            backups: {
                filename: string;
                sizeBytes: number;
                createdAt: string;
            }[];
        };
        BackupSettings: {
            enabled: boolean;
            /** @enum {string} */
            frequency: "hourly" | "daily" | "weekly";
            retentionCount: number;
            destinationDir: string | null;
            envBackupDir: string | null;
        };
        BankTransaction: {
            id: string;
            memberId: string | null;
            /** @enum {string} */
            currency: "points" | "currency";
            amount: number;
            /** @enum {string} */
            transactionType: "redemption" | "payout" | "adjustment";
            rewardId: string | null;
            note: string | null;
            recordedByMemberId: string | null;
            createdAt: string;
        };
        BulkCreateAvoidances: {
            items: {
                catalogId?: string;
                groupId?: string;
                /**
                 * @default avoid
                 * @enum {string}
                 */
                severity?: "dislike" | "avoid";
                reason?: string;
            }[];
        };
        BulkFetchRecipeImagesRequest: {
            recipeIds?: string[];
        };
        BulkFetchRecipeImagesResponse: {
            updated: number;
            skipped: number;
            failed: number;
            totalMissing: number;
            remainingMissing: number;
        };
        CalendarEvent: {
            id: string;
            title: string;
            description: string | null;
            location: string | null;
            startAt: string;
            endAt: string;
            allDay: number;
            /** @enum {string|null} */
            sourceType: "meal_plan_entry" | "task" | null;
            sourceId: string | null;
            createdByMemberId: string | null;
            assignedMemberId: string | null;
            googleEventId: string | null;
            googleUpdatedAt: string | null;
            deletedAt: string | null;
            createdAt: string;
            updatedAt: string;
        };
        CalendarRange: {
            /** Format: date */
            start: string;
            /** Format: date */
            end: string;
        };
        CalendarSyncConflictDetail: {
            id: string;
            calendarEventId: string;
            resolvedAt: string;
            /** @enum {string} */
            keptSide: "local" | "google";
            discardedSnapshot: {
                title: string;
                startAt: string;
                endAt: string;
            };
            eventTitle: string;
        };
        CalendarSyncConflict: {
            id: string;
            calendarEventId: string;
            resolvedAt: string;
            /** @enum {string} */
            keptSide: "local" | "google";
            discardedSnapshot: {
                title: string;
                startAt: string;
                endAt: string;
            };
        };
        CalendarSyncErrorInfo: {
            /** @enum {string} */
            code: "auth_expired" | "not_linked" | "not_configured" | "rate_limited" | "api_error" | "unknown";
            message: string;
            needsReconnect: boolean;
        };
        CalendarSyncSettingsRequest: {
            enabled: boolean;
            calendarId?: string;
        };
        CalendarSyncStatus: {
            enabled: boolean;
            connected: boolean;
            /** @enum {string} */
            status: "ok" | "error" | "conflict" | "disabled" | "disconnected" | "idle";
            lastSyncedAt: string | null;
            lastAttemptAt: string | null;
            lastFullSyncAt: string | null;
            lastSummary: string | null;
            error: {
                /** @enum {string} */
                code: "auth_expired" | "not_linked" | "not_configured" | "rate_limited" | "api_error" | "unknown";
                message: string;
                needsReconnect: boolean;
            } | null;
            running: boolean;
            conflictCount: number;
            conflicts: {
                id: string;
                calendarEventId: string;
                resolvedAt: string;
                /** @enum {string} */
                keptSide: "local" | "google";
                discardedSnapshot: {
                    title: string;
                    startAt: string;
                    endAt: string;
                };
                eventTitle: string;
            }[];
        };
        CalendarViewPreference: {
            id: string;
            memberId: string;
            /** @enum {string} */
            defaultView: "day" | "week" | "month" | "agenda";
            filterEvents: boolean;
            filterMeals: boolean;
            filterTasks: boolean;
            filterChores: boolean;
            updatedAt: string | null;
        };
        CatalogItem: {
            id: string;
            name: string;
            nameNormalized: string;
            category: string;
            isBuiltin: number;
            groups?: {
                id: string;
                slug: string;
                name: string;
                isAllergen: number;
                isBuiltin: number;
                sortOrder: number;
                ingredientCount?: number;
            }[];
            groupIds?: string[];
        };
        ChoreAssignment: {
            id: string;
            choreId: string;
            memberId: string;
            /** @enum {string} */
            recurrence: "once" | "daily" | "weekly";
            recurrenceDays: number[] | null;
            turnOrder?: number;
            active: number;
            createdAt: string;
        };
        ChoreBoardItem: {
            chore: {
                id: string;
                name: string;
                icon: string | null;
                pointsValue: number | null;
                currencyValueCents: number | null;
                /** @enum {string} */
                rotationMode?: "none" | "per_completion" | "weekly";
                rotationIndex?: number;
                rotationAnchorDate?: string | null;
                active: number;
                createdByMemberId: string | null;
                createdAt: string;
                assignments?: {
                    id: string;
                    choreId: string;
                    memberId: string;
                    /** @enum {string} */
                    recurrence: "once" | "daily" | "weekly";
                    recurrenceDays: number[] | null;
                    turnOrder?: number;
                    active: number;
                    createdAt: string;
                }[];
            };
            assignmentId: string | null;
            memberId: string | null;
            recurrence: string;
            due: boolean;
            done: boolean;
            completionId?: string | null;
            completedByMemberId?: string | null;
            /** @enum {string} */
            rotationMode?: "none" | "per_completion" | "weekly";
            currentTurnMemberId?: string | null;
            rotationMembers?: string[];
        };
        ChoreCompletion: {
            id: string;
            choreId: string;
            completedByMemberId: string | null;
            completedOn: string;
            /** @enum {string} */
            rewardType: "points" | "currency";
            rewardAmount: number;
            createdAt: string;
        };
        Chore: {
            id: string;
            name: string;
            icon: string | null;
            pointsValue: number | null;
            currencyValueCents: number | null;
            /** @enum {string} */
            rotationMode?: "none" | "per_completion" | "weekly";
            rotationIndex?: number;
            rotationAnchorDate?: string | null;
            active: number;
            createdByMemberId: string | null;
            createdAt: string;
            assignments?: {
                id: string;
                choreId: string;
                memberId: string;
                /** @enum {string} */
                recurrence: "once" | "daily" | "weekly";
                recurrenceDays: number[] | null;
                turnOrder?: number;
                active: number;
                createdAt: string;
            }[];
        };
        ClaimDeviceRequest: {
            secret: string;
        };
        CreateAvoidance: {
            catalogId?: string;
            groupId?: string;
            avoidanceValue?: string;
            /** @enum {string} */
            severity: "dislike" | "avoid";
            reason?: string;
        };
        CreateCalendarEvent: {
            title: string;
            description?: string;
            location?: string;
            startAt: string;
            endAt: string;
            allDay?: number;
            assignedMemberId?: string | null;
        };
        CreateCatalogItem: {
            name: string;
            /** @enum {string} */
            category: "staple" | "spice" | "pantry" | "fresh" | "protein" | "grain" | "dairy" | "other";
            groupIds?: string[];
        };
        CreateChoreAssignment: {
            memberId: string;
            /**
             * @default once
             * @enum {string}
             */
            recurrence?: "once" | "daily" | "weekly";
            recurrenceDays?: number[];
            turnOrder?: number;
        };
        CreateChoreCompletion: {
            memberId: string;
            completedOn?: string;
        };
        CreateChore: {
            name: string;
            icon?: string;
            pointsValue?: number;
            currencyValueCents?: number;
            /** @enum {string} */
            rotationMode?: "none" | "per_completion" | "weekly";
            rotationAnchorDate?: string | null;
        };
        CreateDeviceResponse: {
            device: {
                id: string;
                name: string;
                addedByMemberId: string | null;
                addedByName: string | null;
                lastSeenAt: string | null;
                createdAt: string | null;
                /** @enum {string} */
                status: "pending" | "paired" | "expired";
                pendingExpiresAt: string | null;
            };
            code: string;
            setupUrl: string;
            expiresAt: string;
        };
        CreateDevice: {
            name: string;
        };
        CreateEntry: {
            dayOfWeek: number;
            /** @enum {string} */
            mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
            /** @enum {string} */
            entryKind: "recipe";
            recipeId: string;
        } | {
            dayOfWeek: number;
            /** @enum {string} */
            mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
            /** @enum {string} */
            entryKind: "leftovers";
            leftoverSourceEntryId: string;
        } | {
            dayOfWeek: number;
            /** @enum {string} */
            mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
            /** @enum {string} */
            entryKind: "freeform";
            freeformLabel: string;
        };
        CreateFamilyMember: {
            name: string;
            isKid: number;
            avatarColor?: string;
            icon?: string;
            /** @enum {string} */
            rewardPreference?: "points" | "currency";
            birthday?: string | null;
        };
        CreateKidsPick: {
            recipeId: string;
            memberId: string;
            weekStart: string;
        };
        CreateListItem: {
            label: string;
        };
        CreateList: {
            name: string;
            icon?: string;
        };
        CreateMcpConnectionResponse: {
            connection: {
                id: string;
                name: string;
                memberId: string;
                memberName: string;
                permissions: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
                effectivePermissions: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
                createdByMemberId: string | null;
                createdByName: string | null;
                lastUsedAt: string | null;
                createdAt: string;
            };
            secret: string;
        };
        CreateMcpConnection: {
            name: string;
            memberId: string;
            permissions: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
        };
        CreateMealRating: {
            rating: number;
            ratedBy: string;
            ratedByMemberId?: string | null;
            notes?: string;
            cookedOn?: string;
        };
        CreatePayoutRequest: {
            memberId: string;
            /** @enum {string} */
            currency: "points" | "currency";
            amount: number;
            note?: string;
            pin: string;
        };
        CreatePoll: {
            question: string;
            options: (string | {
                recipeId: string;
            })[];
            memberIds: string[];
            /** Format: date-time */
            closesAt?: string;
        };
        CreateRecipe: {
            name: string;
            description: string | null;
            instructions: string | null;
            servings: number;
            prepMinutes: number | null;
            cookMinutes: number | null;
            complexity: number | null;
            kidFriendly: number;
            cuisine: string | null;
            foodGroups: string[];
            tags: string[];
            source: string;
            imageUrl?: string | null;
        };
        CreateReward: {
            name: string;
            description?: string;
            /** @enum {string} */
            costType: "points" | "currency";
            cost: number;
            icon?: string;
        };
        CreateTask: {
            title: string;
            description?: string;
            dueAt?: string;
            assignedMemberId?: string;
        };
        CreateUser: {
            name: string;
            username: string;
            password: string;
            /** @enum {string} */
            role: "admin" | "family_manager" | "household_member" | "child";
            /** Format: email */
            email?: string | null;
            familyMemberId?: string;
        };
        CustomCode: string;
        DashboardWidgetLayoutEntry: {
            id: string;
            x: number;
            y: number;
            w: number;
            h: number;
        };
        DeviceRequestClaim: {
            /** @enum {string} */
            status: "waiting" | "paired";
        };
        DeviceRequest: {
            code: string;
            deviceLabel: string;
            expiresAt: string;
        };
        DeviceRequestStarted: {
            code: string;
            secret: string;
            expiresAt: string;
        };
        Device: {
            id: string;
            name: string;
            addedByMemberId: string | null;
            addedByName: string | null;
            lastSeenAt: string | null;
            createdAt: string | null;
            /** @enum {string} */
            status: "pending" | "paired" | "expired";
            pendingExpiresAt: string | null;
        };
        DigitizeEventRequest: {
            text?: string;
            imageBase64?: string;
            imageMimeType?: string;
        };
        DigitizedEvent: {
            title: string;
            description: string | null;
            location: string | null;
            startAt: string;
            endAt: string;
            allDay: boolean;
        };
        FamilyMember: {
            id: string;
            name: string;
            isKid: number;
            avatarColor: string;
            icon: string | null;
            avatarUrl?: string | null;
            userId: string | null;
            /** @enum {string|null} */
            rewardPreference: "points" | "currency" | null;
            birthday: string | null;
            createdAt: string;
            avoidances?: {
                id: string;
                memberId: string;
                avoidanceValue: string;
                reason: string | null;
                /** @enum {string} */
                severity: "dislike" | "avoid";
                catalogId?: string | null;
                groupId?: string | null;
                groupSlug?: string | null;
                needsReview?: boolean;
            }[];
        };
        ForgotPasswordRequest: {
            identifier: string;
        };
        GeminiKeyRequest: {
            apiKey: string;
        };
        GenerateRecipeRequest: {
            prompt: string;
            /** @default [] */
            constraints?: string[];
            /** @default any */
            cuisine?: string;
            /** @default [] */
            excludeRecipeNames?: string[];
        };
        GeneratedRecipe: {
            name: string;
            description: string;
            servings: number;
            prep_minutes: number;
            cook_minutes: number;
            complexity: number;
            kid_friendly: boolean;
            cuisine: string;
            food_groups: string[];
            tags: string[];
            ingredients: {
                name: string;
                quantity: string;
                /** @enum {string} */
                category: "staple" | "spice" | "pantry" | "fresh" | "protein" | "grain" | "dairy" | "other";
                optional: boolean;
            }[];
            instructions: string;
        };
        Household: {
            timeZone: string;
            currency: string;
            theme: {
                /** @enum {string} */
                surface: "warm" | "neutral" | "cool";
                accent: string;
                /** @enum {string} */
                corners: "sharp" | "soft" | "round";
                /** @enum {string} */
                mode: "light" | "dark" | "auto";
            };
        };
        IdleScreen: {
            photoIds: string[];
            nextEvent: {
                title: string;
                startAt: string;
                allDay: boolean;
            } | null;
        };
        IdleScreenSettings: {
            delayMinutes: number;
            night: {
                from: string;
                to: string;
            } | null;
        };
        ImportRecipeUrlAiResponse: {
            recipe: {
                name: string;
                description: string | null;
                instructions: string | null;
                servings: number;
                prepMinutes: number | null;
                cookMinutes: number | null;
                complexity: number | null;
                kidFriendly: number;
                cuisine: string | null;
                foodGroups: string[];
                tags: string[];
                source: string;
                sourceUrl: string;
                imageUrl: string | null;
                ingredients: {
                    raw: string;
                    name: string;
                    quantity: string | null;
                    catalogMatch: {
                        id: string;
                        name: string;
                        nameNormalized: string;
                        category: string;
                        isBuiltin: number;
                        groups?: {
                            id: string;
                            slug: string;
                            name: string;
                            isAllergen: number;
                            isBuiltin: number;
                            sortOrder: number;
                            ingredientCount?: number;
                        }[];
                        groupIds?: string[];
                    } | null;
                }[];
            };
            /** @enum {string} */
            extractionMethod: "json-ld" | "ai";
        };
        ImportRecipeUrlRequest: {
            url: string;
        };
        ImportRecipeUrlResponse: {
            recipe: {
                name: string;
                description: string | null;
                instructions: string | null;
                servings: number;
                prepMinutes: number | null;
                cookMinutes: number | null;
                complexity: number | null;
                kidFriendly: number;
                cuisine: string | null;
                foodGroups: string[];
                tags: string[];
                source: string;
                sourceUrl: string;
                imageUrl: string | null;
                ingredients: {
                    raw: string;
                    name: string;
                    quantity: string | null;
                    catalogMatch: {
                        id: string;
                        name: string;
                        nameNormalized: string;
                        category: string;
                        isBuiltin: number;
                        groups?: {
                            id: string;
                            slug: string;
                            name: string;
                            isAllergen: number;
                            isBuiltin: number;
                            sortOrder: number;
                            ingredientCount?: number;
                        }[];
                        groupIds?: string[];
                    } | null;
                }[];
            };
            /** @enum {string} */
            extractionMethod: "json-ld";
        };
        ImportedRecipeDraft: {
            name: string;
            description: string | null;
            instructions: string | null;
            servings: number;
            prepMinutes: number | null;
            cookMinutes: number | null;
            complexity: number | null;
            kidFriendly: number;
            cuisine: string | null;
            foodGroups: string[];
            tags: string[];
            source: string;
            sourceUrl: string;
            imageUrl: string | null;
            ingredients: {
                raw: string;
                name: string;
                quantity: string | null;
                catalogMatch: {
                    id: string;
                    name: string;
                    nameNormalized: string;
                    category: string;
                    isBuiltin: number;
                    groups?: {
                        id: string;
                        slug: string;
                        name: string;
                        isAllergen: number;
                        isBuiltin: number;
                        sortOrder: number;
                        ingredientCount?: number;
                    }[];
                    groupIds?: string[];
                } | null;
            }[];
        };
        ImportedRecipeIngredient: {
            raw: string;
            name: string;
            quantity: string | null;
            catalogMatch: {
                id: string;
                name: string;
                nameNormalized: string;
                category: string;
                isBuiltin: number;
                groups?: {
                    id: string;
                    slug: string;
                    name: string;
                    isAllergen: number;
                    isBuiltin: number;
                    sortOrder: number;
                    ingredientCount?: number;
                }[];
                groupIds?: string[];
            } | null;
        };
        IngredientGroup: {
            id: string;
            slug: string;
            name: string;
            isAllergen: number;
            isBuiltin: number;
            sortOrder: number;
            ingredientCount?: number;
        };
        Ingredient: {
            id: string;
            recipeId: string;
            catalogId: string;
            componentId: string | null;
            quantity: string | null;
            optional: number;
            name: string;
            nameNormalized: string;
            category: string;
        };
        JobSchedule: {
            /** @enum {string} */
            kind: "interval";
            everyMinutes: number;
        } | {
            /** @enum {string} */
            kind: "daily";
            hour: number;
            minute: number;
        } | {
            /** @enum {string} */
            kind: "weekly";
            dayOfWeek: number;
            hour: number;
            minute: number;
        };
        KidsPick: {
            id: string;
            recipeId: string;
            memberId: string;
            weekStart: string;
            createdAt: string;
        };
        KidsPickWithRecipe: {
            id: string;
            recipeId: string;
            memberId: string;
            memberName: string;
            recipe: {
                id: string;
                name: string;
                description: string | null;
                instructions: string | null;
                servings: number;
                prepMinutes: number | null;
                cookMinutes: number | null;
                complexity: number | null;
                kidFriendly: number;
                cuisine: string | null;
                foodGroups: string[];
                tags: string[];
                source: string;
                imageUrl: string | null;
                createdByMemberId: string | null;
                createdAt: string;
                updatedAt: string;
                avgRating?: number | null;
                avoidanceFlags?: {
                    memberId: string;
                    memberName: string;
                    avoidanceValue: string;
                    /** @enum {string} */
                    severity: "dislike" | "avoid";
                    catalogId?: string | null;
                    groupId?: string | null;
                    matchedIngredientName?: string | null;
                    unmatched?: boolean;
                }[];
            } | null;
        };
        ListItem: {
            id: string;
            listId: string;
            label: string;
            checked: number;
            sortOrder: number;
            addedByMemberId: string | null;
            createdAt: string;
        };
        List: {
            id: string;
            name: string;
            icon: string | null;
            active: number;
            createdByMemberId: string | null;
            createdAt: string;
            items?: {
                id: string;
                listId: string;
                label: string;
                checked: number;
                sortOrder: number;
                addedByMemberId: string | null;
                createdAt: string;
            }[];
        };
        LoginRequest: {
            username: string;
            password: string;
        };
        McpConnection: {
            id: string;
            name: string;
            memberId: string;
            memberName: string;
            permissions: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
            effectivePermissions: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
            createdByMemberId: string | null;
            createdByName: string | null;
            lastUsedAt: string | null;
            createdAt: string;
        };
        MealPlanEntry: {
            id: string;
            planId: string;
            recipeId: string | null;
            dayOfWeek: number;
            /** @enum {string} */
            mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
            /** @enum {string} */
            entryKind: "recipe" | "leftovers" | "freeform";
            leftoverSourceEntryId: string | null;
            freeformLabel: string | null;
            complexityOverride: number | null;
            gcalEventId: string | null;
            recipe?: {
                id: string;
                name: string;
                description: string | null;
                instructions: string | null;
                servings: number;
                prepMinutes: number | null;
                cookMinutes: number | null;
                complexity: number | null;
                kidFriendly: number;
                cuisine: string | null;
                foodGroups: string[];
                tags: string[];
                source: string;
                imageUrl: string | null;
                createdByMemberId: string | null;
                createdAt: string;
                updatedAt: string;
                avgRating?: number | null;
                avoidanceFlags?: {
                    memberId: string;
                    memberName: string;
                    avoidanceValue: string;
                    /** @enum {string} */
                    severity: "dislike" | "avoid";
                    catalogId?: string | null;
                    groupId?: string | null;
                    matchedIngredientName?: string | null;
                    unmatched?: boolean;
                }[];
            };
            leftoverSourceRecipeName?: string | null;
        };
        MealPlan: {
            id: string;
            weekStart: string;
            createdBy: string | null;
            notes: string | null;
            createdAt: string;
        };
        MealRating: {
            id: string;
            recipeId: string;
            rating: number;
            ratedBy: string;
            ratedByMemberId: string | null;
            notes: string | null;
            cookedOn: string | null;
            createdAt: string;
        };
        MemberBalance: {
            memberId: string;
            points: number;
            currencyCents: number;
        };
        NavOrientation: {
            /** @enum {string} */
            navOrientation: "auto" | "vertical" | "horizontal";
        };
        NotificationChoice: {
            type: string;
            label: string;
            description: string;
            enabled: boolean;
        };
        Notification: {
            id: string;
            memberId: string;
            type: string;
            title: string;
            body: string | null;
            linkHref: string | null;
            sourceType: string | null;
            sourceId: string | null;
            readAt: string | null;
            createdAt: string | null;
        };
        OpenAIKeyRequest: {
            apiKey: string;
        };
        PairDevice: {
            code?: string;
            token?: string;
        };
        PairedDevice: {
            device: {
                id: string;
                name: string;
            };
        };
        PexelsKeyRequest: {
            apiKey: string;
        };
        PexelsPhoto: {
            id: number;
            url: string;
            thumbnail: string;
            photographer: string;
        };
        Photo: {
            id: string;
            takenAt: string | null;
            hidden: boolean;
            addedByMemberId: string | null;
            createdAt: string;
        };
        Poll: {
            id: string;
            question: string;
            closesAt: string | null;
            open: boolean;
            createdByMemberId: string | null;
            createdAt: string;
            options: {
                id: string;
                label: string;
                votes: number | null;
                won: boolean;
                recipeId: string | null;
                avoidanceFlags: {
                    memberId: string;
                    memberName: string;
                    avoidanceValue: string;
                    /** @enum {string} */
                    severity: "dislike" | "avoid";
                    catalogId?: string | null;
                    groupId?: string | null;
                    matchedIngredientName?: string | null;
                    unmatched?: boolean;
                }[];
            }[];
            voters: {
                memberId: string;
                voted: boolean;
            }[];
            myOptionId: string | null;
        };
        RecipeComponent: {
            id: string;
            recipeId: string;
            role: string;
            label: string;
            swappable: number;
            sortOrder: number;
        };
        Recipe: {
            id: string;
            name: string;
            description: string | null;
            instructions: string | null;
            servings: number;
            prepMinutes: number | null;
            cookMinutes: number | null;
            complexity: number | null;
            kidFriendly: number;
            cuisine: string | null;
            foodGroups: string[];
            tags: string[];
            source: string;
            imageUrl: string | null;
            createdByMemberId: string | null;
            createdAt: string;
            updatedAt: string;
            avgRating?: number | null;
            avoidanceFlags?: {
                memberId: string;
                memberName: string;
                avoidanceValue: string;
                /** @enum {string} */
                severity: "dislike" | "avoid";
                catalogId?: string | null;
                groupId?: string | null;
                matchedIngredientName?: string | null;
                unmatched?: boolean;
            }[];
        };
        RedeemRewardRequest: {
            memberId: string;
            pin: string;
        };
        ReorderDashboardWidgetsRequest: {
            layout: {
                id: string;
                x: number;
                y: number;
                w: number;
                h: number;
            }[];
        };
        ResetPasswordRequest: {
            token: string;
            newPassword: string;
        };
        Reward: {
            id: string;
            name: string;
            description: string | null;
            /** @enum {string} */
            costType: "points" | "currency";
            cost: number;
            icon: string | null;
            active: number;
            createdByMemberId: string | null;
            createdAt: string;
        };
        RunBackupResponse: {
            job: {
                id: string;
                name: string;
                description: string;
                schedule: {
                    /** @enum {string} */
                    kind: "interval";
                    everyMinutes: number;
                } | {
                    /** @enum {string} */
                    kind: "daily";
                    hour: number;
                    minute: number;
                } | {
                    /** @enum {string} */
                    kind: "weekly";
                    dayOfWeek: number;
                    hour: number;
                    minute: number;
                };
                scheduleLabel: string;
                timeZone: string;
                /** @enum {string|null} */
                lastStatus: "running" | "success" | "skipped" | "failed" | null;
                lastStartedAt: string | null;
                lastFinishedAt: string | null;
                lastDurationMs: number | null;
                lastSummary: string | null;
                lastError: string | null;
                nextRunAt: string;
                running: boolean;
            };
            overview: {
                settings: {
                    enabled: boolean;
                    /** @enum {string} */
                    frequency: "hourly" | "daily" | "weekly";
                    retentionCount: number;
                    destinationDir: string | null;
                    envBackupDir: string | null;
                };
                effectiveDestinationDir: string;
                defaultDestinationDir: string;
                sameDisk: boolean;
                sameDiskWarning: string | null;
                destinationWritable: boolean;
                destinationError: string | null;
                scheduleLabel: string;
                timeZone: string;
                nextRunAt: string | null;
                lastRun: {
                    /** @enum {string|null} */
                    status: "running" | "success" | "skipped" | "failed" | null;
                    startedAt: string | null;
                    finishedAt: string | null;
                    durationMs: number | null;
                    summary: string | null;
                    error: string | null;
                    /** @enum {string|null} */
                    integrityStatus: "ok" | "failed" | null;
                    latestSizeBytes: number | null;
                };
                backups: {
                    filename: string;
                    sizeBytes: number;
                    createdAt: string;
                }[];
            };
        };
        SaveDashboardLayoutRequest: {
            widgets: {
                widgetDefinitionId: string;
                x: number;
                y: number;
                w: number;
                h: number;
            }[];
        };
        ScheduledJob: {
            id: string;
            name: string;
            description: string;
            schedule: {
                /** @enum {string} */
                kind: "interval";
                everyMinutes: number;
            } | {
                /** @enum {string} */
                kind: "daily";
                hour: number;
                minute: number;
            } | {
                /** @enum {string} */
                kind: "weekly";
                dayOfWeek: number;
                hour: number;
                minute: number;
            };
            scheduleLabel: string;
            timeZone: string;
            /** @enum {string|null} */
            lastStatus: "running" | "success" | "skipped" | "failed" | null;
            lastStartedAt: string | null;
            lastFinishedAt: string | null;
            lastDurationMs: number | null;
            lastSummary: string | null;
            lastError: string | null;
            nextRunAt: string;
            running: boolean;
        };
        SetShoppingCheck: {
            weekStart: string;
            catalogId: string;
            checked: boolean;
        };
        ShoppingCheckState: {
            weekStart: string;
            catalogId: string;
            checked: boolean;
            checkedAt: string | null;
            checkedByMemberId: string | null;
        };
        ShoppingItem: {
            name: string;
            quantity: string;
            category: string;
            ambiguous: boolean;
            sourceRecipes: string[];
            catalogId?: string;
            checked?: boolean;
            checkedAt?: string | null;
            checkedByMemberId?: string | null;
        };
        ShoppingList: {
            weekStart: string;
            needToBuy: {
                name: string;
                quantity: string;
                category: string;
                ambiguous: boolean;
                sourceRecipes: string[];
                catalogId?: string;
                checked?: boolean;
                checkedAt?: string | null;
                checkedByMemberId?: string | null;
            }[];
            checkPantry: {
                name: string;
                quantity: string;
                category: string;
                ambiguous: boolean;
                sourceRecipes: string[];
                catalogId?: string;
                checked?: boolean;
                checkedAt?: string | null;
                checkedByMemberId?: string | null;
            }[];
        };
        SkipTurnResponse: {
            choreId: string;
            rotationIndex: number;
            currentTurnMemberId: string | null;
        };
        SmtpSettingsRequest: {
            host: string;
            port: number;
            user: string;
            password: string;
            from: string;
            secure: boolean;
        };
        StarterPacksResult: {
            chores: number;
            rewards: number;
            lists: number;
            recipes: number;
        };
        Task: {
            id: string;
            title: string;
            description: string | null;
            dueAt: string | null;
            assignedMemberId: string | null;
            completedAt: string | null;
            createdByMemberId: string | null;
            createdAt: string;
        };
        ThemeSettings: {
            /** @enum {string} */
            surface: "warm" | "neutral" | "cool";
            accent: string;
            /** @enum {string} */
            corners: "sharp" | "soft" | "round";
            /** @enum {string} */
            mode: "light" | "dark" | "auto";
        };
        UnifiedCalendarItem: {
            /** @enum {string} */
            kind: "event";
            id: string;
            title: string;
            date: string;
            allDay: boolean;
            memberId: string | null;
        } | {
            /** @enum {string} */
            kind: "meal";
            id: string;
            title: string;
            date: string;
            mealSlot: string;
            recipeId: string | null;
            /** @enum {string} */
            entryKind: "recipe" | "leftovers" | "freeform";
        } | {
            /** @enum {string} */
            kind: "task";
            id: string;
            title: string;
            date: string;
            completed: boolean;
            memberId: string | null;
        } | {
            /** @enum {string} */
            kind: "chore";
            id: string;
            title: string;
            date: string;
            memberId: string | null;
            done: boolean;
        };
        UpdateAvoidance: {
            catalogId?: string | null;
            groupId?: string | null;
            /** @enum {string} */
            severity?: "dislike" | "avoid";
            reason?: string | null;
        };
        UpdateBackupSettings: {
            enabled?: boolean;
            /** @enum {string} */
            frequency?: "hourly" | "daily" | "weekly";
            retentionCount?: number;
            destinationDir?: string | null;
        };
        UpdateCalendarEvent: {
            title?: string;
            description?: string;
            location?: string;
            startAt?: string;
            endAt?: string;
            allDay?: number;
            assignedMemberId?: string | null;
        };
        UpdateCalendarViewPreference: {
            /** @enum {string} */
            defaultView?: "day" | "week" | "month" | "agenda";
            filterEvents?: boolean;
            filterMeals?: boolean;
            filterTasks?: boolean;
            filterChores?: boolean;
        };
        UpdateCheckRunResponse: {
            job: {
                id: string;
                name: string;
                description: string;
                schedule: {
                    /** @enum {string} */
                    kind: "interval";
                    everyMinutes: number;
                } | {
                    /** @enum {string} */
                    kind: "daily";
                    hour: number;
                    minute: number;
                } | {
                    /** @enum {string} */
                    kind: "weekly";
                    dayOfWeek: number;
                    hour: number;
                    minute: number;
                };
                scheduleLabel: string;
                timeZone: string;
                /** @enum {string|null} */
                lastStatus: "running" | "success" | "skipped" | "failed" | null;
                lastStartedAt: string | null;
                lastFinishedAt: string | null;
                lastDurationMs: number | null;
                lastSummary: string | null;
                lastError: string | null;
                nextRunAt: string;
                running: boolean;
            };
            status: {
                currentVersion: string;
                /** @enum {string} */
                channel: "stable" | "prerelease";
                enabled: boolean;
                updateAvailable: boolean;
                latestVersion: string | null;
                latestTag: string | null;
                latestIsPrerelease: boolean | null;
                releaseNotesUrl: string | null;
                publishedAt: string | null;
                lastCheckedAt: string | null;
                /** @enum {string|null} */
                lastOutcome: "up_to_date" | "update_available" | "unavailable" | "skipped" | null;
                lastNote: string | null;
                nextCheckAt: string | null;
            };
        };
        UpdateCheckSettings: {
            enabled: boolean;
        };
        UpdateChoreAssignment: {
            /** @enum {string} */
            recurrence?: "once" | "daily" | "weekly";
            recurrenceDays?: number[] | null;
            turnOrder?: number;
            active?: number;
        };
        UpdateChore: {
            name?: string;
            icon?: string;
            pointsValue?: number | null;
            currencyValueCents?: number | null;
            /** @enum {string} */
            rotationMode?: "none" | "per_completion" | "weekly";
            rotationIndex?: number;
            rotationAnchorDate?: string | null;
            active?: number;
        };
        UpdateDashboardWidgetConfigRequest: {
            configJson: string | null;
        };
        UpdateEntry: {
            dayOfWeek?: number;
            /** @enum {string} */
            mealSlot?: "breakfast" | "lunch" | "dinner" | "snack";
        };
        UpdateFamilyMember: {
            name?: string;
            isKid?: number;
            avatarColor?: string;
            icon?: string;
            /** @enum {string} */
            rewardPreference?: "points" | "currency";
            birthday?: string | null;
        };
        UpdateListItem: {
            label?: string;
            checked?: number;
            sortOrder?: number;
        };
        UpdateList: {
            name?: string;
            icon?: string;
            active?: number;
        };
        UpdateMcpConnection: {
            name?: string;
            permissions?: ("calendar:read" | "meals:read" | "meals:write" | "recipes:read" | "recipes:write" | "lists:read" | "lists:write" | "tasks:read" | "tasks:write" | "chores:read" | "chores:write" | "balances:read" | "delete")[];
        };
        UpdateNotificationChoice: {
            /** @enum {string} */
            type: "chore_completed" | "reward_redeemed" | "task_due" | "dinner_tonight" | "backup_failed" | "calendar_sync_failed" | "app_update";
            enabled: boolean;
        };
        UpdatePhoto: {
            hidden: boolean;
        };
        UpdateProfile: {
            name?: string;
            /** Format: email */
            email?: string | null;
            currentPassword?: string;
            newPassword?: string;
        };
        UpdateRecipe: {
            name?: string;
            description?: string | null;
            instructions?: string | null;
            servings?: number;
            prepMinutes?: number | null;
            cookMinutes?: number | null;
            complexity?: number | null;
            kidFriendly?: number;
            cuisine?: string | null;
            foodGroups?: string[];
            tags?: string[];
            source?: string;
            imageUrl?: string | null;
        };
        UpdateReward: {
            name?: string;
            description?: string;
            /** @enum {string} */
            costType?: "points" | "currency";
            cost?: number;
            icon?: string;
            active?: number;
        };
        UpdateSettings: {
            [key: string]: string;
        };
        UpdateStatus: {
            currentVersion: string;
            /** @enum {string} */
            channel: "stable" | "prerelease";
            enabled: boolean;
            updateAvailable: boolean;
            latestVersion: string | null;
            latestTag: string | null;
            latestIsPrerelease: boolean | null;
            releaseNotesUrl: string | null;
            publishedAt: string | null;
            lastCheckedAt: string | null;
            /** @enum {string|null} */
            lastOutcome: "up_to_date" | "update_available" | "unavailable" | "skipped" | null;
            lastNote: string | null;
            nextCheckAt: string | null;
        };
        UpdateTask: {
            title?: string;
            description?: string;
            dueAt?: string | null;
            assignedMemberId?: string | null;
            completedAt?: string | null;
        };
        User: {
            id: string;
            name: string;
            username: string;
            role: string;
            /** Format: email */
            email: string | null;
            avatarUrl: string | null;
        };
        VotePoll: {
            memberId: string;
            optionId: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    postAuthLogin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    username: string;
                    password: string;
                };
            };
        };
        responses: {
            /** @description Authenticated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            accessToken: string;
                            refreshToken: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Invalid username or password */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postAuthLogout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    refreshToken: string;
                };
            };
        };
        responses: {
            /** @description Logged out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postAuthLogoutWeb: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Logged out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getAuthMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The authenticated user */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["User"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchAuthMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    /** Format: email */
                    email?: string | null;
                    currentPassword?: string;
                    newPassword?: string;
                };
            };
        };
        responses: {
            /** @description Updated profile */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["User"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing/invalid token, or currentPassword was wrong */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The request conflicts with existing state */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postAuthRefresh: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    refreshToken: string;
                };
            };
        };
        responses: {
            /** @description New token pair */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            accessToken: string;
                            refreshToken: string;
                            /** @description When the new refresh token ends (ISO 8601) */
                            refreshExpiresAt: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Invalid or expired refresh token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postAuthForgotPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    identifier: string;
                };
            };
        };
        responses: {
            /** @description Request accepted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postAuthResetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                    newPassword: string;
                };
            };
        };
        responses: {
            /** @description Password reset */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Reset link is invalid or has expired */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postAuthVerifyPin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    pin: string;
                };
            };
        };
        responses: {
            /** @description Verification result (valid: false, not an error, if the PIN is wrong) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            valid: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description PIN_LOCKED — too many incorrect Kids Mode PIN attempts. Five wrong attempts within 15 minutes from one device (login + client address) lock that device for 5 minutes; twenty across the household lock every device for 15 minutes. Repeated lockouts double, up to 1 hour per device and 24 hours household-wide. A correct PIN clears that device's count and the household's recent failures; setting a new PIN (POST /settings/kids-pin) clears everything. While locked, even the correct PIN is rejected. */
            429: {
                headers: {
                    /** @description Seconds until PIN checks are accepted again */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example PIN_LOCKED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getUsers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All users, each with its linked family_members row if any */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: (components["schemas"]["User"] & {
                            createdAt: string;
                            familyMember: components["schemas"]["FamilyMember"] | null;
                        })[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postUsers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    username: string;
                    password: string;
                    /** @enum {string} */
                    role: "admin" | "family_manager" | "household_member" | "child";
                    /** Format: email */
                    email?: string | null;
                    familyMemberId?: string;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["User"] & {
                            createdAt: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description familyMemberId doesn't exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Username already taken, or familyMemberId already has a login */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    deleteUsersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Would delete the last remaining admin */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    patchUsersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    /** Format: email */
                    email?: string | null;
                    /** @enum {string} */
                    role?: "admin" | "family_manager" | "household_member" | "child";
                    password?: string;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["User"] & {
                            createdAt: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Would demote the last remaining admin */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postUsersByIdSignOut: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Signed out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getFamilyMembers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All family members */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: (components["schemas"]["FamilyMember"] & {
                            avoidances: components["schemas"]["Avoidance"][];
                        })[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postFamilyMembers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    isKid: number;
                    avatarColor?: string;
                    icon?: string;
                    /** @enum {string} */
                    rewardPreference?: "points" | "currency";
                    birthday?: string | null;
                };
            };
        };
        responses: {
            /** @description Created — avoidances is always [] at creation */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["FamilyMember"] & {
                            avoidances: components["schemas"]["Avoidance"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteFamilyMembersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description This family member has a login */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    patchFamilyMembersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    isKid?: number;
                    avatarColor?: string;
                    icon?: string;
                    /** @enum {string} */
                    rewardPreference?: "points" | "currency";
                    birthday?: string | null;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["FamilyMember"] & {
                            avoidances: components["schemas"]["Avoidance"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postFamilyMembersByIdAvatar: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Avatar image file */
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    image: string;
                };
            };
        };
        responses: {
            /** @description Uploaded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            avatarUrl: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteFamilyMembersByIdAvatar: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Removed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getFamilyMembersByIdAvoidances: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The member's avoidances (empty array if none or if id doesn't exist) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Avoidance"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postFamilyMembersByIdAvoidances: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    catalogId?: string;
                    groupId?: string;
                    avoidanceValue?: string;
                    /** @enum {string} */
                    severity: "dislike" | "avoid";
                    reason?: string;
                };
            };
        };
        responses: {
            /** @description Updated existing linked avoidance */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Avoidance"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Avoidance"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postFamilyMembersByIdAvoidancesBulk: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    items: {
                        catalogId?: string;
                        groupId?: string;
                        /**
                         * @default avoid
                         * @enum {string}
                         */
                        severity?: "dislike" | "avoid";
                        reason?: string;
                    }[];
                };
            };
        };
        responses: {
            /** @description Saved avoidances */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Avoidance"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteFamilyMembersByIdAvoidancesByAvoidanceId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                avoidanceId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchFamilyMembersByIdAvoidancesByAvoidanceId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                avoidanceId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    catalogId?: string | null;
                    groupId?: string | null;
                    /** @enum {string} */
                    severity?: "dislike" | "avoid";
                    reason?: string | null;
                };
            };
        };
        responses: {
            /** @description Updated avoidance */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Avoidance"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getFamilyMembersByIdBalance: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Computed balance */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MemberBalance"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postFamilyMembersByIdPayout: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    memberId: string;
                    /** @enum {string} */
                    currency: "points" | "currency";
                    amount: number;
                    note?: string;
                    pin: string;
                };
            };
        };
        responses: {
            /** @description Recorded transaction */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BankTransaction"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Incorrect PIN */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description PIN_LOCKED — too many incorrect Kids Mode PIN attempts. Five wrong attempts within 15 minutes from one device (login + client address) lock that device for 5 minutes; twenty across the household lock every device for 15 minutes. Repeated lockouts double, up to 1 hour per device and 24 hours household-wide. A correct PIN clears that device's count and the household's recent failures; setting a new PIN (POST /settings/kids-pin) clears everything. While locked, even the correct PIN is rejected. */
            429: {
                headers: {
                    /** @description Seconds until PIN checks are accepted again */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example PIN_LOCKED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getRecipes: {
        parameters: {
            query?: {
                /** @description Substring match against recipe name */
                search?: string;
                cuisine?: string;
                /** @description Integer 1-5, as a string query param */
                complexity_min?: string;
                /** @description Integer 1-5, as a string query param */
                complexity_max?: string;
                /** @description "0" or "1" */
                kid_friendly?: string;
                /** @description Matches a single entry inside the stored foodGroups JSON array */
                food_group?: string;
                /** @description Defaults to 1 */
                page?: string;
                /** @description Defaults to 20, capped at 100 */
                limit?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Paginated recipe list */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            items: components["schemas"]["Recipe"][];
                            total: number;
                            page: number;
                            limit: number;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    description: string | null;
                    instructions: string | null;
                    servings: number;
                    prepMinutes: number | null;
                    cookMinutes: number | null;
                    complexity: number | null;
                    kidFriendly: number;
                    cuisine: string | null;
                    foodGroups: string[];
                    tags: string[];
                    source: string;
                    imageUrl?: string | null;
                    /** @default [] */
                    components?: {
                        role: string;
                        label: string;
                        swappable?: boolean;
                        sortOrder?: number;
                    }[];
                    /** @default [] */
                    ingredients?: {
                        catalogId: string;
                        componentIndex?: number | null;
                        quantity?: string | null;
                        optional?: boolean;
                    }[];
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Recipe"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipesImportUrl: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    url: string;
                };
            };
        };
        responses: {
            /** @description Extracted recipe draft */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            recipe: {
                                name: string;
                                description: string | null;
                                instructions: string | null;
                                servings: number;
                                prepMinutes: number | null;
                                cookMinutes: number | null;
                                complexity: number | null;
                                kidFriendly: number;
                                cuisine: string | null;
                                foodGroups: string[];
                                tags: string[];
                                source: string;
                                sourceUrl: string;
                                imageUrl: string | null;
                                ingredients: {
                                    raw: string;
                                    name: string;
                                    quantity: string | null;
                                    catalogMatch: {
                                        id: string;
                                        name: string;
                                        nameNormalized: string;
                                        category: string;
                                        isBuiltin: number;
                                        groups?: {
                                            id: string;
                                            slug: string;
                                            name: string;
                                            isAllergen: number;
                                            isBuiltin: number;
                                            sortOrder: number;
                                            ingredientCount?: number;
                                        }[];
                                        groupIds?: string[];
                                    } | null;
                                }[];
                            };
                            /** @enum {string} */
                            extractionMethod: "json-ld";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Invalid or disallowed URL (VALIDATION_ERROR) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Non-HTML response, oversized page, too many redirects, upstream error, or no readable schema.org Recipe found */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RECIPE_IMPORT_FAILED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Could not reach the web address */
            502: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RECIPE_IMPORT_FAILED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Request timed out */
            504: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RECIPE_IMPORT_FAILED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipesImagesBulkFetch: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    recipeIds?: string[];
                };
            };
        };
        responses: {
            /** @description Bulk fetch summary */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            updated: number;
                            skipped: number;
                            failed: number;
                            totalMissing: number;
                            remainingMissing: number;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Invalid request body (VALIDATION_ERROR) or Pexels API key is not configured (IMAGES_NOT_CONFIGURED) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipesImportUrlAi: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    url: string;
                };
            };
        };
        responses: {
            /** @description Extracted recipe draft */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            recipe: {
                                name: string;
                                description: string | null;
                                instructions: string | null;
                                servings: number;
                                prepMinutes: number | null;
                                cookMinutes: number | null;
                                complexity: number | null;
                                kidFriendly: number;
                                cuisine: string | null;
                                foodGroups: string[];
                                tags: string[];
                                source: string;
                                sourceUrl: string;
                                imageUrl: string | null;
                                ingredients: {
                                    raw: string;
                                    name: string;
                                    quantity: string | null;
                                    catalogMatch: {
                                        id: string;
                                        name: string;
                                        nameNormalized: string;
                                        category: string;
                                        isBuiltin: number;
                                        groups?: {
                                            id: string;
                                            slug: string;
                                            name: string;
                                            isAllergen: number;
                                            isBuiltin: number;
                                            sortOrder: number;
                                            ingredientCount?: number;
                                        }[];
                                        groupIds?: string[];
                                    } | null;
                                }[];
                            };
                            /** @enum {string} */
                            extractionMethod: "json-ld" | "ai";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Invalid or disallowed URL (VALIDATION_ERROR), or no AI provider is configured (AI_NOT_CONFIGURED) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Non-HTML response, oversized page, too many redirects, upstream error, no recipe found (RECIPE_IMPORT_FAILED), or unreadable AI response (AI_PARSE_FAILED) */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Could not reach the web address */
            502: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RECIPE_IMPORT_FAILED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Page fetch or AI extraction timed out */
            504: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RECIPE_IMPORT_FAILED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getRecipesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Recipe detail */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Recipe"] & {
                            components: components["schemas"]["RecipeComponent"][];
                            ingredients: components["schemas"]["Ingredient"][];
                            ratings: components["schemas"]["MealRating"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteRecipesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchRecipesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateRecipe"];
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Recipe"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipesByIdImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Image file */
        requestBody: {
            content: {
                "multipart/form-data": {
                    /**
                     * Format: binary
                     * @description JPEG, PNG, or WebP, max 5MB
                     */
                    image: string;
                };
            };
        };
        responses: {
            /** @description Uploaded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            imageUrl: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing `image` field, file bytes are not a supported JPEG/PNG/WebP image, or file over 5MB (see error.message) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getRecipesByIdRatings: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Ratings for this recipe */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealRating"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRecipesByIdRatings: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    rating: number;
                    ratedBy: string;
                    ratedByMemberId?: string | null;
                    notes?: string;
                    cookedOn?: string;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealRating"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getIngredientGroups: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Ingredient groups with ingredient counts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["IngredientGroup"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCatalog: {
        parameters: {
            query?: {
                search?: string;
                category?: string;
                groupId?: string;
                /** @description Defaults to 20 when searching or 500 when browsing, capped at 500 */
                limit?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matching catalog items */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CatalogItem"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postCatalog: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    /** @enum {string} */
                    category: "staple" | "spice" | "pantry" | "fresh" | "protein" | "grain" | "dairy" | "other";
                    groupIds?: string[];
                };
            };
        };
        responses: {
            /** @description Already existed — returning the existing item */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CatalogItem"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CatalogItem"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getKidsPicks: {
        parameters: {
            query: {
                week_start: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Picks for the given week, with member name and full recipe joined in */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["KidsPickWithRecipe"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postKidsPicks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    recipeId: string;
                    memberId: string;
                    weekStart: string;
                };
            };
        };
        responses: {
            /** @description Already existed — returning the existing pick */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["KidsPick"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["KidsPick"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteKidsPicksById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getMealPlans: {
        parameters: {
            query: {
                /** @description Must be a Monday (ISO date, YYYY-MM-DD). */
                week_start: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The week's plan, created if it didn't exist */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealPlan"] & {
                            entries: components["schemas"]["MealPlanEntry"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description week_start is missing or is not a Monday */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchMealPlansByPlanId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    notes?: string | null;
                };
            };
        };
        responses: {
            /** @description Updated plan */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealPlan"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postMealPlansByPlanIdEntries: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateEntry"];
            };
        };
        responses: {
            /** @description Created entry */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealPlanEntry"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Meal plan, recipe or leftovers source not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    deleteMealPlansByPlanIdEntriesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Entry not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    patchMealPlansByPlanIdEntriesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateEntry"];
            };
        };
        responses: {
            /** @description Updated entry */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealPlanEntry"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Entry not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postMealPlansByPlanIdAutofill: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    /** @description If true, deletes and replaces any existing dinner entries for the week; if false, only fills days that have no dinner entry yet. */
                    overwriteExisting: boolean;
                };
            };
        };
        responses: {
            /** @description Newly created dinner entries (may be empty) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MealPlanEntry"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Meal plan not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getMealPlansByPlanIdExport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description An .ics calendar file */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/calendar": string;
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getShoppingList: {
        parameters: {
            query: {
                /** @description Must be a Monday (ISO date, YYYY-MM-DD). */
                week_start: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Aggregated shopping list for the week */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ShoppingList"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description week_start is required */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putShoppingListChecks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["SetShoppingCheck"];
            };
        };
        responses: {
            /** @description Updated check state for the item and week */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ShoppingCheckState"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Ingredient not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getChores: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All chores */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: (components["schemas"]["Chore"] & {
                            assignments: components["schemas"]["ChoreAssignment"][];
                        })[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postChores: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    icon?: string;
                    pointsValue?: number;
                    currencyValueCents?: number;
                    /** @enum {string} */
                    rotationMode?: "none" | "per_completion" | "weekly";
                    rotationAnchorDate?: string | null;
                };
            };
        };
        responses: {
            /** @description Created, with an empty assignments array */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Chore"] & {
                            assignments: components["schemas"]["ChoreAssignment"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getChoresById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The chore */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Chore"] & {
                            assignments: components["schemas"]["ChoreAssignment"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteChoresById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchChoresById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    icon?: string;
                    pointsValue?: number | null;
                    currencyValueCents?: number | null;
                    /** @enum {string} */
                    rotationMode?: "none" | "per_completion" | "weekly";
                    rotationIndex?: number;
                    rotationAnchorDate?: string | null;
                    active?: number;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Chore"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getChoresByIdAssignments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description This chore's assignments */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ChoreAssignment"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postChoresByIdAssignments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    memberId: string;
                    /**
                     * @default once
                     * @enum {string}
                     */
                    recurrence?: "once" | "daily" | "weekly";
                    recurrenceDays?: number[];
                    turnOrder?: number;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ChoreAssignment"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Chore not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description This chore is already assigned to that member — update the existing assignment instead */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    deleteChoresByIdAssignmentsByAssignmentId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchChoresByIdAssignmentsByAssignmentId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    recurrence?: "once" | "daily" | "weekly";
                    recurrenceDays?: number[] | null;
                    turnOrder?: number;
                    active?: number;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ChoreAssignment"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postChoresByIdComplete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    memberId: string;
                    completedOn?: string;
                };
            };
        };
        responses: {
            /** @description Completion logged */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ChoreCompletion"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Chore not found, or memberId doesn't reference an existing family member */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    deleteChoresByIdCompletionsByCompletionId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                completionId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Completion undone */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postChoresByIdSkipTurn: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Turn skipped */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["SkipTurnResponse"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getChoresBoard: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Today's chore board plus the family roster */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            items: components["schemas"]["ChoreBoardItem"][];
                            members: components["schemas"]["FamilyMember"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getRewards: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All rewards */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reward"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRewards: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    description?: string;
                    /** @enum {string} */
                    costType: "points" | "currency";
                    cost: number;
                    icon?: string;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reward"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getRewardsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The reward */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reward"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteRewardsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchRewardsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    description?: string;
                    /** @enum {string} */
                    costType?: "points" | "currency";
                    cost?: number;
                    icon?: string;
                    active?: number;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reward"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postRewardsByIdRedeem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    memberId: string;
                    pin: string;
                };
            };
        };
        responses: {
            /** @description Redemption recorded */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BankTransaction"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Body failed validation, the reward is retired, or the member's balance doesn't cover the cost */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Incorrect PIN (checked before any reward or member lookup) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Reward not found, or memberId doesn't reference an existing family member */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description PIN_LOCKED — too many incorrect Kids Mode PIN attempts. Five wrong attempts within 15 minutes from one device (login + client address) lock that device for 5 minutes; twenty across the household lock every device for 15 minutes. Repeated lockouts double, up to 1 hour per device and 24 hours household-wide. A correct PIN clears that device's count and the household's recent failures; setting a new PIN (POST /settings/kids-pin) clears everything. While locked, even the correct PIN is rejected. */
            429: {
                headers: {
                    /** @description Seconds until PIN checks are accepted again */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example PIN_LOCKED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarEvents: {
        parameters: {
            query?: {
                /** @description Inclusive ISO start bound */
                start?: string;
                /** @description Inclusive ISO end bound */
                end?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matching standalone events, filtered by startAt if start/end given */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarEvent"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postCalendarEvents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    title: string;
                    description?: string;
                    location?: string;
                    startAt: string;
                    endAt: string;
                    allDay?: number;
                    assignedMemberId?: string | null;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarEvent"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarEventsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The event */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarEvent"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteCalendarEventsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchCalendarEventsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    title?: string;
                    description?: string;
                    location?: string;
                    startAt?: string;
                    endAt?: string;
                    allDay?: number;
                    assignedMemberId?: string | null;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarEvent"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarEventsExport: {
        parameters: {
            query?: {
                /** @description Inclusive start date (YYYY-MM-DD) */
                start?: string;
                /** @description Inclusive end date (YYYY-MM-DD) */
                end?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description An .ics calendar file */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/calendar": string;
                };
            };
            /** @description VALIDATION_ERROR - start/end must be YYYY-MM-DD */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Writable Google calendars */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            summary: string;
                            primary: boolean;
                        }[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description CALENDAR_ERROR — Google account not linked, token expired/revoked, or the Google API call failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarSyncStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current Google Calendar sync status and recent conflicts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarSyncStatus"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postCalendarSync: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @description ISO date of the Monday starting the week to push
                     * @example 2026-07-13
                     */
                    weekStart: string;
                };
            };
        };
        responses: {
            /** @description Sync attempt counters */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            synced: number;
                            failed: number;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description VALIDATION_ERROR (missing/invalid weekStart) or CALENDAR_ERROR (sanitized message for unlinked account, expired/revoked token, missing OAuth config, rate limit, or Google API failure) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarUnified: {
        parameters: {
            query: {
                /** @description First day (YYYY-MM-DD) */
                start: string;
                /** @description Last day, included (YYYY-MM-DD). At most 62 days in all */
                end: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Unified, date-sorted items */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["UnifiedCalendarItem"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description VALIDATION_ERROR — start and end must be dates (YYYY-MM-DD), in order, and cover 62 days or fewer */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getCalendarViewPreference: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The member's preference, or defaults */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarViewPreference"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putCalendarViewPreference: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    defaultView?: "day" | "week" | "month" | "agenda";
                    filterEvents?: boolean;
                    filterMeals?: boolean;
                    filterTasks?: boolean;
                    filterChores?: boolean;
                };
            };
        };
        responses: {
            /** @description The saved preference */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CalendarViewPreference"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description NOT_FOUND — no family member profile linked to this account */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getTasks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All tasks */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Task"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postTasks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    title: string;
                    description?: string;
                    dueAt?: string;
                    assignedMemberId?: string;
                };
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Task"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getTasksById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The task */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Task"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteTasksById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchTasksById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    title?: string;
                    description?: string;
                    dueAt?: string | null;
                    assignedMemberId?: string | null;
                    completedAt?: string | null;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Task"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getHealth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Service is up */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @example ok */
                            status: string;
                            version: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getHousehold: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Household details */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            timeZone: string;
                            currency: string;
                            theme: {
                                /** @enum {string} */
                                surface: "warm" | "neutral" | "cool";
                                accent: string;
                                /** @enum {string} */
                                corners: "sharp" | "soft" | "round";
                                /** @enum {string} */
                                mode: "light" | "dark" | "auto";
                            };
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getGoogleAuthByNextauth: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nextauth: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description NextAuth-handled response (often a redirect in practice) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    postGoogleAuthByNextauth: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nextauth: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description NextAuth-handled response (often a redirect in practice) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    postAiGenerate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["GenerateRecipeRequest"];
            };
        };
        responses: {
            /** @description Generated and validated recipe, plus the raw Gemini text */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            recipe: {
                                name: string;
                                description: string;
                                instructions: string;
                                servings: number;
                                prepMinutes: number;
                                cookMinutes: number;
                                complexity: number;
                                kidFriendly: number;
                                cuisine: string;
                                foodGroups: string[];
                                tags: string[];
                                /** @enum {string} */
                                source: "ai";
                                ingredients: {
                                    name: string;
                                    quantity: string;
                                    category: string;
                                    optional: boolean;
                                    catalogMatch?: unknown;
                                }[];
                            };
                            raw: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed (VALIDATION_ERROR), or no AI provider is configured or the provider request failed or returned no text (AI_NOT_CONFIGURED — see POST /settings/gemini-key) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Gemini responded, but its output wasn't valid JSON or didn't match the expected recipe shape (AI_PARSE_FAILED) — `data.raw` carries Gemini's raw text so the client can show it */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            raw: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postAiDigitizeEvent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["DigitizeEventRequest"];
            };
        };
        responses: {
            /** @description Extracted event, plus the raw Gemini text */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            event: components["schemas"]["DigitizedEvent"];
                            raw: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed (VALIDATION_ERROR — e.g. neither text nor an image was provided), or no AI provider is configured or the provider request failed or returned no text (AI_NOT_CONFIGURED) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Gemini responded, but its output wasn't valid JSON or didn't match the expected event shape (AI_PARSE_FAILED) */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            raw: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    getImagesSearch: {
        parameters: {
            query: {
                query: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matching photos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PexelsPhoto"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description `query` param missing (VALIDATION_ERROR), or no Pexels API key is configured / the Pexels request failed (IMAGES_NOT_CONFIGURED) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getLists: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All active lists, each with its items array */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["List"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postLists: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateList"];
            };
        };
        responses: {
            /** @description Created (starts with an empty items array) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            name: string;
                            icon: string | null;
                            createdByMemberId: string | null;
                            items: components["schemas"]["ListItem"][];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getListsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The list */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["List"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteListsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchListsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateList"];
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["List"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postListsByIdItems: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateListItem"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            listId: string;
                            label: string;
                            sortOrder: number;
                            addedByMemberId: string | null;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description List not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteListsByIdItemsByItemId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                itemId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Item not found (wrong id/itemId pair, or doesn't belong to that list) */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchListsByIdItemsByItemId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                itemId: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateListItem"];
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ListItem"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Item not found (wrong id/itemId pair, or doesn't belong to that list) */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postProfileAvatar: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Avatar image file */
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    image: string;
                };
            };
        };
        responses: {
            /** @description Uploaded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            avatarUrl: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description No `image` file provided, file bytes are not a supported JPEG/PNG/WebP image, or the file exceeds 5MB (all VALIDATION_ERROR) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteProfileAvatar: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Reverted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getUploadsAvatarsByFilename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The image bytes, served with a long-lived Cache-Control (immutable) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/*": string;
                };
            };
            /** @description No such valid image file — plain-text "Not found" body, not the JSON envelope */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getUploadsMembersByFilename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The image bytes, served with a long-lived Cache-Control (immutable) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/*": string;
                };
            };
            /** @description No such valid image file — plain-text "Not found" body, not the JSON envelope */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getUploadsRecipesByFilename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The image bytes, served with a long-lived Cache-Control (immutable) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/*": string;
                };
            };
            /** @description No such valid image file — plain-text "Not found" body, not the JSON envelope */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description key -> value map of non-sensitive settings */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            [key: string]: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSettings"];
            };
        };
        responses: {
            /** @description Updated key -> value map of non-sensitive settings */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            [key: string]: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description CONFLICT: the time zone can't change while the calendar syncs */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsGeminiKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["GeminiKeyRequest"];
            };
        };
        responses: {
            /** @description `valid: false` if the key failed validation (not an error) — otherwise stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            valid: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsGeminiKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cleared */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsOpenaiKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["OpenAIKeyRequest"];
            };
        };
        responses: {
            /** @description `valid: false` if the key failed validation (not an error) — otherwise stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            valid: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsOpenaiKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cleared */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsAnthropicKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnthropicKeyRequest"];
            };
        };
        responses: {
            /** @description `valid: false` if the key failed validation (not an error) — otherwise stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            valid: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsAnthropicKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cleared */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getSettingsActiveProvider: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The active provider */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {string} */
                            provider: "gemini" | "openai" | "anthropic";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putSettingsActiveProvider: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActiveAiProviderRequest"];
            };
        };
        responses: {
            /** @description The newly-active provider */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {string} */
                            provider: "gemini" | "openai" | "anthropic";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putSettingsCalendarSync: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    enabled: boolean;
                    calendarId?: string;
                };
            };
        };
        responses: {
            /** @description The settings now in use */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            enabled: boolean;
                            calendarId: string | null;
                            ownerName: string | null;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description VALIDATION_ERROR (no calendarId, or a calendar this admin can't change) or CALENDAR_ERROR (Google isn't connected, or refused the request) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description CONFLICT: a sync is running now */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getSettingsNavOrientation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The member's nav orientation preference */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["NavOrientation"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putSettingsNavOrientation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["NavOrientation"];
            };
        };
        responses: {
            /** @description The saved preference */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["NavOrientation"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description NOT_FOUND — no family member profile linked to this account */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
        };
    };
    postSettingsPexelsKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["PexelsKeyRequest"];
            };
        };
        responses: {
            /** @description `valid: false` if the key failed validation (not an error) — otherwise stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            valid: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsPexelsKey: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cleared */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getSettingsGoogleOauth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current credential source */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            source: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsGoogleOauth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    clientId: string;
                    clientSecret: string;
                };
            };
        };
        responses: {
            /** @description Stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {string} */
                            source: "database";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsGoogleOauth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Source after clearing (typically the env-var fallback) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            source: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsKidsPin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    pin: string;
                };
            };
        };
        responses: {
            /** @description PIN set */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            success: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getSettingsSmtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configuration status */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            configured: boolean;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsSmtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["SmtpSettingsRequest"];
            };
        };
        responses: {
            /** @description Stored */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {boolean} */
                            configured: true;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteSettingsSmtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cleared */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {boolean} */
                            configured: false;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsSmtpTest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Test email sent */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {boolean} */
                            sent: true;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description The admin's account has no email set, or SMTP isn't configured / the send failed (both VALIDATION_ERROR) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postSettingsFactoryReset: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    mode: "data-only" | "full";
                    /** @enum {string} */
                    confirm: "RESET";
                };
            };
        };
        responses: {
            /** @description Reset completed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @enum {string} */
                            mode: "data-only" | "full";
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing/invalid mode, or confirm wasn't exactly "RESET" (VALIDATION_ERROR) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description A calendar sync is running, so nothing was deleted (CONFLICT) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getDashboardLayout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The member's dashboard layout */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            layoutId?: string;
                            widgets: {
                                id: string;
                                widgetDefinitionId: string;
                                label: string;
                                sortOrder: number;
                                gridX: number | null;
                                gridY: number | null;
                                widthCols: number | null;
                                heightRows: number | null;
                                configJson: string | null;
                            }[];
                            catalog: {
                                id: string;
                                label: string;
                                defaultWidthCols: number;
                                defaultHeightRows: number;
                            }[];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putDashboardLayout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    widgets: {
                        widgetDefinitionId: string;
                        x: number;
                        y: number;
                        w: number;
                        h: number;
                    }[];
                };
            };
        };
        responses: {
            /** @description The saved dashboard */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            layoutId: string;
                            widgets: {
                                id: string;
                                widgetDefinitionId: string;
                                sortOrder: number;
                                gridX: number | null;
                                gridY: number | null;
                                widthCols: number | null;
                                heightRows: number | null;
                                configJson: string | null;
                            }[];
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getDashboardWeather: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current forecast, or null if unavailable */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            temperatureC: number;
                            weatherCode: number;
                            isDay: boolean;
                        } | null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putDashboardLayoutReorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    layout: {
                        id: string;
                        x: number;
                        y: number;
                        w: number;
                        h: number;
                    }[];
                };
            };
        };
        responses: {
            /** @description Reorder applied */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDashboardLayoutWidgets: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    widgetDefinitionId: string;
                };
            };
        };
        responses: {
            /** @description The newly added widget row */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            layoutId: string;
                            widgetDefinitionId: string;
                            sortOrder: number;
                            gridX: number;
                            gridY: number;
                            widthCols: number;
                            heightRows: number;
                            label: string;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteDashboardLayoutWidgetsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Widget removed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchDashboardLayoutWidgetsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    configJson: string | null;
                };
            };
        };
        responses: {
            /** @description Config updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            configJson: string | null;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getNotifications: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The notifications */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notification"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postNotificationsByIdRead: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Marked read, or there is no such notification */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postNotificationsReadAll: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description All unread notifications marked read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getNotificationsPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The kinds */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            type: string;
                            label: string;
                            description: string;
                            enabled: boolean;
                        }[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putNotificationsPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    type: "chore_completed" | "reward_redeemed" | "task_due" | "dinner_tonight" | "backup_failed" | "calendar_sync_failed" | "app_update";
                    enabled: boolean;
                };
            };
        };
        responses: {
            /** @description All the kinds, after the change */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            type: string;
                            label: string;
                            description: string;
                            enabled: boolean;
                        }[];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postStarterPacks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": {
                    packs: {
                        /** @enum {string} */
                        id: "daily-basics" | "kitchen-helper" | "school-routine" | "bedroom-laundry" | "pet-care" | "outdoor" | "small-treats" | "big-goals" | "weekly-reset" | "weekend-trip" | "babysitter-notes" | "quick-weeknights" | "kid-favourites" | "vegetarian" | "slow-cooker" | "weekend-cooking";
                        items?: string[];
                    }[];
                };
            };
        };
        responses: {
            /** @description How many of each were created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            chores: number;
                            rewards: number;
                            lists: number;
                            recipes: number;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getJobs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Scheduled jobs with current state */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ScheduledJob"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postJobsByIdRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Updated job state after the run finishes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ScheduledJob"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The request conflicts with existing state */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getBackups: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current backup overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BackupOverview"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchBackups: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Backup settings fields to update */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBackupSettings"];
            };
        };
        responses: {
            /** @description Updated backup overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BackupOverview"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postBackupsRun: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Completed backup job state and refreshed overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["RunBackupResponse"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The request conflicts with existing state */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getBackupsByFilenameDownload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Gzipped POSIX ustar backup archive */
            200: {
                headers: {
                    /** @description Attachment header with the validated archive filename */
                    "Content-Disposition"?: string;
                    /** @description Always nosniff */
                    "X-Content-Type-Options"?: string;
                    /** @description Always no-store */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/gzip": string;
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getUpdates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current update status */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["UpdateStatus"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchUpdates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Update-check preference */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCheckSettings"];
            };
        };
        responses: {
            /** @description Updated status */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["UpdateStatus"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postUpdatesCheck: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Completed update-check job state and status */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["UpdateCheckRunResponse"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The request conflicts with existing state */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getDevices: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The household's screens, newest first */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Device"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDevices: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDevice"];
            };
        };
        responses: {
            /** @description The new screen, its code and its setup link */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CreateDeviceResponse"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteDevicesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Removed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDevicesPair: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["PairDevice"];
            };
        };
        responses: {
            /** @description This browser is now a kitchen screen */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PairedDevice"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The code or link is wrong, expired or already used */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Too many wrong codes */
            429: {
                headers: {
                    /** @description Seconds until a code is accepted again */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RATE_LIMITED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDevicesRequests: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The code to show, and the secret to claim the screen with */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["DeviceRequestStarted"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Too many tablets are asking at once */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RATE_LIMITED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDevicesRequestsClaim: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClaimDeviceRequest"];
            };
        };
        responses: {
            /** @description Still waiting, or now a kitchen screen */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["DeviceRequestClaim"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The request has expired, or its screen was removed */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getDevicesRequestsByCode: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The tablet that is waiting with this code */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["DeviceRequest"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postDevicesRequestsByCodeApprove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDevice"];
            };
        };
        responses: {
            /** @description The new screen, `pending` until the tablet has collected its access */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Device"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postMcp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description A JSON-RPC message */
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    jsonrpc: "2.0";
                    method: string;
                } & {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            /** @description A JSON-RPC response, as JSON or as one server-sent event for clients of older MCP versions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        jsonrpc: "2.0";
                    } & {
                        [key: string]: unknown;
                    };
                    "text/event-stream": string;
                };
            };
            /** @description A notification was received */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Not one valid message */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The secret is missing, wrong or was disconnected */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Sent by a web page from another address */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The Accept header leaves out application/json or text/event-stream */
            406: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description The request is larger than 256 KB */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The Content-Type isn't application/json */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description More than 120 requests in a minute */
            429: {
                headers: {
                    /** @description Seconds to wait */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example RATE_LIMITED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getMcpConnections: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Working connections, newest first */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["McpConnection"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postMcpConnections: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateMcpConnection"];
            };
        };
        responses: {
            /** @description The new connection and its secret */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CreateMcpConnectionResponse"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deleteMcpConnectionsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Disconnected */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchMcpConnectionsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateMcpConnection"];
            };
        };
        responses: {
            /** @description The changed connection */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["McpConnection"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getAssistantActions: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of changes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            items: components["schemas"]["AssistantAction"][];
                            total: number;
                            page: number;
                            limit: number;
                        };
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getPolls: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Polls */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Poll"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postPolls: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePoll"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Poll"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description A family member in `memberIds` or a recipe in `options` doesn't exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deletePollsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postPollsByIdClose: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The poll, with its result */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Poll"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    putPollsByIdVote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["VotePoll"];
            };
        };
        responses: {
            /** @description The poll, with the vote recorded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Poll"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description This person can't vote in this poll, or a child voted for someone else */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The poll or choice doesn't exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The poll has ended */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getIdleScreen: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Photos and the next event */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["IdleScreen"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getPhotos: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Photos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Photo"][];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    postPhotos: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description The photo */
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    image: string;
                    /** Format: date-time */
                    takenAt?: string;
                };
            };
        };
        responses: {
            /** @description Added */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Photo"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Authenticated, but the account's role doesn't permit this action */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description There are 500 photos already */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    deletePhotosById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: Record<string, never>;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Someone else added it, and the login is below family_manager */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description The file is in use. Nothing was deleted */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example CONFLICT */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    patchPhotosById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description Request body */
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdatePhoto"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Photo"];
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        } | null;
                    };
                };
            };
            /** @description Validation failed — see error.message for the Zod issue */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example VALIDATION_ERROR */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description Someone else added it, and the login is below family_manager */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example FORBIDDEN */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
    getPhotosByIdImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The image bytes. Only the browser that asked may cache them. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/*": string;
                };
            };
            /** @description Missing, expired, or invalid access token */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example UNAUTHORIZED */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
            /** @description No resource exists with the given id */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                        error: {
                            /** @example NOT_FOUND */
                            code: string;
                            message: string;
                        };
                    };
                };
            };
        };
    };
}
