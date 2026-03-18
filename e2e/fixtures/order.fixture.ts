import { test as base } from '@playwright/test';
import { OrderFormPage, type ManualOrderInput } from '@pages/order-integration/order-form.page';
import { OrderResultsPage, type OrderResultRow } from '@pages/order-integration/order-results.page';
import { getProfile, type ProfileName } from '@config/profiles';
import { getEnvironment } from '@config/environments';

export type OrderFixtures = {
  orderFormPage: OrderFormPage;
  orderResultsPage: OrderResultsPage;
  submitOrder: (input: ManualOrderInput) => Promise<OrderResultRow>;
  submitOrderFromProfile: (profileName: ProfileName) => Promise<OrderResultRow>;
};

export const orderTest = base.extend<OrderFixtures>({
  orderFormPage: async ({ page }, use) => {
    await use(new OrderFormPage(page));
  },

  orderResultsPage: async ({ page }, use) => {
    await use(new OrderResultsPage(page));
  },

  submitOrder: async ({ page }, use) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    const fn = async (input: ManualOrderInput): Promise<OrderResultRow> => {
      await formPage.navigate();
      await formPage.fillManualOrder(input);
      await formPage.submitManualOrderAndWait();
      return resultsPage.getResultRow(0);
    };

    await use(fn);
  },

  submitOrderFromProfile: async ({ page }, use) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    const fn = async (profileName: ProfileName): Promise<OrderResultRow> => {
      const profile = getProfile(profileName);
      const activeEnv = getEnvironment();
      const input: ManualOrderInput = {
        environment: activeEnv.name,
        orderType: profile.orderType,
        routeAttribute: profile.routeAttribute,
        street: profile.street || undefined,
        city: profile.city,
        state: profile.state,
        zipCode: profile.zipCode,
        upcQty: profile.upcQty,
        expectedShipDate: profile.expectedShipDate || undefined,
        estArrivalDate: profile.estArrivalDate || undefined,
      };
      await formPage.navigate();
      await formPage.fillManualOrder(input);
      await formPage.submitManualOrderAndWait();
      return resultsPage.getResultRow(0);
    };

    await use(fn);
  },
});
