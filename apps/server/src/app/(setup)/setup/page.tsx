"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { COMMON_ALLERGEN_SLUGS } from "@home-cms/shared";
import { completeSetup } from "./actions";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import {
  StarterPackPicker,
  recommendedPacks,
  toPackRequest,
  type PackSelection,
} from "@/components/starter-pack-picker";

type Step = 1 | 2 | 3 | 4;
type AllergenSlug = (typeof COMMON_ALLERGEN_SLUGS)[number];
type Person = { key: number; name: string; isKid: boolean; avoidGroupSlugs: AllergenSlug[] };

const ALLERGEN_LABELS: Record<AllergenSlug, string> = {
  dairy: "Dairy",
  eggs: "Eggs",
  peanuts: "Peanuts",
  "tree-nuts": "Tree nuts",
  shellfish: "Shellfish",
  fish: "Fish",
  gluten: "Gluten & wheat",
  soy: "Soy",
  sesame: "Sesame",
};

const PACK_GROUPS = [
  { kind: "chores", label: "Chores" },
  { kind: "rewards", label: "Rewards" },
  { kind: "lists", label: "Lists" },
] as const;

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [householdName, setHouseholdName] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [people, setPeople] = useState<Person[]>([{ key: 0, name: "", isKid: false, avoidGroupSlugs: [] }]);
  const [packs, setPacks] = useState<PackSelection>(recommendedPacks);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updatePerson(key: number, change: Partial<Person>) {
    setPeople((prev) => prev.map((person) => (person.key === key ? { ...person, ...change } : person)));
  }

  function togglePersonAllergen(key: number, slug: AllergenSlug) {
    setPeople((prev) =>
      prev.map((person) => {
        if (person.key !== key) return person;
        const has = person.avoidGroupSlugs.includes(slug);
        return {
          ...person,
          avoidGroupSlugs: has
            ? person.avoidGroupSlugs.filter((s) => s !== slug)
            : [...person.avoidGroupSlugs, slug],
        };
      }),
    );
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    const formData = new FormData();
    formData.set("householdName", householdName);
    formData.set("name", name);
    formData.set("username", username);
    formData.set("email", email);
    formData.set("password", password);
    const family = people.filter((person) => person.name.trim());
    formData.set(
      "family",
      JSON.stringify(
        family.map(({ name, isKid, avoidGroupSlugs }) => ({
          name: name.trim(),
          isKid,
          avoidGroupSlugs,
        })),
      ),
    );
    formData.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    formData.set("starterPacks", JSON.stringify(toPackRequest(packs)));
    const result = await completeSetup(formData).catch(() => ({ error: "Something went wrong. Try again." }));
    if ("error" in result) {
      setSubmitting(false);
      setError(result.error);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <AuthCard title="Welcome to Home CMS" description={`Step ${step} of 4`} width={step === 4 ? "lg" : "md"}>
      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Field label="What should we call your household?">
            {(c) => (
              <Input {...c} value={householdName} onChange={(e) => setHouseholdName(e.target.value)} placeholder="Our Family" />
            )}
          </Field>
          <Button className="w-full" disabled={!householdName.trim()} onClick={() => setStep(2)}>
            Next
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Field label="Your name">
            {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Username">
            {(c) => <Input {...c} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />}
          </Field>
          <Field label="Email" helper="Optional, for password recovery">
            {(c) => <Input {...c} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label="Password">
            {(c) => (
              <Input
                {...c}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              className="w-full"
              disabled={!name.trim() || !username.trim() || password.length < 8}
              onClick={() => setStep(3)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Who else lives with you? You&apos;re already on the list. They don&apos;t need a login, and you can add
            them later.
          </p>
          <ul className="space-y-4">
            {people.map((person, index) => (
              <li key={person.key} className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center gap-3">
                  <Input
                    aria-label={`Name of person ${index + 1}`}
                    placeholder="Name"
                    maxLength={100}
                    value={person.name}
                    onChange={(e) => updatePerson(person.key, { name: e.target.value })}
                  />
                  <label className="flex min-h-(--touch-target) shrink-0 items-center gap-2 text-sm">
                    <Checkbox
                      aria-label={`${person.name.trim() || `Person ${index + 1}`} is a child`}
                      checked={person.isKid}
                      onCheckedChange={(checked) => updatePerson(person.key, { isKid: checked === true })}
                    />
                    Child
                  </label>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Foods to avoid (optional)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_ALLERGEN_SLUGS.map((slug) => (
                      <FilterChip
                        key={slug}
                        pressed={person.avoidGroupSlugs.includes(slug)}
                        onPressedChange={() => togglePersonAllergen(person.key, slug)}
                      >
                        {ALLERGEN_LABELS[slug]}
                      </FilterChip>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            size="sm"
            disabled={people.length >= 20}
            onClick={() =>
              setPeople((prev) => [
                ...prev,
                { key: prev.length, name: "", isKid: prev[prev.length - 1].isKid, avoidGroupSlugs: [] },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Add another person
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button className="w-full" onClick={() => setStep(4)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Pick what fits <span className="font-medium text-foreground">{householdName}</span>. You can change or
            delete anything later, and some easy recipes are already in.
          </p>
          {PACK_GROUPS.map(({ kind, label }) => (
            <section key={kind} className="space-y-2" aria-label={label}>
              <h2 className="text-base font-medium">{label}</h2>
              <StarterPackPicker kind={kind} value={packs} onChange={setPacks} />
            </section>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setStep(3)} disabled={submitting}>
              Back
            </Button>
            <Button className="w-full" onClick={handleSubmit} loading={submitting}>
              {submitting ? "Creating..." : "Finish setup"}
            </Button>
          </div>
        </div>
      )}
    </AuthCard>
  );
}
