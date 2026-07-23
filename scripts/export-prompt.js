import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cancel, intro, isCancel, outro, select } from '@clack/prompts';
import { parse as parseYaml } from 'yaml';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PROMPTS_DIR = join(ROOT, 'prompts');
const EXPORTS_DIR = join(ROOT, 'exports');

function loadYaml(path) {
  return parseYaml(readFileSync(path, 'utf-8'));
}

// Picks a fence longer than any backtick run already in the template, so a
// prompt that itself contains a ``` example never breaks the output's
// Markdown rendering.
function fenceFor(text) {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  return '`'.repeat(Math.max(3, longestRun + 1));
}

async function pickAgentId(agentIds) {
  const requested = process.argv[2];
  if (requested) {
    if (!agentIds.includes(requested)) {
      cancel(`Agente '${requested}' não encontrado. Disponíveis: ${agentIds.join(', ')}`);
      process.exit(1);
    }
    return requested;
  }

  if (!process.stdin.isTTY) {
    cancel('Sem terminal interativo — passe o id do agente direto: yarn export-prompt <agent-id>');
    process.exit(1);
  }

  const answer = await select({
    message: 'Escolha um agente para exportar',
    options: agentIds.map((id) => ({ value: id, label: id })),
  });

  if (isCancel(answer)) {
    cancel('Operação cancelada.');
    process.exit(0);
  }

  return answer;
}

const registry = loadYaml(join(PROMPTS_DIR, 'registry.yaml'));
const agentIds = Object.keys(registry.agents);

intro('Exportar prompt');

const agentId = await pickAgentId(agentIds);
const meta = registry.agents[agentId];
const promptPath = join(PROMPTS_DIR, meta.path);
const prompt = loadYaml(promptPath);

const fence = fenceFor(prompt.template);
const markdown = `# ${prompt.id} (v${prompt.version})

> ${meta.description}

- **Modelo**: ${meta.model ?? 'não definido'}
- **Variáveis de entrada**: ${prompt.input_variables.map((name) => `\`${name}\``).join(', ')}

## Template

${fence}
${prompt.template.trimEnd()}
${fence}

---
Gerado em ${new Date().toISOString()} a partir de \`${relative(ROOT, promptPath)}\`. Arquivo não versionado (\`exports/\` está no .gitignore).
`;

mkdirSync(EXPORTS_DIR, { recursive: true });
const outPath = join(EXPORTS_DIR, `${agentId}.md`);
writeFileSync(outPath, markdown, 'utf-8');

outro(`Exportado para ${relative(ROOT, outPath)}`);
