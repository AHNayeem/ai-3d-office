# Navigate Group Canada office on your own computer

The same 3D office and dashboard as in Claude, with its own server and database in this folder. The people in it are demo people, and every report says so (`"demo": true`).

## Start

Double-click **Start Ascent Office.command**. The office opens at http://localhost:4820. Keep the Terminal window open, closing it stops the office.

If macOS does not let you open the file, run this in Terminal:

    cd ~/Documents/ascent-office && node app.mjs

It needs Node.js 20 or newer (https://nodejs.org). Nothing has to be installed with npm. macOS may ask once whether Terminal may use the Documents folder: allow it.

Days are recorded while the office is running, also when the browser page is closed. A day on which it never ran is shown as a sample day. While the computer sleeps nothing is written; the day is completed when it wakes on the same day.

## Start by itself (Mac)

Double-click **Auto Start ON.command** once. The office then runs in the background without a Terminal window and starts at every login. If macOS asks whether node may access the Documents folder, allow it. **Start Ascent Office.command** then only opens the page. After an update of the files the office restarts by itself within a few seconds.

Double-click **Auto Start OFF.command** to stop it and to end the auto start. The saved data stays.

It does not run while the Mac is off, asleep or logged out. The setting is one file, `~/Library/LaunchAgents/com.ascentgroup.office.plist`; messages are in `~/Library/Logs/ascent-office.log`. Double-click ON again after moving this folder.

## Connect another app

Open **Dashboard, Connect your app** in the office. It shows the address and the key.

**An app with an "Add MCP server" form**: the same page lists every field with a copy button. Server name `Ascent Office`, transport Streamable HTTP, URL `http://127.0.0.1:4820/mcp`, authentication Bearer token with the office key. If that app blocks local addresses, add `127.0.0.1` to its `MCP_ALLOWED_HOSTS`.

**MCP over HTTP** (your own code): address `http://127.0.0.1:4820/mcp`, header `Authorization: Bearer <key>`.

```js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const office = new Client({ name: 'my-app', version: '1.0.0' });
await office.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:4820/mcp'), {
  requestInit: { headers: { Authorization: `Bearer ${process.env.OFFICE_KEY}` } },
}));
const { structuredContent } = await office.callTool({ name: 'office_now', arguments: {} });
```

**MCP over stdio** (Claude desktop, Cursor and others that start the server themselves): the button "Copy the settings" gives the block for their settings file. It runs `node app.mjs --mcp` and also answers while the office itself is not running.

**Plain JSON**, without MCP: `GET http://localhost:4820/api/office_now` with the same header. `GET /api` lists all addresses.

| Tool | Gives |
|---|---|
| `office_now` | who is in, what each person is doing, today's numbers, alerts |
| `list_departments`, `list_employees`, `get_employee` | departments, people, one person with tasks, leave and overtime |
| `list_tasks` | tasks by status, person, department or overdue |
| `list_days`, `get_day`, `get_report` | recorded days, one day, totals for a period |
| `get_performance` | scores for 7 or 30 days |
| `list_requests`, `list_meetings` | leave and overtime, meetings with notes and minutes |
| `get_activity` | minutes each person worked, met, sat idle, walked, chatted and prayed, with a time line |
| `get_visitors` | visitors of a day: who, from where, why, whom they saw, arrived, received, left |
| `get_automation` | rules, recurring tasks, links between the systems, faulty devices (samples), and what has run |
| `get_purchases` | purchases of CPD: step, quotations, supplier, taka, who approved when, budget, furniture and devices bought (sample data) |
| `get_services` | parking, parcels, supplies, repairs, notices, air quality, evacuation drills, lunch, birthdays and holidays (sample data) |
| `get_solar` | solar power now, battery, grid, today by half hour, the last office days |
| `get_devices` | all smart device systems, room by room: people, temperature, AC, lights, doors, cameras, network, safety, displays, vacuums, solar |
| `get_energy` | electricity today by use, room and half hour, and the last office days |
| `get_salary_sheet` | salaries, only while the owner has switched them on |

All tools only read. Chats with employees and email addresses are not available to other apps. Days that were never recorded are left out unless `include_sample` is true. Scores do include sample days and say how many (`sampleDays`).

### Where the other app runs

- On this computer: it works as it is.
- On another computer in the same network: switch on "Allow apps on other computers in this network" and use the address shown there (port 4920). macOS may ask whether Node may accept connections. The traffic is not encrypted, so only do this on a network you trust.
- Somewhere on the internet: this computer cannot be reached from there. It needs a secure tunnel or a server with https in between.

## Writing by AI

Robot tasks, chat answers, the briefing and the meeting notes are written by an online AI. Nothing is installed on this computer for it. Open **Dashboard, AI model**, choose a service, get its key with the button there, and save the key. Then pick a model from the list; you can change the service and the model at any time, and take a separate model for difficult work.

| Service | Cost | Key |
|---|---|---|
| Google Gemini | free plan | https://aistudio.google.com/apikey |
| Groq | free plan | https://console.groq.com/keys |
| OpenRouter | only its free models are listed | https://openrouter.ai/keys |
| Claude | paid | https://platform.claude.com/settings/keys |

The free plans have limits. With "When a limit is reached, use another connected free service" switched on, another service with a saved key takes over. The office data needed for a text is sent to the chosen company, and on a free plan it may use the text to improve its models. If billing is switched on in your Google project, Gemini is billed.

Claude can also use a sign-in on this computer:

    ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart

Its model is Claude Opus 5.6, which needs 30-day data retention at Anthropic. If it declines a request, another Claude model may answer instead.

Reading answers aloud uses the voices of your computer, and dictation uses your browser, which may send the sound to its maker.

## Commands

The **Command** button (or Ctrl+K) takes orders and questions for the whole office, typed or spoken, in English, Bangla or Banglish. Without an AI it answers questions about the office. With an AI connected it answers any question.

## Meeting notes by mail

After a meeting the note taker shows how the notes go to everybody who was there. This is a demo: no real mail is sent, and people without an address get a demo one that ends in `.example`.

## Data

Everything is in `data/`: one JSON file per record in `data/db`, photos in `data/photos`, switches and keys in `data/settings.json`. Copy `data/` to make a backup, and do not share `settings.json`. This copy and the one in Claude do not exchange data.

The weather is a stored forecast that ends on 12 January 2027.

The readings of the smart devices and the solar plant are samples, worked out from who is in which room, the settings, the time and the weather. No real device is connected yet. The switches in the page work on the 3D office and are saved.

## For developers

`app.mjs` is built from `server/`, and the page is in `web/`. To change the server: `npm install`, edit `server/`, `npm run build`, `npm test`. Another port: `PORT=5000 node app.mjs`. Another data folder: `OFFICE_DATA=/path`.

Three.js (MIT), Anek Bangla (OFL) and Microsoft Rocketbox avatars (MIT) keep their licenses next to their files.
# ai-3d-office
