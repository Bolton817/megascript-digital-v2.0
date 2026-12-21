"use server";

import { AIProvider } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/features/auth/rbac";
import {
  getAIProviderSettingsData,
  updateAIProviderConfigRecord,
  switchActiveAIProvider,
  runSyntheticAIProviderTest,
  runAIProviderRegressionSuite,
} from "@/server/services/tony/providers-admin";
import type {
  AIProviderItemDTO,
  ProviderSettingsResponse,
  SyntheticTestResult,
  RegressionTestItem,
} from "@/server/services/tony/providers-admin";

export type {
  AIProviderItemDTO,
  ProviderSettingsResponse,
  SyntheticTestResult,
  RegressionTestItem,
};

export async function getAIProviderSettings(): Promise<ProviderSettingsResponse> {
  await requirePermission("ai.configure");
  return getAIProviderSettingsData();
}

export async function updateAIProviderConfig(input: {
  provider: AIProvider;
  activeModel: string;
  apiKey?: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  dailyCeiling: number;
  isFallbackEnabled: boolean;
  fallbackProvider?: AIProvider | null;
  isEnabled?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const { user } = await requirePermission("ai.configure");
  const result = await updateAIProviderConfigRecord(input, user.id);
  if (result.success) {
    revalidatePath("/master/tony/providers");
  }
  return result;
}

export async function switchActiveProvider(
  provider: AIProvider
): Promise<{ success: boolean; error?: string }> {
  const { user } = await requirePermission("ai.configure");
  const result = await switchActiveAIProvider(provider, user.id);
  if (result.success) {
    revalidatePath("/master/tony/providers");
  }
  return result;
}

export async function testAIProvider(input: {
  provider: AIProvider;
  modelId: string;
  testPrompt: string;
}): Promise<SyntheticTestResult> {
  await requirePermission("ai.configure");
  const result = await runSyntheticAIProviderTest(input);
  revalidatePath("/master/tony/providers");
  return result;
}

export async function runProviderRegressionSuite(
  provider: AIProvider
): Promise<{ passed: boolean; results: RegressionTestItem[] }> {
  await requirePermission("ai.configure");
  return runAIProviderRegressionSuite(provider);
}
