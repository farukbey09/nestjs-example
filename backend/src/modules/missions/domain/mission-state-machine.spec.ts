import { MissionStateMachine } from './mission-state-machine';
import { MissionStatus } from './mission.enums';
import { ConflictError } from '../../../common/errors/domain-error';

const ALL = Object.values(MissionStatus);

const VALID = new Set<string>([
  `${MissionStatus.PLANNED}->${MissionStatus.PRE_FLIGHT_CHECK}`,
  `${MissionStatus.PLANNED}->${MissionStatus.ABORTED}`,
  `${MissionStatus.PRE_FLIGHT_CHECK}->${MissionStatus.IN_PROGRESS}`,
  `${MissionStatus.PRE_FLIGHT_CHECK}->${MissionStatus.ABORTED}`,
  `${MissionStatus.IN_PROGRESS}->${MissionStatus.COMPLETED}`,
  `${MissionStatus.IN_PROGRESS}->${MissionStatus.ABORTED}`,
]);

describe('MissionStateMachine (exhaustive 5x5)', () => {
  for (const from of ALL) {
    for (const to of ALL) {
      const expected = VALID.has(`${from}->${to}`);
      it(`${from} -> ${to} is ${expected ? 'allowed' : 'blocked'}`, () => {
        expect(MissionStateMachine.canTransition(from, to)).toBe(expected);
      });
    }
  }

  it('throws a ConflictError on an invalid transition', () => {
    expect(() =>
      MissionStateMachine.assertTransition(MissionStatus.PLANNED, MissionStatus.COMPLETED),
    ).toThrow(ConflictError);
  });

  it('marks COMPLETED and ABORTED as terminal', () => {
    expect(MissionStateMachine.isTerminal(MissionStatus.COMPLETED)).toBe(true);
    expect(MissionStateMachine.isTerminal(MissionStatus.ABORTED)).toBe(true);
    expect(MissionStateMachine.isTerminal(MissionStatus.PLANNED)).toBe(false);
  });
});
