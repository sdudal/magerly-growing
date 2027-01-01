// Translations of the site, see i18n/README.md
//   npm run i18n              writes the translated pages into src/<language>/
//   npm run i18n:missing      lists the texts that have no translation (add "-- de" for one language)
import { generateAll } from './i18n/generate.mjs';

const [command, code] = process.argv.slice(2);
const { count, missing } = generateAll({ quiet: command === 'missing' });
if (command === 'missing') {
  const wanted = missing.filter((item) => !code || item.code === code);
  for (const item of wanted) console.log(`${item.code}/${item.page}\t${item.text}`);
  console.log(wanted.length ? `${wanted.length} texts have no translation.` : 'Every text is translated.');
  process.exitCode = wanted.length ? 1 : 0;
} else console.log(`${count} translated pages written.`);
