// The MCP server for other apps.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { demoSource as src } from '../web/js/data.js';
import { ask, Refusal, TOOLS } from './tools.js';

// Tool lists go straight to a language model in many apps, and some models refuse "either this or that" types.
// So the list names one plain type for each input; the server still takes "true" for true and "7" for 7.
const plain = ({ anyOf, ...p }) => { if (!anyOf) return p; const { const: _c, enum: _e, ...first } = anyOf[0]; return { ...first, ...p }; };
const LIST = TOOLS.map(t => { const { properties = {}, required } = z.toJSONSchema(z.object(t.input), { io: 'input' }); return { name: t.name, title: t.title, description: t.description, inputSchema: { type: 'object', properties: Object.fromEntries(Object.entries(properties).map(([k, p]) => [k, plain(p)])), ...(required?.length ? { required } : {}) }, annotations: { title: t.title, readOnlyHint: true, openWorldHint: false } }; });

export function createMcp(engine, settings, seen = () => {}) {
  const s = new McpServer({ name: 'ascent-office', version: '1.0.0' }, { instructions: `Live information and reports of the ${engine.store.get('org', 'setup')?.co?.name || src.company} office: who is in, attendance, tasks, leave, overtime, meetings with their notes, activity (work, idle, walking, chatting), performance, smart devices, electricity and solar power. Times are local to the office (Asia/Dhaka). An answer with demo true is about demo people, not real ones. Start with office_now for the present and get_report for a period.` });
  for (const t of TOOLS) s.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.input, annotations: { readOnlyHint: true, openWorldHint: false } }, async args => {
    seen(t.name);
    try { const data = await ask(engine, settings, t, args); return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data }; }
    catch (e) { if (e instanceof Refusal) return { isError: true, content: [{ type: 'text', text: e.message }] }; console.error(e); return { isError: true, content: [{ type: 'text', text: 'Something went wrong in the office server.' }] }; }
  });
  s.server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: LIST })); return s;
}
