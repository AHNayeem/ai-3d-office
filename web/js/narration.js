// What the tour and the safety announcements say. The recorded voice in voice/ reads exactly these sentences,
// so a changed sentence needs a new recording (its times are in js/voicetimes.js).
export const NARRATION = [
  ['hello', ['Good to see you', 'আপনাকে স্বাগতম'], [
    ['Hello, and welcome. This is a smart office, where people, robots and AI agents work side by side.', 'আসসালামু আলাইকুম। স্বাগতম আমাদের স্মার্ট অফিসে। এখানে মানুষ, রোবট আর এআই এজেন্ট, সবাই একসঙ্গে কাজ করে।'],
    ['The clock in here is the real clock. People come in, work, take a break and go home, just as they do on a real day.', 'এখানকার ঘড়ি চলে আসল সময় ধরে। সবাই আসেন, কাজ করেন, একটু বিরতি নেন, তারপর বাসায় ফেরেন। ঠিক সত্যিকারের একটা দিন।'],
    ['I will show you around in about five minutes. You can pause, go back, or skip a part whenever you like.', 'মিনিট পাঁচেকেই ঘুরে দেখাব পুরো অফিস। চাইলে থামাতে পারেন, পেছনে যেতে পারেন, সামনেও।'],
  ]],
  ['door', ['The entrance', 'প্রবেশপথ'], [
    ['Two gate keepers open the door for everybody who comes to work.', 'সবার জন্য দরজা খুলে দেন দুজন গেট কিপার।'],
    ['Everyone holds a card to this reader. The time goes straight into the attendance, so nobody has to write it down.', 'এই রিডারে কার্ড ছোঁয়ালেই হলো। সময়টা সোজা চলে যায় হাজিরায়, কাউকে লিখতে হয় না।'],
    ['Two receptionists answer questions and pick up the phone. One of them is always at the desk.', 'রিসেপশনে আছেন দুজন। তাঁরা প্রশ্নের উত্তর দেন, ফোনও ধরেন। ডেস্কে একজন সবসময় থাকেন।'],
  ]],
  ['visitor', ['A visitor arrives', 'একজন ভিজিটর এলেন'], [
    ['A visitor shows a QR code at the kiosk. It asks before it takes a photo, and no is fine too.', 'ভিজিটর এলে কিয়স্কে কিউআর কোড দেখান। ছবি তোলার আগে কিয়স্ক অনুমতি নেয়। না বললেও সমস্যা নেই।'],
    ['Then the host gets a message, and says yes or no. The pass opens only the rooms this visit needs.', 'খবর চলে যায় হোস্টের কাছে, তিনি হ্যাঁ বা না বলেন। পাস দিয়ে খোলে শুধু দরকারি রুমগুলো।'],
    ['The visitor waits here in the lounge, meets the host, and leaves. The pass then stops working by itself.', 'ভিজিটর লাউঞ্জে একটু বসেন, কাজ সারেন, তারপর চলে যান। পাসও তখন নিজে থেকেই বন্ধ।'],
  ]],
  ['teams', ['The teams', 'টিমগুলো'], [
    ['This is software development. You give a task by typing or speaking, and the right person starts on it.', 'এটা সফটওয়্যার ডেভেলপমেন্ট। আপনি লিখে বা বলে কাজ দিন, ঠিক মানুষটা কাজ শুরু করে দেবেন।'],
    ['Click a computer to see what is being done on it. Click a person, and they raise a hand and say hi.', 'কম্পিউটারে ক্লিক করুন, দেখবেন কী কাজ চলছে। আর মানুষের ওপর ক্লিক করলে হাত তুলে হাই বলেন।'],
    ['Sales and marketing sit in the middle of the floor. The task board keeps up with their work by itself.', 'মাঝখানে সেলস আর মার্কেটিং। কাজ যত এগোয়, টাস্ক বোর্ডও নিজে থেকে বদলে যায়।'],
    ['Finance looks after invoices, payments and the budget. This door opens only with the right card.', 'ফাইন্যান্স সামলায় ইনভয়েস, পেমেন্ট আর বাজেট। এই দরজা খোলে শুধু সঠিক কার্ডে।'],
  ]],
  ['ceo', ['The Director or CEO', 'ডিরেক্টর বা সিইও'], [
    ['From this room the whole office can be followed: who is here, who does what, and what is late.', 'এই রুম থেকে পুরো অফিস চোখের সামনে। কে আছেন, কে কী করছেন, কোথায় দেরি হচ্ছে।'],
    ['Finished work, leave and purchases wait here for a yes. Every day ends with a report, and every report is kept.', 'শেষ হওয়া কাজ, ছুটি, কেনাকাটা, সব এখানে অনুমোদনের জন্য আসে। দিন শেষে রিপোর্ট তৈরি, আর সব রিপোর্ট জমা থাকে।'],
  ]],
  ['meeting', ['Meetings write themselves', 'মিটিং নিজেই লেখা হয়'], [
    ['When a meeting starts, everybody who is invited walks here. The room is already booked in the calendar.', 'মিটিংয়ের সময় হলে সবাই চলে আসেন এখানে। রুমটা আগে থেকেই বুক করা থাকে।'],
    ['The note taker writes down what is said, then the main points, the decisions, and who does what. Everybody gets the notes.', 'নোট টেকার সব কথা লিখে রাখে। মূল পয়েন্ট, সিদ্ধান্ত, কার কোন কাজ। তারপর নোট পৌঁছে যায় সবার কাছে।'],
  ]],
  ['breaks', ['Tea, lunch and prayer', 'চা, লাঞ্চ ও নামাজ'], [
    ['The coffee shop sends tea and breakfast to every desk. Order from your room, and somebody brings it to you.', 'কফি শপ থেকে চা নাশতা চলে আসে একদম ডেস্কে। নিজের রুম থেকেই অর্ডার দিন, একজন এসে দিয়ে যাবেন।'],
    ['Books stand in this room, and at the prayer times the mats are ready.', 'এই রুমে আছে বই। আর নামাজের সময় জায়নামাজ রেডি থাকে।'],
  ]],
  ['agents', ['Eight AI agents', 'আটজন এআই এজেন্ট'], [
    ['Watch the small lights. They are eight AI agents, and each one has a name and a job.', 'ছোট ছোট আলোগুলো খেয়াল করুন। এরা আটজন এআই এজেন্ট। প্রত্যেকের একটা নাম আছে, আর আছে নিজের কাজ।'],
    ['Jonaki turns the lights off when a room is empty. Shitol cools only the rooms that people are in.', 'রুম খালি হলেই লাইট নেভায় জোনাকি। আর শীতল ঠান্ডা রাখে শুধু সেই রুম, যেখানে মানুষ আছে।'],
    ['Urja reads the meters. When the sun is out, the solar panels carry a part of the load.', 'মিটারের দিকে চোখ রাখে ঊর্জা। রোদ থাকলে বিদ্যুতের একটা অংশ আসে সোলার প্যানেল থেকে।'],
    ['The servers stand in the IT room, and the robots charge here. When the floor gets dirty, the vacuums set off by themselves.', 'আইটি রুমে থাকে সার্ভার, আর রোবটরা এখানে চার্জ নেয়। ফ্লোরে ময়লা পড়লেই ভ্যাকুয়াম নিজে বের হয়ে আসে।'],
  ]],
  ['upstairs', ['Upstairs', 'ওপরের তলা'], [
    ['CPD buys everything for the office. Three suppliers give a price, then the Director or CEO approves.', 'অফিসের সব কেনাকাটা করে সিপিডি। তিনজন সাপ্লায়ার দাম দেন, তারপর অনুমোদন করেন ডিরেক্টর বা সিইও।'],
    ['The tender team finds the right tenders, writes the bids, and keeps the deadlines.', 'টেন্ডার টিম খুঁজে বের করে ঠিক টেন্ডারটা, বিড লেখে, শেষ তারিখও মনে রাখে।'],
    ['In the experience centre visitors can try things: a wide screen, a model of the building, and a corner for virtual reality.', 'এটা এক্সপেরিয়েন্স সেন্টার। বড় স্ক্রিন, বিল্ডিংয়ের মডেল, ভিআর কর্নার, সবই ভিজিটররা নিজে দেখতে পারেন।'],
  ]],
  ['safety', ['When something goes wrong', 'কোনো বিপদ হলে'], [
    ['If a fire starts in the coffee shop, the alarm sounds, every door opens, and the power there goes off.', 'কফি শপে আগুন লাগলে সঙ্গে সঙ্গে অ্যালার্ম বাজে। সব দরজা খুলে যায়, ওখানকার বিদ্যুৎ বন্ধ হয়ে যায়।'],
    ['Green arrows on the floor show the way out. Outside, the office counts who has arrived.', 'মেঝেতে জ্বলে ওঠে সবুজ তীর, সেটাই বের হওয়ার পথ। কে কে বাইরে পৌঁছেছেন, অফিস গুনে রাখে।'],
    ['A little smoke on the balcony needs no evacuation. One colleague puts it out. You can start both demonstrations yourself.', 'বারান্দায় অল্প ধোঁয়া হলে সবাইকে বের হতে হয় না, একজন সহকর্মীই নিভিয়ে ফেলেন। দুটো ডেমোই আপনি চালিয়ে দেখতে পারেন।'],
  ]],
  ['ask', ['Ask the office', 'অফিসকে জিজ্ঞেস করুন'], [
    ['The round button on the right takes any question or order, typed or spoken. Who is late? Bring tea. Book the meeting room.', 'ডান পাশের গোল বোতামে যা খুশি জিজ্ঞেস করুন, লিখে বা বলে। আজ কে দেরি করেছেন? চা দাও। মিটিং রুম বুক করো।'],
    ['With Walk inside you go through the rooms yourself, or you take a colleague for a walk with the joystick.', 'চাইলে নিজেই ভেতরে হাঁটুন। কিংবা জয়স্টিক দিয়ে একজন সহকর্মীকে হাঁটান।'],
  ]],
  ['bye', ['See you soon', 'আবার দেখা হবে'], [
    ['That was our office. Thank you for your time. Now it is yours: click anywhere, and look around.', 'এই ছিল আমাদের অফিস। সঙ্গে থাকার জন্য ধন্যবাদ। এবার অফিসটা আপনার, যেখানে খুশি ক্লিক করে দেখুন।'],
  ]],
];
export const ALERTS = [
  ['fire', ['Attention, please. There is a fire in the coffee shop. Leave the building now, and follow the green arrows.', 'সবাই শুনুন। কফি শপে আগুন লেগেছে। এখনই বের হয়ে যান, সবুজ তীর ধরে চলুন।']],
  ['all', ['Everybody is out and counted. Thank you for staying calm.', 'সবাই বাইরে চলে এসেছেন, গোনা শেষ। শান্ত থাকার জন্য ধন্যবাদ।']],
  ['smoke', ['There is a little smoke on the balcony. Nobody has to leave. A colleague is on the way.', 'বারান্দায় একটু ধোঁয়া দেখা যাচ্ছে। কাউকে বের হতে হবে না, একজন সহকর্মী যাচ্ছেন।']],
  ['clear', ['The smoke is gone. Everything is fine again.', 'ধোঁয়া চলে গেছে। এখন সব ঠিক আছে।']],
];
