import { AppMarker } from './AppMarker.js';
import { CostReading } from './CostReading.js';
import { Opportunity } from './Opportunity.js';
import { Person } from './Person.js';
import { SavingsTarget } from './SavingsTarget.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  SavingsTarget: SavingsTarget;
  Opportunity: Opportunity;
  CostReading: CostReading;
};

export const schema = [Person, AppMarker, SavingsTarget, Opportunity, CostReading];
