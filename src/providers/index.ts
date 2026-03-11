import { HRProvider } from "../unified/schema";
import { bambooHRProvider } from "./bamboohr";
import { personioProvider } from "./personio";
import { workdayProvider } from "./workday";

/**
 * Provider registry — maps provider names to their adapter implementations.
 * Adding a new provider is a two-step process:
 *   1. Create a new adapter implementing HRProvider
 *   2. Register it here
 */
const providers = new Map<string, HRProvider>();

function register(provider: HRProvider): void {
  providers.set(provider.name, provider);
}

register(bambooHRProvider);
register(personioProvider);
register(workdayProvider);

export function getProvider(name: string): HRProvider | undefined {
  return providers.get(name);
}

export function getAllProviders(): HRProvider[] {
  return Array.from(providers.values());
}

export function getProviderNames(): string[] {
  return Array.from(providers.keys());
}
