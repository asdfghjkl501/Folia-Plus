import type { OnlineProviderId, ProviderAccountSummary } from '../../../types/onlineMusic';

// Folia Plus exposes one account connection independently of the source registry.
export const plusAccountProviderId: OnlineProviderId = 'bodian';

export const getPlusAccountProvider = (providers: readonly ProviderAccountSummary[]): ProviderAccountSummary | undefined => (
    providers.find(provider => provider.providerId === plusAccountProviderId && provider.availability.configured)
);
