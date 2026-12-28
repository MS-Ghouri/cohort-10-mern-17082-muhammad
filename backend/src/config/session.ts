export const sessionSeconds = 24 * 60 * 60;
export function loadSigningKey(env: NodeJS.ProcessEnv) {
  if (!env.JWT_SECRET || !/^[a-f0-9]{64}$/i.test(env.JWT_SECRET)) {
    throw new Error('JWT_SECRET must contain 32 random bytes in hex. Run npm run db:init locally.');
  }
  return Buffer.from(env.JWT_SECRET, 'hex');
}
