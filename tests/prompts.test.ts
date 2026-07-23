import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

/**
 * Static validation for prompts/: same checks as repo/tests/test_prompts.py
 * (registry integrity, YAML syntax, variable/template consistency, rendered
 * output containing expect_contains). Placeholders are {{name}} (Mustache-style),
 * not Python's single-brace str.format() — chosen so prompts that embed literal
 * JSON, like agent-triagem-bugs-frontend's output schema, never need brace
 * escaping: a bare { or } is always literal text here.
 */

const PROMPTS_DIR = fileURLToPath(new URL('../prompts', import.meta.url));

interface PromptRegistry {
  agents: Record<string, { description: string; current_version: string; path: string }>;
}

interface PromptDefinition {
  id: string;
  version: string;
  input_variables: string[];
  template: string;
}

interface PromptTestCase {
  name: string;
  inputs: Record<string, string>;
  expect_contains: string[];
}

interface PromptTestFile {
  cases: PromptTestCase[];
}

function loadYaml<T>(absolutePath: string): T {
  return parseYaml(readFileSync(absolutePath, 'utf-8')) as T;
}

function findYamlFiles(dir: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...findYamlFiles(fullPath));
    } else if (entry.endsWith('.yaml') || entry.endsWith('.yml')) {
      files.push(fullPath);
    }
  }

  return files;
}

type TemplateToken = { type: 'text'; value: string } | { type: 'field'; name: string };

const TAG_RE = /\{\{([^{}\n]*)\}\}/g;
const VALID_FIELD_NAME_RE = /^[A-Za-z_]\w*$/;

/**
 * Tokenizes {{name}} Mustache-style placeholders. A bare `{` or `}` — e.g. from
 * JSON embedded in the prompt body — is never special and always comes through
 * as literal text; only a full {{...}} tag is parsed, and only a valid
 * identifier inside one is treated as a field.
 */
function parseTemplate(template: string): TemplateToken[] {
  const tokens: TemplateToken[] = [];
  let lastIndex = 0;

  TAG_RE.lastIndex = 0;
  let match = TAG_RE.exec(template);
  while (match !== null) {
    const literal = template.slice(lastIndex, match.index);
    if (literal) tokens.push({ type: 'text', value: literal });

    const name = (match[1] ?? '').trim();
    if (!VALID_FIELD_NAME_RE.test(name)) {
      throw new Error(`malformed placeholder '${match[0]}' at offset ${match.index}`);
    }
    tokens.push({ type: 'field', name });

    lastIndex = TAG_RE.lastIndex;
    match = TAG_RE.exec(template);
  }

  const rest = template.slice(lastIndex);
  if (rest) tokens.push({ type: 'text', value: rest });

  return tokens;
}

function renderTemplate(template: string, vars: Record<string, string>): string {
  return parseTemplate(template)
    .map((token) => {
      if (token.type === 'text') return token.value;
      const value = vars[token.name];
      if (value === undefined) {
        throw new Error(`missing value for template variable '${token.name}'`);
      }
      return value;
    })
    .join('');
}

const registry = loadYaml<PromptRegistry>(join(PROMPTS_DIR, 'registry.yaml'));

const agents = Object.entries(registry.agents).map(([agentId, meta]) => {
  const promptPath = join(PROMPTS_DIR, meta.path);
  return {
    agentId,
    promptPath,
    testPath: join(dirname(promptPath), 'prompt.tests.yaml'),
    readmePath: join(PROMPTS_DIR, agentId, 'README.md'),
  };
});

describe('prompts/registry.yaml', () => {
  it('declares at least one agent', () => {
    expect(registry.agents).toBeDefined();
    expect(Object.keys(registry.agents).length).toBeGreaterThan(0);
  });

  it('points every agent at a prompt.yaml that exists on disk', () => {
    for (const { agentId, promptPath } of agents) {
      const exists = statSync(promptPath, { throwIfNoEntry: false }) !== undefined;
      expect(exists, `${agentId}: expected prompt.yaml at ${promptPath}`).toBe(true);
    }
  });

  it('gives every agent a README.md', () => {
    for (const { agentId, readmePath } of agents) {
      const exists = statSync(readmePath, { throwIfNoEntry: false }) !== undefined;
      expect(exists, `${agentId}: expected README at ${readmePath}`).toBe(true);
    }
  });
});

describe('YAML syntax', () => {
  it('parses every *.yaml file under prompts/ without error', () => {
    const errors: string[] = [];
    for (const file of findYamlFiles(PROMPTS_DIR)) {
      try {
        loadYaml(file);
      } catch (error) {
        errors.push(`${relative(PROMPTS_DIR, file)}: ${(error as Error).message}`);
      }
    }
    expect(errors, errors.join('\n')).toHaveLength(0);
  });
});

for (const { agentId, promptPath, testPath } of agents) {
  describe(agentId, () => {
    const prompt = loadYaml<PromptDefinition>(promptPath);

    it('has the required structural fields', () => {
      expect(prompt.id).toBe(agentId);
      expect(prompt.version).toBeTruthy();
      expect(Array.isArray(prompt.input_variables)).toBe(true);
      expect(prompt.template.trim().length).toBeGreaterThan(0);
    });

    it('has syntactically valid {{placeholder}} tags', () => {
      expect(() => parseTemplate(prompt.template)).not.toThrow();
    });

    it('uses exactly its declared input_variables in the template, no more, no less', () => {
      const declared = new Set(prompt.input_variables);
      const used = new Set(
        parseTemplate(prompt.template)
          .filter(
            (token): token is Extract<TemplateToken, { type: 'field' }> => token.type === 'field',
          )
          .map((token) => token.name),
      );

      const undeclared = [...used].filter((name) => !declared.has(name));
      expect(
        undeclared,
        `undeclared variables used in template: ${undeclared.join(', ')}`,
      ).toHaveLength(0);

      const unused = [...declared].filter((name) => !used.has(name));
      expect(unused, `declared but unused variables: ${unused.join(', ')}`).toHaveLength(0);
    });

    it('has at least one test case, and every case renders with the expected substrings', () => {
      const testFile = loadYaml<PromptTestFile>(testPath);
      expect(testFile.cases.length).toBeGreaterThan(0);

      for (const testCase of testFile.cases) {
        const missingInputs = prompt.input_variables.filter((name) => !(name in testCase.inputs));
        expect(
          missingInputs,
          `case '${testCase.name}' is missing inputs: ${missingInputs.join(', ')}`,
        ).toHaveLength(0);

        const rendered = renderTemplate(prompt.template, testCase.inputs);

        const missingTexts = testCase.expect_contains.filter((text) => !rendered.includes(text));
        expect(
          missingTexts,
          `case '${testCase.name}' rendered output is missing: ${JSON.stringify(missingTexts)}`,
        ).toHaveLength(0);
      }
    });
  });
}
