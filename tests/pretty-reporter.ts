import type {
  Reporter,
  SerializedError,
  TestCase,
  TestModule,
  TestSuite,
  Vitest,
} from 'vitest/node';

/**
 * Terminal reporter that mirrors the describe structure of prompts.test.ts
 * (registry.yaml, YAML syntax, one block per agent) as an indented tree with
 * a per-group summary table, instead of Vitest's single collapsed line.
 */

type SuiteEntity = TestModule | TestSuite;

const useColor =
  !process.env.NO_COLOR && (Boolean(process.env.FORCE_COLOR) || process.stdout.isTTY === true);

function paint(code: number, text: string): string {
  return useColor ? `\x1b[${code}m${text}\x1b[0m` : text;
}

const green = (text: string) => paint(32, text);
const red = (text: string) => paint(31, text);
const gray = (text: string) => paint(90, text);
const bold = (text: string) => paint(1, text);
const cyan = (text: string) => paint(36, text);

interface Counts {
  passed: number;
  failed: number;
  total: number;
}

const emptyCounts = (): Counts => ({ passed: 0, failed: 0, total: 0 });

function addCounts(a: Counts, b: Counts): Counts {
  return { passed: a.passed + b.passed, failed: a.failed + b.failed, total: a.total + b.total };
}

function countResults(entity: SuiteEntity): Counts {
  let counts = emptyCounts();
  for (const child of entity.children) {
    if (child.type === 'test') {
      const state = child.result().state;
      counts = addCounts(counts, {
        passed: state === 'passed' ? 1 : 0,
        failed: state === 'failed' ? 1 : 0,
        total: 1,
      });
    } else {
      counts = addCounts(counts, countResults(child));
    }
  }
  return counts;
}

// A describe block whose body throws during collection (e.g. a malformed
// prompt.yaml breaking the top-level loadYaml call) reports 0 child tests
// here, so collection errors are surfaced separately rather than folded
// into the pass/fail counts above.
function collectErrors(entity: SuiteEntity): SerializedError[] {
  const errors = [...entity.errors()];
  for (const child of entity.children) {
    if (child.type !== 'test') errors.push(...collectErrors(child));
  }
  return errors;
}

function indent(depth: number): string {
  return '  '.repeat(depth);
}

// Error messages (and diffs) can span multiple lines (e.g. a YAML parser's
// caret-pointer snippet); this keeps every line indented and colored instead
// of only the first.
function pushBlock(
  lines: string[],
  depth: number,
  text: string,
  colorFn?: (s: string) => string,
): void {
  for (const line of text.split('\n'))
    lines.push(`${indent(depth)}${colorFn ? colorFn(line) : line}`);
}

function renderTest(test: TestCase, depth: number, lines: string[]): void {
  const result = test.result();
  const icon =
    result.state === 'passed' ? green('✓') : result.state === 'failed' ? red('✗') : gray('○');
  lines.push(`${indent(depth)}${icon} ${test.name}`);

  if (result.state === 'failed') {
    for (const error of result.errors) {
      pushBlock(lines, depth + 1, error.message, red);
      if (error.diff) pushBlock(lines, depth + 1, error.diff);
    }
  }
}

interface SummaryRow {
  name: string;
  counts: Counts;
  collectionFailed: boolean;
}

function renderChildren(
  entity: SuiteEntity,
  depth: number,
  lines: string[],
  summary?: SummaryRow[],
): void {
  for (const child of entity.children) {
    if (child.type === 'test') {
      renderTest(child, depth, lines);
      continue;
    }

    const counts = countResults(child);
    const collectionErrors = collectErrors(child);

    summary?.push({ name: child.name, counts, collectionFailed: collectionErrors.length > 0 });

    const label = cyan(child.name);
    const suffix =
      collectionErrors.length > 0
        ? red('  falhou ao coletar')
        : gray(`  ${counts.passed}/${counts.total}`);

    lines.push('');
    lines.push(`${indent(depth)}${label}${suffix}`);
    for (const error of child.errors()) pushBlock(lines, depth + 1, error.message, red);
    renderChildren(child, depth + 1, lines);
  }
}

export default class PrettyReporter implements Reporter {
  private vitest: Vitest | undefined;

  onInit(vitest: Vitest): void {
    this.vitest = vitest;
    const mode = vitest.config.watch ? 'DEV' : 'EXEC';
    vitest.logger.log(`\n ${bold(mode)}  ${gray(`v${vitest.version} ${vitest.config.root}`)}`);
  }

  onTestRunEnd(
    testModules: readonly TestModule[],
    unhandledErrors: readonly SerializedError[],
  ): void {
    const vitest = this.vitest;
    if (!vitest) return;

    const lines: string[] = [];
    const summary: SummaryRow[] = [];

    for (const testModule of testModules) {
      const moduleErrors = testModule.errors();

      if (testModules.length > 1 || moduleErrors.length > 0) {
        const label = cyan(testModule.relativeModuleId);
        const suffix = moduleErrors.length > 0 ? red('  falhou ao coletar') : '';
        lines.push('');
        lines.push(`${label}${suffix}`);
      }

      if (moduleErrors.length > 0) {
        summary.push({
          name: testModule.relativeModuleId,
          counts: emptyCounts(),
          collectionFailed: true,
        });
        for (const error of moduleErrors) pushBlock(lines, 1, error.message, red);
      }

      renderChildren(testModule, 0, lines, summary);
    }

    vitest.logger.log(lines.join('\n'));
    vitest.logger.log('');

    const nameWidth = Math.max(0, ...summary.map((row) => row.name.length));
    const rule = gray('─'.repeat(nameWidth + 16));

    vitest.logger.log(rule);
    for (const row of summary) {
      const value = row.collectionFailed
        ? red('falhou ao coletar')
        : row.counts.failed > 0
          ? red(`${row.counts.passed}/${row.counts.total}`)
          : gray(`${row.counts.passed}/${row.counts.total}`);
      vitest.logger.log(`  ${row.name.padEnd(nameWidth)}   ${value}`);
    }
    vitest.logger.log(rule);

    const totals = summary.reduce((acc, row) => addCounts(acc, row.counts), emptyCounts());
    const anyCollectionFailure = summary.some((row) => row.collectionFailed);
    const duration = testModules.reduce((sum, module) => sum + module.diagnostic().duration, 0);
    const resultLabel =
      totals.total === 0 && anyCollectionFailure
        ? red('falha na coleta')
        : totals.failed > 0 || anyCollectionFailure
          ? red(totals.failed === 1 ? '1 falhou' : `${totals.failed} falharam`)
          : green(totals.passed === 1 ? '1 aprovado' : `${totals.passed} aprovados`);
    const countSuffix = totals.total > 0 ? ` (${totals.total})` : '';

    vitest.logger.log(
      `  ${resultLabel}${countSuffix}${gray(`   Duração ${Math.round(duration)}ms`)}`,
    );
    vitest.logger.log('');

    if (unhandledErrors.length > 0) {
      const errorLines: string[] = [];
      for (const error of unhandledErrors) pushBlock(errorLines, 1, error.message, red);
      vitest.logger.error(red(bold('Erros não tratados')));
      vitest.logger.error(errorLines.join('\n'));
      vitest.logger.error('');
    }
  }
}
