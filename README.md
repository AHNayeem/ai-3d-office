# ai-3d-office

**Navigate Group Canada**: a smart 3D office with its dashboard, on your own computer or server.

The same 3D office and dashboard as in Claude, with its own server and database in this folder. The people in it are demo people, and every report says so (`"demo": true`).

## What you need

| | |
|---|---|
| Computer | Mac, Windows 10 or 11, or Linux. A server needs about 200 MB of free memory and 200 MB of disk space. |
| Node.js | version 20 or newer, from https://nodejs.org (take the LTS version). Check it with `node -v`. On Linux the start file can download it for you. |
| Browser | a current Chrome, Edge, Safari or Firefox. The 3D office is drawn on the computer that looks at it, so that one needs working graphics (WebGL). |
| Internet | only for the texts written by AI. Everything else works offline. |
| Git | only if you get the files with `git clone`. |
| AI key | optional, a free one is enough. See "Writing by AI". |

You do **not** need npm packages, a database program or Docker. Everything is in this folder.

To connect another app, Claude or Cursor to the office, see [Connect another app (MCP)](#connect-another-app-mcp).

## Get the files

    git clone https://github.com/AHNayeem/ai-3d-office.git
    cd ai-3d-office

Or press **Code, Download ZIP** on the GitHub page and unpack it. A new copy starts with the demo people and makes its own `data/` folder and its own key at the first start.

## Run it on a Mac

1. Install Node.js 20 or newer from https://nodejs.org.
2. Double-click **Start Ascent Office.command**. The office opens at http://localhost:4820.
3. Keep the Terminal window open. Closing it stops the office.

If macOS does not let you open the file, open Terminal, type `cd ` with a space, drag the folder into the window, press Return, and then run:

    node app.mjs

macOS may ask once whether Terminal may use the Documents folder: allow it.

**Start by itself:** double-click **Auto Start ON.command** once. The office then runs in the background without a Terminal window and starts at every login. If macOS asks whether node may access the Documents folder, allow it. **Start Ascent Office.command** then only opens the page. After an update of the files the office restarts by itself within a few seconds. **Auto Start OFF.command** stops it and ends the auto start; the saved data stays.

It does not run while the Mac is off, asleep or logged out. The setting is one file, `~/Library/LaunchAgents/com.ascentgroup.office.plist`; messages are in `~/Library/Logs/ascent-office.log`. Double-click ON again after moving this folder.

## Run it on Windows

1. Install Node.js 20 or newer from https://nodejs.org (the Windows Installer, all default choices).
2. Double-click **Start Ascent Office.bat**. The office opens at http://localhost:4820.
3. Keep the black window open. Closing it stops the office.

If Windows shows "Windows protected your PC", press **More info, Run anyway**, or open the folder in a terminal (right-click, **Open in Terminal**) and run:

    node app.mjs

**Start by itself:** press `Windows + R`, type `shell:startup` and press Enter. Put a shortcut to **Start Ascent Office.bat** in the folder that opens. The office then starts at every login, in a window that you can minimize. The two Auto Start files are only for a Mac.

## Run it on Linux

Open a terminal in the folder and run:

    ./start-linux.sh

If it says "Permission denied", run `chmod +x start-linux.sh` once. When Node.js is missing, the file offers to download it from nodejs.org into this folder (`.node`); nothing else on the computer changes. Then the office opens at http://localhost:4820. Keep the window open. Closing it stops the office.

**By double-click:** many Linux desktops open such a file in a text editor instead of running it. Right-click it and choose **Run as a Program**, or run this once to get an icon named **AI 3D Office** in the application menu and on the desktop:

    ./start-linux.sh icon

| Command | What it does |
|---|---|
| `./start-linux.sh` | starts the office, or opens it if it is already running |
| `./start-linux.sh on` | keeps it running in the background, also after a restart of the computer (uses pm2) |
| `./start-linux.sh public` | the same, and opens it at the public IP address of a server, with a login page |
| `./start-linux.sh login` | makes you the admin with your own email and password, and ends the demo login |
| `./start-linux.sh private` | closes the public address again |
| `./start-linux.sh off` | stops the office and takes it out of pm2; the saved data stays |
| `./start-linux.sh status` | says whether it is running, and at which address |
| `./start-linux.sh icon` | makes the icon; do it again after moving the folder |

## Run it on a server

These steps are for a Linux server such as Ubuntu that you can reach with SSH. Hosting that only serves files or short functions (GitHub Pages, Vercel, Netlify) does not fit: the office has to run all day and keeps its data on the disk.

The office runs there with [pm2](https://pm2.keymetrics.io).

**1. Get the files**

Sign in to the server with SSH as a normal user who may use `sudo`, and run:

    git clone https://github.com/AHNayeem/ai-3d-office.git
    cd ai-3d-office

If the repository is private, GitHub asks for a sign-in here. You can also copy the folder to the server with `scp`.

**2. Start it at the public IP address**

    ./start-linux.sh public

This gets Node.js and pm2 if they are missing, starts the office with pm2, makes it start again after a restart of the server, and opens it at

    http://YOUR-PUBLIC-IP:4880

If it does not open there, allow **TCP port 4880** in the firewall of your hosting provider (called Security Group, Firewall or Network Rules). If the firewall `ufw` is on, the command offers to allow the port there. Another port: `PUBLIC_PORT=8080 ./start-linux.sh public`.

**3. Sign in**

At first the demo login works:

| | |
|---|---|
| Email | `demo@office.example` |
| Password | `demo12345` |

> **Everybody can know the demo login, because it is written here.** Whoever uses it can see and change the office, the staff and the reports, and use, replace or remove a saved AI key (its text is never shown). Make your own account before you enter anything real.

With the demo login you can test everything, also the connection to your own app: **Dashboard, Connect your app** shows a key that begins with `office_demo_`. It works like the real key, but only while the demo login exists. When you have your own account, copy the office key into your app instead.

Your own account, as the admin:

    ./start-linux.sh login

It asks for your email and a password with at least 10 characters. The demo login then stops working. Run it again whenever you have forgotten the password. After ten wrong attempts the login page waits 15 minutes. "Remember me" keeps you signed in for 30 days, otherwise until the browser is closed, at most 12 hours. To sign out: **Settings, Users, Sign out on this device**.

#### Accounts for several people

Sign in as the admin and open **Settings, Users**. Type a name and an email, choose the kind of account and press **Add a user**. If you leave the password empty, the office makes one. It is shown once, with a button that copies the address, the email and the password. The office does not send it by mail, so pass it on yourself.

| | Admin | User |
|---|---|---|
| The office, tasks, HR, meetings, reports, purchases, company settings | yes | yes |
| Salaries | yes | no |
| The office key, AI keys, the page **Connect your app** | yes | no |
| Adding and removing accounts | yes | no |

- The admin can give a new password, change the kind of account and remove somebody. That person is then signed out at once. One admin always stays.
- Everybody can change the own password under **Settings, Users**.
- The demo login can be switched on and off there too. It sees everything except the accounts and the real office key.
- **Several people can work at the same time.** What one person changes appears for the others after about three seconds. If two people change different parts of the same thing, both changes stay. If both change exactly the same field, the later one counts. Everybody has their own Command chat.
- While the server restarts, open pages keep what you do and save it when the server is back. Do not close the page in that time.
- These accounts are for the people who use this software. They are separate from the employees in **Settings, Team**.

The login page shows the name and the logo from **Settings, Company**. The small picture in the browser tab is the same logo, or a red maple leaf while there is none. Browsers keep the old picture for a while: reload the page with `Ctrl + F5` (Mac: `Cmd + Shift + R`).

**4. Use a domain with https for daily work**

At a plain IP address nothing is encrypted: on the way, others can read the password and the data. Browsers also do not allow the microphone there, so voice commands do not work. With a domain both are solved. Point the domain to the server, install Caddy (https://caddyserver.com/docs/install), which gets the https certificate by itself, and write this in `/etc/caddy/Caddyfile` with your own domain:

```
office.example.com {
    reverse_proxy 127.0.0.1:4880
}
```

    sudo systemctl reload caddy

Open ports 80 and 443 in the firewall and close 4880 there again. The office is then at `https://office.example.com` with the same accounts, and other apps use `https://office.example.com/mcp` with the office key.

**Without a public address:** start it with `./start-linux.sh on` instead. It then answers only on the server itself, without a login. To open it, run this on your own computer, leave it running and open http://localhost:4820:

    ssh -N -L 4820:127.0.0.1:4820 you@your-server

Never open port 4820 in the firewall.

**pm2**

| Command | What it does |
|---|---|
| `pm2 ls` | shows whether the office (`ai-3d-office`) is running |
| `pm2 logs ai-3d-office` | shows its messages |
| `pm2 restart ai-3d-office` | restarts it |
| `pm2 stop ai-3d-office` | stops it until the next start |

If you prefer to do everything with pm2 yourself:

    npm install -g pm2
    pm2 start ecosystem.config.cjs
    pm2 save
    pm2 startup

The last command shows a line that you have to run once. For the public address run `node app.mjs --login demo` before the start, or `node app.mjs --login own` and type your email and your password, one line each, which makes you the admin. Always run one process, not the cluster mode, because the office keeps its data in files. It works on Dhaka time, whatever the time zone of the server is.

**5. Update it**

    cd ai-3d-office && git pull

It restarts by itself within a few seconds. Reload the page in the browser. The `data/` folder is not touched.

## If something does not work

| What you see | What to do |
|---|---|
| `node` is not found, or "Node.js 20 or newer was not found" | Install Node.js from https://nodejs.org, close the window and start again. |
| The address is not 4820 | The port was taken, so the office took the next free one. The window shows the address. A port of your own on a Mac or Linux: `PORT=5820 node app.mjs`; in Windows PowerShell: `$env:PORT=5820; node app.mjs`. |
| "Open the office at http://localhost:4820" | You opened it under another name or address. Use exactly this one. On a server run `./start-linux.sh public` and use port 4880. |
| The public address does not open | Run `./start-linux.sh status`. If it shows the address, the port is still closed in the firewall of your hosting provider. |
| You forgot your password | An admin gives you a new one under **Settings, Users**. An admin runs `./start-linux.sh login` on the server. |
| You do not see salaries, keys or **Add a user** | Your account is a user, or the demo login. An admin can change the kind of account. |
| The page has no **Settings, Users** | You opened it on the computer itself, without the login. Open it at the public address. |
| "Too many attempts" on the login page | Wait 15 minutes, or run `pm2 restart ai-3d-office` on the server. |
| The page is empty or the 3D view stays black | Update the browser and switch on hardware acceleration in its settings. |
| Robots do not write anything | Add a key in **Settings, AI keys**. |

Days are recorded while the office is running, also when the browser page is closed. A day on which it never ran is shown as a sample day. While the computer sleeps nothing is written; the day is completed when it wakes on the same day.

## Connect another app (MCP)

The office has its own MCP server. Your app, Claude, Cursor or any other MCP client can ask it who is in, what everybody is doing, and for every report. It only reads and never changes anything.

### 1. Get the address and the key

1. Start the office.
2. Open **Dashboard, Connect your app** (or **Settings, AI keys, Key for other apps**).
3. Copy the two values:

| | |
|---|---|
| Address | `http://127.0.0.1:4820/mcp` (the page shows another port if 4820 was taken) |
| Key | begins with `office_`, or with `office_demo_` when you are signed in with the demo login |

Whoever has the key can read the reports. Do not put it in code that goes to GitHub. **Make a new key** on the same page ends the old one.

### 2. Test it

Put your key in place of `YOUR_KEY`. In Windows PowerShell write `curl.exe` instead of `curl`.

    curl -H "Authorization: Bearer YOUR_KEY" http://127.0.0.1:4820/api/office_now

You get the office as JSON. If you get `401`, the key is wrong.

### 3. Connect your app

**A. Your own app with an "Add MCP server" form**

| Field | What to enter |
|---|---|
| Server name | `Ascent Office` |
| Transport | Streamable HTTP |
| MCP server URL | `http://127.0.0.1:4820/mcp` |
| Authentication | Bearer token |
| Bearer token / API key | your office key |
| Agent name | `Ascent Office Agent` |

Then press **Test connection** and **Save & discover tools**. The dashboard page has a copy button for every field, also for the description. If the app says that local addresses are blocked, add `127.0.0.1` (or the IP address of your server) to `MCP_ALLOWED_HOSTS` on its server and restart it. This address works only when the app's server runs on the same computer as the office, see "Where the other app runs".

**B. Claude desktop**

1. In the office press **Copy the settings for Claude desktop or Cursor** on the page **Connect your app**. You get a block like this, with the right paths for your computer:

```json
{
  "mcpServers": {
    "ascent-office": {
      "command": "/usr/local/bin/node",
      "args": ["/Users/you/Documents/ascent-office/app.mjs", "--mcp"]
    }
  }
}
```

2. In Claude desktop open **Settings, Developer, Edit Config**. The file is
   `~/Library/Application Support/Claude/claude_desktop_config.json` on a Mac and
   `%APPDATA%\Claude\claude_desktop_config.json` on Windows.
3. Paste the block and save. If the file already has `mcpServers`, add only the part `"ascent-office": { ... }` inside it.
4. Quit Claude desktop completely and open it again. Ask for example: "Who is in the office now?"

On Windows a path in this file needs double backslashes, such as `C:\\Users\\you\\ai-3d-office\\app.mjs`. The copy button writes them that way. No key is needed here, because the program is started on your own computer. It also answers while the office itself is not running.

**C. Cursor**

Put this in `~/.cursor/mcp.json` (Windows: `%USERPROFILE%\.cursor\mcp.json`), or use the block from B. The office must be running.

```json
{
  "mcpServers": {
    "ascent-office": {
      "url": "http://127.0.0.1:4820/mcp",
      "headers": { "Authorization": "Bearer YOUR_KEY" }
    }
  }
}
```

**D. Claude Code**

    claude mcp add --transport http ascent-office http://127.0.0.1:4820/mcp --header "Authorization: Bearer YOUR_KEY"
    claude mcp list

**E. Your own code**

    npm install @modelcontextprotocol/sdk

```js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const office = new Client({ name: 'my-app', version: '1.0.0' });
await office.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:4820/mcp'), {
  requestInit: { headers: { Authorization: `Bearer ${process.env.OFFICE_KEY}` } },
}));
const { structuredContent } = await office.callTool({ name: 'office_now', arguments: {} });
console.log(structuredContent);
```

**F. Without MCP, as plain JSON**

`GET http://127.0.0.1:4820/api/<tool>` with the same header, for example `/api/get_report?from=2026-12-01&to=2026-12-28`. `GET /api` lists all addresses.

### When it does not connect

| What you see | What to do |
|---|---|
| Connection refused | The office is not running, or it runs on another port. Look at the address in **Connect your app**. |
| `401` in the browser | That is normal, a browser does not send the key. Use step 2 to look at the data. |
| `401` in your app | The key is wrong or was renewed, or it was the key of the demo login and the demo login is switched off. Copy it again, and check that the header is `Authorization: Bearer <key>`. |
| `403`, "Open the office at http://localhost:4820" | The app calls the office under another name. Use exactly `127.0.0.1` or `localhost`. |
| `429` | Too many wrong keys. Wait a minute. |
| "Local address blocked" or similar in your app | Add the address without the port, such as `127.0.0.1` or the IP address of your server, to its `MCP_ALLOWED_HOSTS`. |
| The app is online, the office is at home | It cannot reach `127.0.0.1` on your computer. Put the office on a server and use `https://your-domain/mcp`, or for a trial `http://YOUR-PUBLIC-IP:4880/mcp`. |

### What an app can ask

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
| `get_devices` | all smart device systems, room by room: people, temperature, AC, lights, doors, face readers, cameras, network, safety, displays, vacuums, solar |
| `get_energy` | electricity today by use, room and half hour, and the last office days |
| `get_salary_sheet` | salaries, only while the owner has switched them on |

All tools only read. Chats with employees and email addresses are not available to other apps. Days that were never recorded are left out unless `include_sample` is true. Scores do include sample days and say how many (`sampleDays`).

### Where the other app runs

- On this computer: it works as it is.
- On another computer in the same network: switch on "Allow apps on other computers in this network" and use the address shown there (port 4920). macOS may ask whether Node may accept connections. The traffic is not encrypted, so only do this on a network you trust.
- Somewhere on the internet: this computer cannot be reached from there. Run the office on a server, see [Run it on a server](#run-it-on-a-server). The page **Connect your app** then shows the right address. With the demo login it shows a key for testing.

## Your company

**Settings, Company** holds the name, logo, slogan, address, phone, email, website and registration number. The name and the logo show at the top of the page, on the wall of the reception and on the sign outside; reports and other apps get the details too (the logo stays in the page).

## Writing by AI

Robot tasks, chat answers, the briefing and the meeting notes are written by an online AI. Nothing is installed on this computer for it. Open **Settings, AI keys**, get a key with the button there, paste it and save it (**Dashboard, AI model** shows the same choice). Then pick a model from the list; you can change the service and the model at any time, and take a separate model for difficult work.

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

## Tour, cameras and demonstrations

| What | Where |
| --- | --- |
| The menu with everything in groups: look around, rooms and floors, work, smart office, view and picture, settings | The Menu button at the top left. It opens and closes. |
| Tour of about five minutes, with a recorded voice and subtitles in English or Bangla | Auto tour, at the top or in the menu. The chapters, back, pause, next, voice on or off and the language are on the tour card. After office hours the tour shows a sample morning; the real records do not change. |
| Go inside a room and look around at eye level, 360 degrees | Menu, Rooms and floors, or Go inside on a room. Drag to look around, scroll or pinch to zoom, walk with the joystick or W A S D. |
| Full screen, zoom, north, day or night | The buttons at the right edge |
| Cinematic camera, floor plan | Menu, Look around |
| Full walls, ceiling, people, AI agents, zone colours, empty office | Menu, View and picture |
| Picture quality: Auto, Low, Medium, High, Ultra | Menu, View and picture. Choose Low if the picture is slow. |
| Walk somebody around | Menu, Look around, or the button on a person's page. Joystick, or W A S D and the arrows, Shift to run. Views: portrait, side, 360 degrees. |
| Fire in the coffee shop, small smoke on the balcony | Office, Fire and smoke. Nobody outside is called or written to. |
| Eight AI agents: Pahara (doors), Apon (visitors), Jonaki (lights), Shitol (AC), Panji (calendar), Kolom (meeting notes), Dak (messages), Urja (power) | Office, AI agents. Their lights move in the 3D office when they do something. |
| Visitor kiosk: code, photo only after a yes, the host's answer, a pass for certain rooms | Office, Visitor kiosk. Under Meetings, Visitors you can have the office ask you before every visitor. |
| Map, plan and devices of a room | Click a room name |

The voice of the tour and of the fire and smoke alarm is recorded and lies in `web/voice`, so it sounds the same on every device and needs no internet. The recorded texts are in `web/js/narration.js`; a changed text needs a new recording. Browsers play sound only after a click on the page.

You can also tell the Command button: "start the tour", "agun er demo dekhao", "floor plan dekhao", "Rafi ke hatao".

The first floor above the ground floor has a balcony, an experience centre and a tender team. An office saved earlier gets the tender team once; you can change or delete it under Settings, Team.

## Commands

The **Command** button (or Ctrl+K) takes orders and questions for the whole office, typed or spoken, in English, Bangla or Banglish. Without an AI it answers questions about the office. With an AI connected it answers any question.

## Meeting notes by mail

After a meeting the note taker shows how the notes go to everybody who was there. This is a demo: no real mail is sent, and people without an address get a demo one that ends in `.example`.

## Data

Everything is in `data/`: one JSON file per record in `data/db`, photos in `data/photos`, switches and keys in `data/settings.json`, the accounts of the public address in `data/login.json` (passwords only as a hash). Copy `data/` to make a backup. It holds the office key, AI keys, staff and chats, so it must not go to GitHub: `.gitignore` keeps it out. To move the office to another computer, stop it there, copy `data/` into the new folder and start it. This copy and the one in Claude do not exchange data.

The weather is a stored forecast that ends on 12 January 2027.

The readings of the smart devices and the solar plant are samples, worked out from who is in which room, the settings, the time and the weather. No real device is connected yet. The switches in the page work on the 3D office and are saved.

## Latest changes

- 29 December 2026: the guided tour no longer goes black between two scenes. The camera glides over to the next place when the way is free; otherwise one picture melts into the next while both keep moving forward. English and Bangla.
- 28 December 2026: every command can be seen in the 3D office. Whoever it is for stands up, answers and does it: fetches the papers and starts the task, comes to the room, reads the mail, phones the suppliers, walks to the fault. Also "Tania ke uthe darate bolo", "Habib ke hat tule hi bolte bolo", "Arif ke baranda te jete bolo". People in a meeting or at lunch go back there afterwards.
- 28 December 2026: another responsibility for anybody, in the settings of the person (Kind of work) or by command: "Lipi er dayitto data analysis koro". Job title, purpose, skills and the daily tasks follow from that moment, and new work of that kind goes to them. Your own words work too. Robots can also guide visitors, take meeting notes, serve or clean; guide and note taker are one robot each, so two robots change places.
- 28 December 2026: the look of the robots can be changed: four heads, accent and body colour, or a human figure. In the robot's settings or by command: "Nova er rong lal koro".
- 28 December 2026: reception with two chairs. Daniel Carter does the desk work, Emily Brooks stands up for whoever comes, talks to them and walks them to the lounge. Each covers the breaks of the other. An office that renamed the two earlier receptionists keeps its own people.
- 28 December 2026: the CEO monitor is open when the page loads on a computer; the cross closes it. The device list at the lower right has a Hide and Show button, which is remembered.
- 28 December 2026: new interior. Solid partitions with dark caps and glass where it is needed, oak and carpet floors, warmer light with real shadows, more furniture. A verandah along the lounge side with chairs, a swing and a view of the street (Menu, Rooms and floors, or "baranda dekhao").
- 28 December 2026: face recognition at the door of every department, a device system of its own under Smart office, with who was recognised last. Sample readings, like the other devices.
- 28 December 2026: Portrait, Side, 360 and Walk for every person, on the card above the head and under Menu, Walk somebody around.
- 28 December 2026: after office hours the 3D office shows a sample day, marked as such at the top. Attendance and records are not touched, and one press shows the real time.
- 28 December 2026: new recording of the Bangla voice with livelier pacing and a cleaner sound.
- 28 December 2026: a loading screen with the company's logo, name and slogan (Settings, Company) and a bar that follows what has really arrived.
- 28 December 2026: digital displays with live figures: a touch table in the reception, wall displays in the IT room (power, solar battery, temperature), HR (attendance), Finance, Software Development (task board) and the meeting room, and a display with the company's logo at the lounge. They show the same figures as the dashboard, in English or Bangla, and are switched on and off with the other displays under Smart office.
- 28 December 2026: two fingers on the trackpad now always bring the office nearer. Before, when the pinch began on a room name or a panel, the browser enlarged the whole page and the controls slid out of the window.
- 28 December 2026: streets in Canadian styles around the office: wooden row houses, Victorian brick houses, a main street with shops, stone houses, a railway hotel, glass towers. Their windows light up at night.
- 28 December 2026: dark glass style with teal instead of blue, also on the login page. The logo and Menu are one button; the open menu shows the company's logo and name.
- 28 December 2026: the day and night button works at any hour. It shows the other light and goes back to the clock on the second press. Also by command: "day mode dao", "night mode koro".
- 28 December 2026: the office is easy to see at night. The rooms are lit in the picture after dark, also when the 8 pm rule has switched the lights off. Lighting status and energy figures do not change by this.
- 28 December 2026: new look and movement. Softer light worked out ahead, real materials, new furniture, displays, ceilings and glass partitions; people move their hands while they explain. The picture no longer stops when the view moves. A menu at the top left holds everything. Inside a room you stand at eye level, look around 360 degrees and walk with the joystick. Full screen button at the right edge. New tour with calm camera moves and a recorded female voice in English and Bangla.
- 28 December 2026: guided tour with a voice, fire and smoke demonstrations, eight AI agents, visitor kiosk with QR code, walking somebody around, cinematic camera, floor plan, layers, picture quality, full screen, room map and plan, experience centre, server racks, tender team, balcony.
- 28 December 2026: the buttons next to the close button no longer touch it (Command panel, Settings).
- 28 December 2026: accounts for several people, working at the same time, and the picture in the browser tab.

## For developers

`app.mjs` is built from `server/`, and the page is in `web/`. To change the server: `npm install`, edit `server/`, `npm run build`, `npm test`. Settings by environment: `PORT` (port), `OFFICE_DATA` (another data folder), `PUBLIC_PORT` (port of the login page, with `--login`), `OFFICE_NO_BROWSER=1` (does not open a browser), `OFFICE_BACKGROUND=1` (for a service: no browser, and it ends when `app.mjs` changes so that the service starts the new version).

Three.js (MIT), Anek Bangla, Barlow Condensed and Poppins (OFL) and Microsoft Rocketbox avatars (MIT) keep their licenses next to their files. The recorded voices were made with Kokoro 82M (Apache 2.0, English) and AI4Bharat Indic-TTS with the Vocos vocoder of BSC-LT (MIT and Apache 2.0, Bangla); see `web/voice/CREDITS.txt`.
