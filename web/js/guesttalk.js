// What visitors and the people they meet say: [speaker (0 the visitor, 1 the other), English, Bangla].
const first = v => v.name.split(' ')[0];
export const ARRIVE = (v, host) => [
  [1, 'Welcome to Navigate Group Canada. How can I help you?', 'নেভিগেট গ্রুপ কানাডায় স্বাগতম। কীভাবে সাহায্য করতে পারি?'],
  v.why === 'delivery' ? [0, `Hello, I have a delivery for ${host}.`, `হ্যালো, ${host}-এর জন্য একটা ডেলিভারি আছে।`] : v.why === 'interview' ? [0, `Hello, I am ${v.name}. I have an interview with ${host}.`, `হ্যালো, আমি ${v.name}। ${host}-এর কাছে আমার ইন্টারভিউ আছে।`] : [0, `Hello, I am ${v.name}${v.company ? ` from ${v.company}` : ''}. I am here to see ${host}.`, `হ্যালো, আমি ${v.name}${v.company ? `, ${v.company} থেকে` : ''}। ${host}-এর সাথে দেখা করতে এসেছি।`],
  [1, `Thank you, ${first(v)}. Here is your visitor badge.`, `ধন্যবাদ, ${first(v)}। এই নিন আপনার ভিজিটর ব্যাজ।`],
  [1, `Please take a seat in the lounge. I will tell ${host}.`, `লাউঞ্জে একটু বসুন। আমি ${host}-কে জানাচ্ছি।`],
  [0, 'Thank you very much.', 'অনেক ধন্যবাদ।'],
];
export const BYE = v => [[0, 'All done, thank you. Here is the badge.', 'কাজ শেষ, ধন্যবাদ। এই নিন ব্যাজ।'], [1, `Thank you for coming, ${first(v)}. Have a nice day!`, `আসার জন্য ধন্যবাদ, ${first(v)}। ভালো থাকবেন!`], [0, 'You too, goodbye.', 'আপনিও ভালো থাকবেন, আসি।']];
export const TALK = {
  meet: [[1, 'Good to see you. Shall we go through the points?', 'দেখা হয়ে ভালো লাগলো। পয়েন্টগুলো দেখি?'], [0, 'Yes, I brought the papers with me.', 'হ্যাঁ, কাগজপত্র নিয়ে এসেছি।'], [1, 'This part looks good to me.', 'এই অংশটা আমার ভালো লেগেছে।'], [0, 'Then we agree on the next step.', 'তাহলে পরের ধাপে আমরা একমত।'], [1, 'I will send you the summary.', 'আমি আপনাকে সারাংশ পাঠিয়ে দেব।']],
  client: [[1, 'Welcome. How is your business going?', 'স্বাগতম। আপনার ব্যবসা কেমন চলছে?'], [0, 'Very well. We would like to work with you.', 'খুব ভালো। আমরা আপনাদের সাথে কাজ করতে চাই।'], [1, 'Glad to hear it. What do you need first?', 'শুনে ভালো লাগলো। আগে কোনটা দরকার?'], [0, 'A clear plan and a quotation.', 'একটা পরিষ্কার প্ল্যান আর কোটেশন।'], [1, 'My team will prepare both.', 'আমার টিম দুটোই তৈরি করবে।']],
  interview: [[1, 'Please tell me about yourself.', 'নিজের সম্পর্কে বলুন।'], [0, 'I have worked in this field for four years.', 'আমি চার বছর ধরে এই কাজ করছি।'], [1, 'What are you most proud of?', 'কোন কাজটা নিয়ে সবচেয়ে গর্বিত?'], [0, 'I led a small team and we finished on time.', 'ছোট একটা টিম চালিয়ে সময়মতো কাজ শেষ করেছি।'], [1, 'Good. We will let you know soon.', 'ভালো। আমরা শিগগিরই জানাব।']],
  service: [[1, 'The unit makes a noise since yesterday.', 'কাল থেকে মেশিনটা শব্দ করছে।'], [0, 'I will check the filter and the fan.', 'ফিল্টার আর ফ্যান দেখে দিচ্ছি।'], [1, 'Do we need a new part?', 'নতুন পার্ট লাগবে?'], [0, 'No, cleaning is enough for now.', 'না, আপাতত পরিষ্কার করলেই হবে।']],
  delivery: [[0, 'Here are the boxes you ordered.', 'আপনার অর্ডারের বক্সগুলো এনেছি।'], [1, 'Let me check the list.', 'তালিকাটা মিলিয়ে নিই।'], [0, 'Please sign here.', 'এখানে সই করুন।'], [1, 'Everything is here, thank you.', 'সব ঠিক আছে, ধন্যবাদ।']],
  info: [[0, 'I would like to know about your services.', 'আপনাদের সার্ভিস সম্পর্কে জানতে চাই।'], [1, 'Of course. Here is a short overview.', 'অবশ্যই। সংক্ষেপে বলছি।'], [0, 'How long does a project take?', 'একটা প্রজেক্টে কত সময় লাগে?'], [1, 'It depends on the size. I will mail you the details.', 'কাজের আকারের ওপর নির্ভর করে। বিস্তারিত মেইল করে দেব।']],
};
