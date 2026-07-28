import { ConflictError } from '../../../common/errors/domain-error';
import { MissionStatus } from './mission.enums';

/**
 * Mission lifecycle as an explicit transition table:
 *
 *   PLANNED → PRE_FLIGHT_CHECK → IN_PROGRESS → COMPLETED
 *      └──────────┴──────────────────┴────────→ ABORTED
 *
 * COMPLETED and ABORTED are terminal. Encoding transitions as data (not nested
 * if/else) is the Open/Closed win: adding a state is a new table row, and the
 * exhaustive test simply reads this map.
 */
const TRANSITIONS: Readonly<Record<MissionStatus, readonly MissionStatus[]>> = {
  [MissionStatus.PLANNED]: [MissionStatus.PRE_FLIGHT_CHECK, MissionStatus.ABORTED],
  [MissionStatus.PRE_FLIGHT_CHECK]: [MissionStatus.IN_PROGRESS, MissionStatus.ABORTED],
  [MissionStatus.IN_PROGRESS]: [MissionStatus.COMPLETED, MissionStatus.ABORTED],
  [MissionStatus.COMPLETED]: [],
  [MissionStatus.ABORTED]: [],
};

export const MissionStateMachine = {
  canTransition(from: MissionStatus, to: MissionStatus): boolean {
    return TRANSITIONS[from].includes(to);
  },

  assertTransition(from: MissionStatus, to: MissionStatus): void {
    if (!this.canTransition(from, to)) {
      throw new ConflictError(
        'INVALID_MISSION_TRANSITION',
        `Cannot move a mission from ${from} to ${to}.`,
      );
    }
  },

  isTerminal(status: MissionStatus): boolean {
    return TRANSITIONS[status].length === 0;
  },
};
