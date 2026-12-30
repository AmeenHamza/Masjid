export type RecoveryProblem = 'refused' | 'tooMany' | 'invalid' | 'emailTaken' | 'unknownEmail' | 'disabled' | 'limited' | 'failed';
/** Only ever sent to someone who has the right key. */
export type KnownAccount = { email: string; accessLevel: 'super' | 'limited'; disabled: boolean };
export type RecoveryAnswer = { ok: true; email: string } | { ok: false; problem: RecoveryProblem; accounts?: KnownAccount[] };
