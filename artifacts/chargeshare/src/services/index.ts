/**
 * ChargeShare service layer. See ./README.md.
 *
 * Import data access from here (or from './dataService'); never import the
 * Supabase client or the demo store directly from pages or components.
 */
export { dataService, dataMode, isDemoMode } from './dataService';
export type {
  BookingPatch,
  ChargerFilters,
  ChargerPatch,
  DataMode,
  DataService,
  NewBooking,
  NewCharger,
  NewOffer,
  OfferPatch,
  ProfilePatch,
  SignInInput,
  SignUpInput,
  SignUpResult,
} from './dataService';
export { DataServiceError, isDataServiceError } from './errors';
export type { DataServiceErrorCode } from './errors';
export { DEMO_ACCOUNTS } from './demo/demoSeed';
export { resetDemoData } from './demo/demoDataService';
