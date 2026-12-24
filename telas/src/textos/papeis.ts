import type { Papel } from '../../../shared/contrato';
import type { Texto } from './tipos';

/** Os tipos de conta. */
export const papeis: Record<Papel, Texto> = {
  admin: { en: 'Administrator', pt: 'Administrador' },
  staff: { en: 'Staff', pt: 'Staff' },
  player: { en: 'Player', pt: 'Player' },
};
