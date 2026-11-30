/**
 * Cuentas de prueba del seed. Usan el dominio reservado `antua.example` (no existe: ningún
 * correo puede salir hacia una persona real) y el prefijo `seed.`, que es lo que borra `seed:clean`.
 * Dominios anteriores: `antua.test` (hasta la Fase 15) y `antojarte.example` (Fase 16, con la
 * marca vieja). La limpieza también borra esas cuentas, así no quedan huérfanas.
 */
export const SEED_DOMAIN = 'antua.example';
export const LEGACY_SEED_DOMAINS = ['antojarte.example', 'antua.test'] as const;
export const SEED_USER_DOMAINS = [SEED_DOMAIN, ...LEGACY_SEED_DOMAINS] as const;

export const SEED_CUSTOMER_EMAIL = `seed.cliente@${SEED_DOMAIN}`;
export const SEED_ADMIN_EMAIL = `seed.admin@${SEED_DOMAIN}`;

/** Primer nombre sin tildes ni signos, en minúsculas: "Lucía (ejemplo)" → "lucia". */
const firstName = (fullName: string): string =>
  fullName
    .trim()
    .split(/\s+/)[0]
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();

/** "Lucía Fernández" → "seed.lucia@antua.example". */
export function seedEmail(fullName: string): string {
  return `seed.${firstName(fullName)}@${SEED_DOMAIN}`;
}

/** Condición SQL de las cuentas de prueba (las de ahora y las de antes). Sin datos del usuario: es fija. */
export const SEED_USERS_WHERE = SEED_USER_DOMAINS.map(
  (domain) => `email LIKE 'seed.%@${domain}'`,
).join(' OR ');

/**
 * Cuentas de los datos de DEMOSTRACIÓN (`pnpm seed:demo`): prefijo `demo.`, aparte de las del seed
 * de desarrollo, así cada limpieza borra solo lo suyo.
 */
export function demoEmail(fullName: string): string {
  return `demo.${firstName(fullName)}@${SEED_DOMAIN}`;
}
export const DEMO_USERS_WHERE = [SEED_DOMAIN, 'antojarte.example']
  .map((domain) => `email LIKE 'demo.%@${domain}'`)
  .join(' OR ');
