/**
 * Barrel export for backend Firestore services.
 * Implementation is organized by domain under ./services/*.
 */
export * from './services/shared.ts';
export * from './services/competitionsService.ts';
export * from './services/teamsService.ts';
export * from './services/matchesService.ts';
export * from './services/awardsUsersService.ts';
export * from './services/seedService.ts';
