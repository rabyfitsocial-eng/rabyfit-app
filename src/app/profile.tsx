import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Logo } from "@/components/Logo";
import {
  Button,
  Card,
  Chip,
  Divider,
  Metric,
  Screen,
  Section,
  T,
} from "@/components/ui";
import { APP_NAME } from "@/config/brand";
import { DEFAULT_WEIGHT_STEPS } from "@/lib/training";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

const STEP_EQUIPMENT = [
  "barbell",
  "machines",
  "dumbbells",
  "kettlebell",
] as const;
const STEP_OPTIONS: Record<(typeof STEP_EQUIPMENT)[number], number[]> = {
  barbell: [1, 2.5, 5],
  machines: [1, 2.5, 5, 10],
  dumbbells: [1, 2, 2.5],
  kettlebell: [2, 4, 8],
};

export default function Profile() {
  const {
    t,
    lang,
    profile,
    settings,
    setSettings,
    resetAll,
    completeOnboarding,
    cloudAvailable,
    account,
    visionSets,
    clearVisionSets,
  } = useApp();
  const [confirm, setConfirm] = useState<null | "revoke" | "delete">(null);
  const wipe = () => {
    resetAll();
    router.replace("/onboarding");
  };

  return (
    <Screen
      eyebrow={profile ? t(`goals.${profile.goal}`) : undefined}
      title={t("profile.title")}
      showHeaderActions={false}
      onBack={() => router.back()}
    >
      {profile && (
        <Card>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.lg,
              alignItems: "center",
            }}
          >
            <Metric
              small
              label={t("profile.perWeek")}
              value={`${profile.daysPerWeek}×`}
            />
            <Divider vertical />
            <Metric
              small
              label={t("profile.perSession")}
              value={String(profile.sessionMinutes)}
              unit={t("common.min")}
            />
          </View>
          <T muted>
            {t(`lifestyles.${profile.lifestyle}`)}
            {profile.sportCategory !== "none"
              ? ` · ${profile.sportDetail ? t(`sportDetails.${profile.sportDetail}`) : t(`sportCategories.${profile.sportCategory}`)}`
              : ""}
          </T>
          <Button
            title={t("profile.editProfile")}
            variant="ghost"
            onPress={() => router.push("/onboarding")}
          />
        </Card>
      )}

      <Section title={t("profile.settings")}>
        <Card style={{ gap: spacing.md }}>
          <T variant="h3">{t("profile.language")}</T>
          <View
            style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}
          >
            <Chip
              label={t("profile.system")}
              selected={settings.language === "system"}
              onPress={() => setSettings({ language: "system" })}
            />
            <Chip
              label="Deutsch"
              selected={settings.language === "de"}
              onPress={() => setSettings({ language: "de" })}
            />
            <Chip
              label="English"
              selected={settings.language === "en"}
              onPress={() => setSettings({ language: "en" })}
            />
          </View>
          <Divider />
          <T variant="h3">{t("profile.theme")}</T>
          <View
            style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}
          >
            <Chip
              label={t("profile.system")}
              selected={settings.theme === "system"}
              onPress={() => setSettings({ theme: "system" })}
            />
            <Chip
              label={t("profile.dark")}
              selected={settings.theme === "dark"}
              onPress={() => setSettings({ theme: "dark" })}
            />
            <Chip
              label={t("profile.light")}
              selected={settings.theme === "light"}
              onPress={() => setSettings({ theme: "light" })}
            />
          </View>
          <Divider />
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: settings.vision !== false }}
            onPress={() => setSettings({ vision: settings.vision === false })}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="h3">{t("vision.settingTitle")}</T>
                <T variant="small" muted>
                  {t("vision.settingText")}
                </T>
              </View>
              <T variant="label" accent>
                {settings.vision !== false ? t("vision.on") : t("vision.off")}
              </T>
            </View>
          </Pressable>
          {visionSets.length > 0 && (
            <Button
              title={t("vision.clearData", { n: visionSets.length })}
              variant="ghost"
              onPress={clearVisionSets}
            />
          )}
          {STEP_EQUIPMENT.some((q) => profile?.equipment.includes(q)) && (
            <>
              <Divider />
              <T variant="h3">{t("steer.weightSteps")}</T>
              <T variant="small" muted>
                {t("steer.weightStepsHint")}
              </T>
              {STEP_EQUIPMENT.filter((q) => profile?.equipment.includes(q)).map(
                (q) => {
                  const cur =
                    settings.weightSteps?.[q] ?? DEFAULT_WEIGHT_STEPS[q];
                  return (
                    <View key={q} style={{ gap: spacing.xs }}>
                      <T variant="small">{t(`equipment.${q}`)}</T>
                      <View
                        style={{
                          flexDirection: "row",
                          gap: spacing.sm,
                          flexWrap: "wrap",
                        }}
                      >
                        {STEP_OPTIONS[q].map((v) => (
                          <Chip
                            key={v}
                            label={`${v.toLocaleString(lang === "de" ? "de-DE" : "en-GB")} kg`}
                            selected={cur === v}
                            onPress={() =>
                              setSettings({
                                weightSteps: {
                                  ...(settings.weightSteps ?? {}),
                                  [q]: v,
                                },
                              })
                            }
                          />
                        ))}
                      </View>
                    </View>
                  );
                },
              )}
            </>
          )}
        </Card>
      </Section>

      {cloudAvailable && (
        <Section title={t("account.title")}>
          <Card style={{ gap: spacing.md }}>
            <T muted>
              {account
                ? `${t("account.signedInAs")} ${account.email}`
                : t("account.profileNone")}
            </T>
            <Button
              title={account ? t("account.manage") : t("account.create")}
              variant="secondary"
              onPress={() => router.push("/account")}
            />
          </Card>
        </Section>
      )}

      <Section title={t("health.profileTitle")}>
        <Card style={{ gap: spacing.md }}>
          <T muted>
            {profile?.health
              ? t("health.profileSaved", {
                  date: new Date(profile.health.consentAt).toLocaleDateString(
                    lang === "de" ? "de-DE" : "en-GB",
                  ),
                })
              : t("health.profileNone")}
          </T>
          <Button
            title={t("health.edit")}
            variant="secondary"
            onPress={() => router.push("/onboarding")}
          />
          {profile?.health ? (
            <Button
              title={t("health.delete")}
              variant="ghost"
              onPress={() => {
                const { health: _removed, ...rest } = profile;
                completeOnboarding(rest);
              }}
            />
          ) : null}
        </Card>
      </Section>

      <Section title={t("profile.data")}>
        <Card style={{ gap: spacing.md }}>
          {profile?.consentAt ? (
            <T muted>
              {t("profile.consentGiven", {
                date: new Date(profile.consentAt).toLocaleDateString(
                  lang === "de" ? "de-DE" : "en-GB",
                ),
              })}
            </T>
          ) : null}
          {confirm === "revoke" ? (
            <>
              <T>{t("profile.revokeConfirm")}</T>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <Button
                  title={t("common.cancel")}
                  variant="ghost"
                  onPress={() => setConfirm(null)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={t("profile.revokeConsent")}
                  variant="danger"
                  onPress={wipe}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <Button
              title={t("profile.revokeConsent")}
              variant="secondary"
              onPress={() => setConfirm("revoke")}
            />
          )}
        </Card>
      </Section>

      {confirm === "delete" ? (
        <Card style={{ gap: spacing.md }}>
          <T>{t("profile.deleteConfirm")}</T>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Button
              title={t("common.cancel")}
              variant="ghost"
              onPress={() => setConfirm(null)}
              style={{ flex: 1 }}
            />
            <Button
              title={t("profile.deleteData")}
              variant="danger"
              onPress={wipe}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : (
        <Button
          title={t("profile.deleteData")}
          variant="danger"
          onPress={() => setConfirm("delete")}
        />
      )}

      <View
        style={{
          gap: spacing.sm,
          alignItems: "center",
          paddingTop: spacing.lg,
        }}
      >
        <Logo width={56} />
        <T variant="small" faint style={{ textAlign: "center" }}>
          {t("profile.legal")}
        </T>
        <T variant="small" faint style={{ textAlign: "center" }}>
          {APP_NAME} · {t("profile.version")}{" "}
          {Constants.expoConfig?.version ?? "1.0.0"}
        </T>
      </View>
    </Screen>
  );
}
