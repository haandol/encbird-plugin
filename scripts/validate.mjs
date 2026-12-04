import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import Ajv2020 from 'ajv/dist/2020.js';
import Ajv from 'ajv';
import { assertVersions } from './lib/version.mjs';
import { supportedContractVersion } from '../plugins/encbird/src/contract-version.ts';

const root = new URL('../', import.meta.url);
const version = await assertVersions(root);
const plugin = new URL('plugins/encbird/', root);
const json = async (file, base = plugin) => JSON.parse(await readFile(new URL(file, base), 'utf8'));
const ajv = new Ajv2020({ strict: true });
for (const [file, schema] of [['plugin.json', 'plugin.schema.json'], ['mcp.json', 'mcp.schema.json']]) {
  const validate = ajv.compile(await json(`docs/evidence/${schema}`, root));
  assert.ok(validate(await json(file)), `${file}: ${ajv.errorsText(validate.errors)}`);
}
const codex = await json('.codex-plugin/plugin.json');
const claude = await json('.claude-plugin/plugin.json');
const portable = await json('plugin.json');
for (const manifest of [codex, claude, portable]) {
  assert.equal(manifest.name, 'encbird'); assert.equal(manifest.author.name, 'EncBird'); assert.equal(manifest.homepage, 'https://encbird.com');
  assert.equal(manifest.repository, 'https://github.com/haandol/encbird-plugin'); assert.equal(manifest.version, version);
}
// Hosts launch Bun with the plugin-owned config so a project's .env or bunfig.toml cannot reach the bridge.
const launch = variable => ({ type: 'stdio', command: 'bun', args: ['--no-env-file', `--config=\${${variable}}/bunfig.toml`, `\${${variable}}/dist/index.js`] });
assert.deepEqual((await json('mcp.json')).mcpServers.encbird, launch('PLUGIN_ROOT'));
assert.deepEqual(codex.mcpServers.encbird, launch('PLUGIN_ROOT'));
assert.deepEqual((await json('.mcp.json')).mcpServers.encbird, launch('CLAUDE_PLUGIN_ROOT'));
assert.match(await readFile(new URL('bunfig.toml', plugin), 'utf8'), /^env = false$/m);
assert.match(await readFile(new URL('bunfig.toml', root), 'utf8'), /^env = false$/m);
const bunVersion = (await readFile(new URL('.bun-version', root), 'utf8')).trim();
const workspace = await json('package.json', root);
const pluginPackage = await json('package.json');
assert.equal(Bun.version, bunVersion, `Verification requires Bun ${bunVersion}.`);
assert.equal(workspace.packageManager, `bun@${bunVersion}`);
assert.deepEqual(workspace.engines, { bun: `>=${bunVersion}` });
assert.deepEqual(pluginPackage.engines, workspace.engines);
assert.equal((await readFile(new URL('.devcontainer/Dockerfile', root), 'utf8')).split('\n')[0], `ARG BUN_IMAGE=oven/bun:${bunVersion}-alpine`);
assert.match(await readFile(new URL('.github/workflows/ci.yaml', root), 'utf8'), new RegExp(`- bun: ${bunVersion.replaceAll('.', '\\.')}\n\\s+image: oven/bun:${bunVersion.replaceAll('.', '\\.')}-alpine\n`));
const lock = Bun.JSONC.parse(await readFile(new URL('bun.lock', root), 'utf8'));
assert.deepEqual(lock.workspaces['plugins/encbird'].dependencies, pluginPackage.dependencies);
assert.deepEqual(lock.workspaces['plugins/encbird'].devDependencies, pluginPackage.devDependencies);
assert.equal((await json('.agents/plugins/marketplace.json', root)).plugins[0].source.path, './plugins/encbird');
assert.equal((await json('.claude-plugin/marketplace.json', root)).plugins[0].source, './plugins/encbird');
const contract = await json('contracts/tools.json');
assert.equal(contract.status, 'backend-aligned');
assert.equal(contract.contractVersion, supportedContractVersion);
const canonicalRaw = await readFile(new URL('contracts/openapi.json', plugin));
const canonical = JSON.parse(canonicalRaw);
assert.equal(canonical.openapi, '3.1.0');
assert.deepEqual(Object.keys(canonical).sort(), ['components', 'info', 'jsonSchemaDialect', 'openapi', 'paths', 'servers']);
assert.equal(contract.openapiSha256, createHash('sha256').update(canonicalRaw).digest('hex'));
const expectedTools = [], expectedRoutes = {};
for (const [path, operations] of Object.entries(canonical.paths)) {
  for (const [method, operation] of Object.entries(operations)) {
    const name = operation['x-mcp-tool'];
    if (!name) continue;
    assert.equal(operation['x-mcp-input-schema'], undefined, 'Native OpenAPI is the sole input authority');
    const parameters = operation.parameters ?? [];
    const input = method === 'post' ? operation.requestBody.content['application/json'].schema : {
      type: 'object', properties: Object.fromEntries(parameters.map(p => [p['x-mcp-argument'] ?? p.name, p.schema])),
      required: parameters.filter(p => p.required).map(p => p['x-mcp-argument'] ?? p.name), additionalProperties: false,
    };
    expectedTools.push({ name, description: operation.summary, inputSchema: input, outputSchema: operation.responses['200'].content['application/json'].schema });
    expectedRoutes[name] = { method: method.toUpperCase(), path, operationId: operation.operationId,
      query: parameters.filter(p => p.in === 'query').map(p => p.name),
      pathArguments: Object.fromEntries(parameters.filter(p => p.in === 'path').map(p => [p.name, p['x-mcp-argument'] ?? p.name])),
    };
  }
}
assert.equal(expectedTools.length, 15);
assert.deepEqual(Object.keys(canonical.paths).filter(path => path.startsWith('/memory')).sort(), ['/memory-candidates', '/memory-candidates/{id}']);
assert.deepEqual(contract.tools.filter(tool => tool.name.includes('memory')).map(tool => tool.name).sort(), ['encbird_get_memory_candidate_status', 'encbird_submit_memory_candidates']);
// Brief pack requests carry only the confirmed situation; watch-out sources expose only their feedback label.
const briefTool = name => contract.tools.find(tool => tool.name === name);
assert.deepEqual(Object.keys(briefTool('encbird_preview_brief_pack').inputSchema.properties), []);
assert.deepEqual(Object.keys(briefTool('encbird_request_brief_pack').inputSchema.properties).sort(), ['approval', 'context', 'operationKey']);
const watchOutSource = briefTool('encbird_get_brief_pack').outputSchema.properties.data.properties.sections.properties.watchOuts.properties.items.items.properties.source;
assert.deepEqual(Object.keys(watchOutSource.properties).sort(), ['date', 'kind']);
assert.equal(watchOutSource.additionalProperties, false);
for (const name of ['encbird_save_suggested_expressions', 'encbird_save_freechat_scenarios']) {
  assert.ok(!contract.tools.some(tool => tool.name === name), 'Host-generated material saves are unavailable');
}
assert.equal(canonical.paths['/suggested-expressions'].post, undefined);
assert.equal(canonical.paths['/freechat-scenarios'].post, undefined);
const assertNoFactRefs = value => {
  if (!value || typeof value !== 'object') return;
  assert.ok(!Object.hasOwn(value, 'factRefs'), 'Memory references are not part of the public contract');
  assert.ok(!Array.isArray(value.required) || !value.required.includes('factRefs'), 'Memory references cannot be required');
  Object.values(value).forEach(assertNoFactRefs);
};
assertNoFactRefs(contract);
assert.deepEqual(contract.tools, expectedTools);
assert.deepEqual(contract.routes, expectedRoutes);
const contractAjv = new Ajv2020({ strict: true });
contractAjv.addKeyword({ keyword: 'x-maxUtf8Bytes', type: 'string', schemaType: 'number', validate: (limit, value) => Buffer.byteLength(value, 'utf8') <= limit });
for (const tool of contract.tools) { contractAjv.compile(tool.inputSchema); contractAjv.compile(tool.outputSchema); assert.equal(tool.inputSchema.additionalProperties, false); }
const samples = await json('contracts/serialization-samples.json');
assertNoFactRefs(samples);
assert.deepEqual(Object.keys(samples).sort(), contract.tools.map(tool => tool.name).sort());
for (const tool of contract.tools) {
  assert.ok(contractAjv.compile(tool.inputSchema)(samples[tool.name].input), `${tool.name}: request serialization sample`);
  assert.ok(contractAjv.compile(tool.outputSchema)(samples[tool.name].output), `${tool.name}: response serialization sample`);
}
const build = await json('dist/build-info.json');
const hash = async file => createHash('sha256').update(await readFile(new URL(file, plugin))).digest('hex');
assert.equal(build.contractsSha256, await hash('contracts/tools.json'));
assert.equal(build.bundleSha256, await hash('dist/index.js'));
assert.equal(build.cliSha256, await hash('dist/cli.js'));
assert.equal(build.bun, pluginPackage.engines.bun);
assert.equal(build.builtWithBun, bunVersion);
assert.deepEqual(build.dependencies, pluginPackage.dependencies);
await access(new URL('skills/encbird-learning/scripts/encbird.mjs', plugin));
await access(new URL('dist/THIRD_PARTY_LICENSES.txt', plugin));
await access(new URL('skills/encbird-learning/SKILL.md', plugin));
console.log(`Validated portable schemas, host manifests, marketplaces, ${contract.tools.length} tool schemas, and bundle/contract hashes (${contract.status}).`);
