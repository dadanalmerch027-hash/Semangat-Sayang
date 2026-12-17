// Terjadwal tiap jam: kirim pengingat bila member lama tidak belajar (jam 08-21 WIB).
import { nudgeRun } from '../lib/core.mjs';
export default async () => {
  try { console.log('pengingat', JSON.stringify(await nudgeRun())); } catch (e) { console.error('pengingat', e); }
  return new Response('ok');
};
export const config = { schedule: '@hourly' };
