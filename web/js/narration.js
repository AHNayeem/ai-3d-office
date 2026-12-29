// What the tour and the safety announcements say. The recorded voice in voice/ reads exactly these sentences,
// so a changed sentence needs a new recording (its times are in js/voicetimes.js).
export const NARRATION = [
  ['hello', ['Welcome'], [
    ['Hello, and welcome. This is a smart office, where people, robots and AI agents work side by side.'],
    ['In about six minutes you will see who does what, how the AI helps, and how each part of the office works.'],
    ['The clock in here is the real clock. People come in, work, take a break and head out, just as they do on a real day.'],
  ]],
  ['door', ['The day begins'], [
    ['Two gate keepers open the door for everybody who comes to work.'],
    ['Everyone holds a card to this reader. The time goes straight into the attendance, so nobody has to write it down.'],
    ['Here is that same attendance in the dashboard: who is in, who is late, and how the day is going.'],
    ['At the reception, one colleague works at the desk. The other one talks to visitors and helps them out.'],
  ]],
  ['visitor', ['A visitor arrives'], [
    ['A visitor shows a QR code at the kiosk. It asks before it takes a photo, and no is fine too.'],
    ['Then the host gets a message, and says yes or no. The pass opens only the rooms this visit needs.'],
    ['The visitor waits here in the lounge, meets the host, and leaves. The pass then stops working by itself.'],
  ]],
  ['teams', ['Who does what'], [
    ['Software development builds the products. Everyone has a role, a list of tasks, and a computer you can look at.'],
    ['Click a computer to see what is being done on it. Click a person, and they raise a hand and say hi.'],
    ['Sales finds new clients, writes the offers, and follows up on every order.'],
    ['Finance looks after the budget and the payments. This door opens only with the right card.'],
    ['HR takes care of leave, overtime, and everybody who is new here.'],
  ]],
  ['tasks', ['How a task gets done'], [
    ['Say what you need, in your own words. The AI works out what you mean, finds the right person, and the work begins.'],
    ['The task board keeps up by itself. Every card shows who is on it, how far along it is, and when it is due.'],
    ['When the work is finished, the colleague tells you out loud, and the result waits for your approval.'],
  ]],
  ['ceo', ['The Director or CEO'], [
    ['From this room the whole office can be followed: who is here, who does what, and what is late.'],
    ['Leave, purchases, tenders and finished work wait on one page for a yes. One click, and things move on.'],
    ['The AI can also write a short briefing: what went well, what is late, and what needs a decision.'],
  ]],
  ['ask', ['Ask the office'], [
    ['The round button on the right takes any question or order, typed or spoken.'],
    ['Ask a question, and the answer comes as figures, a table or a chart, whichever suits it best.'],
    ['Or give an order, such as a glass of water. Somebody gets up, brings it, and tells you when it is done.'],
  ]],
  ['meeting', ['Meetings write themselves'], [
    ['When a meeting starts, everybody who is invited walks here. The room is already booked in the calendar.'],
    ['The AI note taker writes down what is said, then the main points, the decisions, and who does what. Everybody gets the notes.'],
  ]],
  ['agents', ['Eight AI agents'], [
    ['Watch the small lights. They are eight AI agents, and each one has a name and a job.'],
    ['Aurora turns the lights off when a room is empty. Yukon cools only the rooms that people are in.'],
    ['Niagara reads the meters. When the sun is out, the solar panels carry a part of the load.'],
    ['You can make your own rules too. Choose what has to happen, and what the office does about it. The rest is automatic.'],
    ['The servers stand in the IT room, and the robots charge here. When the floor gets dirty, the vacuums set off by themselves.'],
  ]],
  ['breaks', ['Tea, lunch and a quiet corner'], [
    ['The coffee shop sends tea and breakfast to every desk. Order from your room, and somebody brings it to you.'],
    ['This is the library. Books, armchairs, and a quiet corner for anyone who wants to read or think.'],
  ]],
  ['upstairs', ['Upstairs'], [
    ['CPD buys everything for the office. Three suppliers give a price, the best one is suggested, and the Director or CEO approves.'],
    ['The tender team finds the right tenders, writes the bids, and keeps the deadlines.'],
    ['In the experience centre visitors can try things: a wide screen, a model of the building, and a corner for virtual reality.'],
  ]],
  ['business', ['The business floor'], [
    ['Accounts sends out the invoices, books the costs, and reminds clients who are late.'],
    ['Payroll puts together attendance, overtime and leave, and gets the salaries ready for approval.'],
    ['The Chief Technology Officer looks after the systems, the security, and the technical plans.'],
    ['The ERP team keeps all the figures in one place: sales, costs, cash and tenders on a single page.'],
    ['Drop in a document, and the AI finds the main points, the deadlines, the amounts and the risks.'],
  ]],
  ['track', ['Where everybody is'], [
    ['On the live map you see who is where right now, and the way each person took through the day.'],
    ['Every order you give is listed here too, from the moment you give it until it is finished.'],
  ]],
  ['safety', ['When something goes wrong'], [
    ['If a fire starts in the coffee shop, the alarm sounds, every door opens, and the power there goes off.'],
    ['Green arrows on the floor show the way out. Outside, the office counts who has arrived.'],
    ['A little smoke on the balcony needs no evacuation. One colleague puts it out.'],
  ]],
  ['bye', ['Now it is yours'], [
    ['That was our office. You can start this tour again any time, with the button at the bottom.'],
    ['Thanks for coming by. Now it is yours: click anywhere, and have a look around.'],
  ]],
];
export const ALERTS = [
  ['fire', ['Attention, please. There is a fire in the coffee shop. Leave the building now, and follow the green arrows.']],
  ['all', ['Everybody is out and counted. Thank you for staying calm.']],
  ['smoke', ['There is a little smoke on the balcony. Nobody has to leave. A colleague is on the way.']],
  ['clear', ['The smoke is gone. Everything is fine again.']],
];
