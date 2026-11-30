// api/ai/provider.ts — lazily create the attributed gateway provider
import { createKimiGateway } from "./ai-client";

let cached: ReturnType<typeof createKimiGateway> | undefined;

export async function kimiModel() {
  const { listModels } = await import("./ai-client");
  const { defaultModelId } = await listModels();
  cached ??= createKimiGateway();
  return cached(defaultModelId);
}
