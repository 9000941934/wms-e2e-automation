import coHawaii from './co-hawaii.json';
import coAlaska from './co-alaska.json';
import hafCalifornia from './haf-california.json';
import cdpTexas from './cdp-texas.json';
import truOregon from './tru-oregon.json';

export interface OrderProfile {
  name: string;
  environment: string;
  orderType: string;
  routeAttribute: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  upcQty: string;
  expectedShipDate: string;
  estArrivalDate: string;
}

export type ProfileName = 'co-hawaii' | 'co-alaska' | 'haf-california' | 'cdp-texas' | 'tru-oregon';

export const PROFILES: Record<ProfileName, OrderProfile> = {
  'co-hawaii':       coHawaii as OrderProfile,
  'co-alaska':       coAlaska as OrderProfile,
  'haf-california':  hafCalifornia as OrderProfile,
  'cdp-texas':       cdpTexas as OrderProfile,
  'tru-oregon':      truOregon as OrderProfile,
};

export function getProfile(name: ProfileName): OrderProfile {
  const profile = PROFILES[name];
  if (!profile) {
    throw new Error(`Unknown profile: '${name}'. Available: ${Object.keys(PROFILES).join(', ')}`);
  }
  return profile;
}

export function getAllProfiles(): OrderProfile[] {
  return Object.values(PROFILES);
}
