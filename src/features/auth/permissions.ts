export const ACTIONS = ['view', 'add', 'edit', 'delete', 'restore', 'reports'] as const;
export type Action = (typeof ACTIONS)[number];

const ALL = ACTIONS;
const NO_REPORTS = ['view', 'add', 'edit', 'delete', 'restore'] as const;

/** Every section of the admin panel that can be given to a user, with the actions that exist there. */
export const SECTION_ACTIONS = {
  'prayer-times': NO_REPORTS,
  'income-records': ALL,
  'expense-records': ALL,
  'madrasa-records': ALL,
  'mosque-bedding': ALL,
  'staff-records': ALL,
  'shop-records': ALL,
  donations: ALL,
  'ramadan-donations': ALL,
  'ramadan-expenses': ALL,
  'fitrah-records': ALL,
  projects: ALL,
  gallery: ALL,
  'hero-slides': ALL,
  announcements: ALL,
  /** The texts of the Home page. The donation accounts are not part of it. */
  'home-content': ['view', 'edit'],
  /** "add" sends a message to visitors. */
  notifications: ['view', 'add'],
  settings: ['view', 'edit'],
  history: ['view']
} as const satisfies Record<string, readonly Action[]>;

export type Section = keyof typeof SECTION_ACTIONS;
export const SECTIONS = Object.keys(SECTION_ACTIONS) as Section[];

/** Written as "section:action", for example "shop-records:edit". */
export type Permission = `${Section}:${Action}`;
export type Access = { isSuper: boolean; permissions: readonly string[] };

export function can(access: Access, section: Section, action: Action) {
  return access.isSuper || access.permissions.includes(`${section}:${action}`);
}

const everything = SECTIONS.flatMap((section) => SECTION_ACTIONS[section].map((action) => `${section}:${action}` as Permission));

/** Drops unknown entries. Doing anything in a section needs being able to see it, so "view" is added. */
export function cleanPermissions(wanted: readonly string[]): Permission[] {
  const known = everything.filter((permission) => wanted.includes(permission));
  const needed = new Set(known.map((permission) => `${permission.split(':')[0]}:view`));
  return everything.filter((permission) => needed.has(permission) || known.includes(permission));
}

/** Starting points for a new user; every box can still be changed. */
export const PRESETS = {
  /** All records, but not users or what visitors can see: those belong to super admins. */
  admin: everything,
  /** May set the prayer times and nothing else. */
  imam: ['prayer-times:view', 'prayer-times:add', 'prayer-times:edit']
} as const satisfies Record<string, readonly Permission[]>;
export type PresetName = keyof typeof PRESETS;
