/**
 * Security Rules Verification Specification for RL-Miziki (RL-Services Inc)
 * Covers adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  targetPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Shadow field injection on TrackRequest',
    targetPath: '/bars/le-mbolo/requests/req1',
    operation: 'create',
    payload: {barId: 'le-mbolo', status: 'pending', isAdmin: true},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Identity spoofing on TrackRequest',
    targetPath: '/bars/le-mbolo/requests/req2',
    operation: 'create',
    payload: {barId: 'le-mbolo', uid: 'victim-uid', status: 'pending'},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Status shortcutting past DJ moderation',
    targetPath: '/bars/le-mbolo/requests/req3',
    operation: 'create',
    payload: {barId: 'le-mbolo', uid: 'client-uid', status: 'queued'},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Client attempts to insert directly into official queue',
    targetPath: '/bars/le-mbolo/queue/q1',
    operation: 'create',
    payload: {barId: 'le-mbolo', title: 'Hijacked', order: 0},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Client attempts to overwrite currentTrack on bar root',
    targetPath: '/bars/le-mbolo',
    operation: 'update',
    payload: {currentTrack: {id: 'x', title: 'Hack'}},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Client attempts to reset own cooldownUntilMs',
    targetPath: '/bars/le-mbolo/barUsers/client-uid',
    operation: 'update',
    payload: {cooldownUntilMs: 0},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Path variable ID poisoning (>128 chars)',
    targetPath: `/bars/le-mbolo/requests/${'a'.repeat(200)}`,
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Value poisoning via oversized title (>160 chars)',
    targetPath: '/bars/le-mbolo/requests/req8',
    operation: 'create',
    payload: {title: 'X'.repeat(300)},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Client timestamp forgery instead of request.time',
    targetPath: '/bars/le-mbolo/requests/req9',
    operation: 'create',
    payload: {createdAt: '2020-01-01T00:00:00Z'},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Blanket list query on bars collection without owner or SuperAdmin',
    targetPath: '/bars',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Non-owner reads bar private PII document',
    targetPath: '/bars/le-mbolo/private/owner',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Reopening terminal completed request',
    targetPath: '/bars/le-mbolo/requests/req12',
    operation: 'update',
    payload: {status: 'pending'},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-13',
    description: 'Bar owner attempts to unsuspend own suspended bar',
    targetPath: '/bars/le-mbolo',
    operation: 'update',
    payload: {suspended: false},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-14',
    description: 'Non-SuperAdmin attempts self-promotion in /superadmins',
    targetPath: '/superadmins/attacker-uid',
    operation: 'create',
    payload: {uid: 'attacker-uid', email: 'attacker@example.com', label: 'Fake'},
    expectedResult: 'PERMISSION_DENIED',
  },
];
