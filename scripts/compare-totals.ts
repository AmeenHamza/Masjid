/**
 * Shows, for the same records, the figures of the old site next to those of
 * the new one, and why they differ. See docs/go-live.md. Only reads, and only
 * from a database whose name ends in _test: npm run compare:totals
 */
import { compareHome, compareIncome, compareOthers, compareShops, type Line } from './compare/compare';
import { findProblems } from './compare/find-problems';
import { openCopy, readRecords } from './compare/open-copy';

const number = (value: number) => new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(value);

function print(title: string, lines: Line[]) {
  const same = lines.filter((line) => line.old === line.new).length;
  console.log(`\n${title}: ${same} of ${lines.length} figures are the same.`);
  for (const line of lines) {
    if (line.old === line.new) continue;
    console.log(`  ${line.unexplained ? 'CHECK ' : ''}${line.what}: ${number(line.old)} -> ${number(line.new)}${line.why ? ` (${line.why})` : ''}${line.unexplained || Number.isNaN(line.unexplained) ? ` UNEXPLAINED: ${number(line.unexplained)}` : ''}`);
  }
}

async function main() {
  const copy = await openCopy();
  try {
    const records = await readRecords(copy);
    console.log(`Database "${copy.dbName}": ${Object.entries(records).map(([name, rows]) => `${rows.length} ${name}`).join(', ')}.`);
    if (!Object.values(records).some((rows) => rows.length)) throw new Error('This database is empty. Restore the backup into it first.');

    const groups = { Home: compareHome(records), 'Income by month': compareIncome(records), 'Shop page by month': compareShops(records), 'Other pages': compareOthers(records) };
    for (const [title, lines] of Object.entries(groups)) print(title, lines);

    const problems = await findProblems(copy, records);
    console.log(`\nLook at these ${problems.length} points in the records:${problems.length ? '' : ' none.'}`);
    for (const problem of problems) console.log(`  - ${problem}`);

    const unexplained = Object.values(groups).flat().filter((line) => line.unexplained !== 0);
    console.log(unexplained.length ? `\nSTOP: ${unexplained.length} differences have no known reason.` : '\nEvery difference has a known reason. Nothing was changed.');
    return unexplained.length ? 2 : 0;
  } finally {
    await copy.close();
  }
}

main().then((code) => process.exit(code), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
