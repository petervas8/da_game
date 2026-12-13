import { registerStrings } from '@/core/i18n';
import { chaosStrings } from './data/guests';

registerStrings('chaos', {
  ...chaosStrings,
  level: 'Level {n} / {total}',
  next: 'Up next  •  {arena}',
  skip: 'Ready to skip',
  best: 'Best line {n}',
  line: '{n} / {quota}',
  value: '{n}',
  rate: 'x {n}',
  bonus: '+{n}',
  vip: 'VIP',
  bonk: 'BONK!',
  time_up: 'TIME!',
  no_quota: 'No quota',
});
