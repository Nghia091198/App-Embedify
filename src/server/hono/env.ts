import type { HaravanSessionRow } from '../db/sessionStore.js';

/** Biến gắn vào context Hono của mỗi request (`c.get('requestId')`…). */
export interface AppVariables {
  requestId: string;
  traceId: string;
  /** Có sau middleware session (route admin); route public không có. */
  session?: HaravanSessionRow;
}

export interface AppEnv {
  Variables: AppVariables;
}
