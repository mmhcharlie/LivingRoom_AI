import type { Metadata } from "next";
import { RoomPanel } from "@/components/layout/AppShell";
import { Page } from "@/components/layout/Page";
import { SettingsForm } from "@/components/settings/SettingsForm";
import { requireSession } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import { getSettings } from "@/lib/database/repo/profile";
import { aiEnv } from "@/lib/config";

export const metadata: Metadata = { title: "Settings" };

const LABELS = { openai: "OpenAI", "openai-compatible": "OpenAI-compatible", ollama: "Ollama", demo: "Demo" } as const;

export default async function SettingsPage() {
  await requireFeature("settings");
  const s = await requireSession();
  const settings = await getSettings(s);
  const env = aiEnv();
  return (
    <RoomPanel>
      <Page title="Settings" subtitle="Make things just right." width="max-w-5xl">
        <SettingsForm
          initial={settings}
          provider={{
            label: LABELS[env.provider],
            isDemo: env.provider === "demo",
            defaultChatModel: env.provider === "demo" ? "demo" : env.chatModel,
            defaultUtilityModel: env.provider === "demo" ? "demo" : env.utilityModel,
            baseUrl: env.baseUrl,
            dataMode: s.mode,
          }}
        />
      </Page>
    </RoomPanel>
  );
}
