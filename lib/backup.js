import { scryptSync, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

export function encryptBackup(snapshot, passphrase) {
  if (!passphrase) throw new Error('passphrase required');
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(String(passphrase), salt, 32);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(snapshot), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { v: 1, alg: 'aes-256-gcm', kdf: 'scrypt', salt: salt.toString('hex'), iv: iv.toString('hex'), tag: tag.toString('hex'), data: data.toString('base64') };
}

export function decryptBackup(bundle, passphrase) {
  if (!bundle || bundle.alg !== 'aes-256-gcm') throw new Error('unsupported bundle');
  const key = scryptSync(String(passphrase), Buffer.from(bundle.salt, 'hex'), 32);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(bundle.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(bundle.tag, 'hex'));
  const out = Buffer.concat([decipher.update(Buffer.from(bundle.data, 'base64')), decipher.final()]).toString('utf8');
  return JSON.parse(out);
}
