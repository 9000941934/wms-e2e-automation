import { test as base } from '@playwright/test';
import { getProfile, getAllProfiles, type OrderProfile } from '@config/profiles';

export type ProfileFixtures = {
  defaultProfile: OrderProfile;
  allProfiles: OrderProfile[];
};

export const profileTest = base.extend<ProfileFixtures>({
  defaultProfile: async ({}, use) => {
    await use(getProfile('co-hawaii'));
  },
  allProfiles: async ({}, use) => {
    await use(getAllProfiles());
  },
});
