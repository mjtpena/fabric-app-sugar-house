import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'sugar-house',
  title: 'Sugar House — Cloud Savings Evaporator',
  scenes: [
    {
      path: '/',
      say: 'In a maple sugar house, sap boils down across four copper pans until only real syrup remains.',
    },
    {
      say: 'Cloud savings targets work the same way: identified ideas shrink through approval, implementation, and usage growth.',
    },
    {
      say: 'Here is the Sugar House evaporator. Each copper pan holds risk-weighted monthly dollars for its stage.',
    },
    {
      say: 'On the right, the sight glass compares verified annualised run-rate against the 480 thousand dollar target.',
    },
    {
      say: 'Below the pans, amber draw-off bottles count cash actually banked in this fiscal year.',
    },
    {
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Service/ }).click();
      },
      say: 'Switching the lens to Service highlights which cloud workloads dominate each pan.',
    },
    {
      act: async (page) => {
        await page.getByRole('button', { name: /Leak:/ }).first().click();
      },
      say: 'Steam rising from the finishing pan flags a leak where the latest month fell below 70 percent of verified savings.',
    },
    {
      act: async (page) => {
        await page.getByRole('radio', { name: 'Owner' }).click();
      },
      say: 'Switching View-As lets an engineer focus on their own opportunities while the FinOps lead sees the full house.',
    },
    {
      path: '/sight-glass',
      say: 'In Sight glass, the FinOps lead verifies implemented savings after two full months of growth-adjusted readings.',
    },
    {
      say: 'Opportunities implemented less than two months ago are blocked with the exact date they become eligible.',
    },
    {
      act: async (page) => {
        await page.getByRole('button', { name: 'Verify' }).nth(1).click();
      },
      say: 'When a saving exceeds 125 percent of the original estimate, Sugar House caps the verified value and states why.',
    },
    {
      path: '/syrup-ledger',
      say: 'Syrup ledger reconciles nominal bill drops against growth-adjusted avoidance and exports cleanly for Finance.',
    },
    {
      path: '/invoice-import',
      say: 'Invoice import ingests monthly cost readings, flagging unknown services per row while importing valid lines.',
    },
    {
      path: '/',
      say: 'Sugar House turns a 20 percent cloud savings target into a reconciled, leak-checked pipeline.',
    },
  ],
};
