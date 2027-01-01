import type { Faq, Point } from '@shared/lib/site';

// Ready website words. They work without AI, and are made only from what the person has ticked or typed,
// so nothing untrue comes on the website by itself. Marathi lines do not use the English spelling of a place.
export interface Two { en: string; mr: string }
export interface Facts { name: string; town: string; taluka: string; courses: { name: string; name_mr: string | null }[]; points: Point[] }

const P = (en: string, mr: string, say: string, say_mr: string) => ({ en, mr, say, say_mr });
// Things an institute can offer. A person ticks the true ones.
export const POINTS = [
  P('One computer for each student', 'प्रत्येक विद्यार्थ्याला एक संगणक', 'Every student gets his own computer in the lab.', 'लॅबमध्ये प्रत्येक विद्यार्थ्याला स्वतंत्र संगणक मिळतो.'),
  P('Morning and evening batches', 'सकाळी आणि संध्याकाळी बॅच', 'There are morning and evening batches, so school, college and work can go on.', 'सकाळी आणि संध्याकाळी बॅच असतात, त्यामुळे शाळा, कॉलेज किंवा काम सांभाळून शिकता येते.'),
  P('Teaching in Marathi', 'मराठीतून शिकवणे', 'We explain everything in Marathi.', 'सर्व काही मराठीतून समजावून सांगितले जाते.'),
  P('Extra practice time', 'सरावासाठी जास्त वेळ', 'You can sit for extra practice after the class.', 'क्लासनंतर जास्तीचा सराव करता येतो.'),
  P('Practice exam before the final exam', 'मुख्य परीक्षेपूर्वी सराव परीक्षा', 'We take a practice exam before the final exam.', 'मुख्य परीक्षेपूर्वी आम्ही सराव परीक्षा घेतो.'),
  P('Notes for each course', 'प्रत्येक कोर्सच्या नोट्स', 'You get notes for your course.', 'कोर्सच्या नोट्स मिळतात.'),
  P('Small batches', 'लहान बॅच', 'Batches are small, so the teacher can look at each student.', 'बॅच लहान असते, त्यामुळे शिक्षकांचे प्रत्येकाकडे लक्ष असते.'),
  P('Fee in parts', 'फी हप्त्याने', 'The fee can be paid in parts.', 'फी हप्त्याने भरता येते.'),
  P('We inform parents if a student is absent', 'विद्यार्थी गैरहजर असल्यास पालकांना कळवतो', 'If a student is absent, we inform the parents.', 'विद्यार्थी गैरहजर असल्यास आम्ही पालकांना कळवतो.'),
  P('Separate batch for girls and women', 'मुली आणि महिलांसाठी वेगळी बॅच', 'There is a separate batch for girls and women.', 'मुली आणि महिलांसाठी वेगळी बॅच आहे.'),
  P('Power backup in the lab', 'लॅबमध्ये वीज बॅकअप', 'The lab has power backup, so a class does not stop.', 'लॅबमध्ये वीज बॅकअप आहे, त्यामुळे क्लास थांबत नाही.'),
  P('Internet in the lab', 'लॅबमध्ये इंटरनेट', 'The lab has internet for practice.', 'सरावासाठी लॅबमध्ये इंटरनेट आहे.'),
];
export const SERVICES: Two[] = [
  { en: 'Exam forms', mr: 'परीक्षेचे फॉर्म' }, { en: 'Scholarship forms', mr: 'शिष्यवृत्तीचे फॉर्म' }, { en: 'College admission forms', mr: 'कॉलेज प्रवेशाचे फॉर्म' },
  { en: 'Job application forms', mr: 'नोकरीचे ऑनलाइन अर्ज' }, { en: 'Income and domicile certificate forms', mr: 'उत्पन्न आणि रहिवासी दाखल्याचे फॉर्म' }, { en: 'Printing and scanning', mr: 'प्रिंट आणि स्कॅन' }, { en: 'Resume typing', mr: 'बायोडाटा टायपिंग' },
];
export const HOURS: Two[] = [
  { en: 'Monday to Saturday, 8:00 am to 8:00 pm', mr: 'सोमवार ते शनिवार, सकाळी 8 ते रात्री 8' }, { en: 'Monday to Saturday, 9:00 am to 6:30 pm', mr: 'सोमवार ते शनिवार, सकाळी 9 ते संध्याकाळी 6:30' },
  { en: 'Monday to Saturday, 10:00 am to 6:00 pm', mr: 'सोमवार ते शनिवार, सकाळी 10 ते संध्याकाळी 6' }, { en: 'Every day, 7:00 am to 9:00 pm', mr: 'रोज, सकाळी 7 ते रात्री 9' },
];

const join = (a: string[], and: string) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}`);
const has = (f: Facts, i: number) => f.points.some((p) => p.en === POINTS[i].en);

export function readyTaglines(f: Facts): Two[] {
  const c = f.courses.slice(0, 2);
  return [
    { en: `Learn computers in ${f.town || 'your town'}`, mr: 'संगणक शिका, आपल्याच गावात' },
    has(f, 0) && { en: 'Your own computer from the first day', mr: 'पहिल्या दिवसापासून तुमचा स्वतःचा संगणक' },
    has(f, 2) && { en: 'Computers, explained in Marathi', mr: 'संगणक शिका, सोप्या मराठीत' },
    c.length > 1 && { en: `${c[0].name}, ${c[1].name} and more`, mr: `${c[0].name_mr || c[0].name}, ${c[1].name_mr || c[1].name} आणि बरेच काही` },
    { en: 'Learn it here. Use it at work.', mr: 'इथे शिका. कामात वापरा.' },
  ].filter((x): x is Two => !!x).slice(0, 4);
}
export function readyAbouts(f: Facts): Two[] {
  const en = f.courses.slice(0, 3).map((c) => c.name), mr = f.courses.slice(0, 3).map((c) => c.name_mr || c.name);
  const place = [f.town, f.taluka !== f.town && f.taluka].filter(Boolean).join(', ');
  const told = POINTS.filter((p) => f.points.some((x) => x.en === p.en)), own = f.points.filter((x) => !POINTS.some((p) => p.en === x.en));
  const say = [...told.map((p) => p.say), ...own.map((p) => `${p.en}.`)].slice(0, 4).join(' '), say_mr = [...told.map((p) => p.say_mr), ...own.map((p) => `${p.mr || p.en}.`)].slice(0, 4).join(' ');
  const who = f.name || 'Our institute';
  const tidy = (x: Two) => ({ en: x.en.replace(/\s+/g, ' ').trim(), mr: x.mr.replace(/\s+/g, ' ').trim() });
  return [
    { en: `${who} is a computer institute${place ? ` in ${place}` : ''}. ${en.length ? `You can learn ${join(en, 'and')} here.` : ''} ${say} Come and see the lab, or call us.`, mr: `आमच्या संस्थेत ${mr.length ? `${join(mr, 'आणि')} शिकवले जाते` : 'संगणक कोर्स शिकवले जातात'}. ${say_mr} लॅब पाहायला या किंवा फोन करा.` },
    { en: `New to computers? Start here. ${say} ${en.length ? `When the basics are clear, go on to ${join(en.slice(-2), 'or')}.` : ''} Ask us which course fits you.`, mr: `संगणक नवीन आहे? इथून सुरुवात करा. ${say_mr} तुमच्यासाठी कोणता कोर्स योग्य आहे ते आम्हाला विचारा.` },
  ].map(tidy);
}
export function readyFaqs(f: Facts): Faq[] {
  return [
    { q: 'Which course should a beginner take?', a: 'Tell us your class and what you want to do. We will tell you which course to start with.', q_mr: 'नवीन विद्यार्थ्याने कोणता कोर्स करावा?', a_mr: 'तुमचे शिक्षण आणि तुम्हाला काय करायचे आहे ते सांगा. कोणत्या कोर्सने सुरुवात करायची ते आम्ही सांगू.' },
    { q: 'How do I take admission?', a: 'Send the enquiry form or call us. We will tell you the batch time, the fee and the papers to bring.', q_mr: 'प्रवेश कसा घ्यायचा?', a_mr: 'चौकशी फॉर्म पाठवा किंवा फोन करा. बॅचची वेळ, फी आणि लागणारी कागदपत्रे आम्ही सांगू.' },
    has(f, 1) && { q: 'I go to college. Which batch can I join?', a: 'There are morning and evening batches. Ask us which one has a seat.', q_mr: 'मी कॉलेजला जातो. कोणत्या बॅचला येऊ शकतो?', a_mr: 'सकाळी आणि संध्याकाळी बॅच आहेत. कोणत्या बॅचमध्ये जागा आहे ते विचारा.' },
    has(f, 7) && { q: 'Can I pay the fee in parts?', a: 'Yes. Ask at the office for the dates.', q_mr: 'फी हप्त्याने भरता येते का?', a_mr: 'हो. तारखा ऑफिसमध्ये विचारा.' },
    has(f, 2) && { q: 'Do you teach in Marathi?', a: 'Yes. We explain everything in Marathi.', q_mr: 'मराठीतून शिकवता का?', a_mr: 'हो. सर्व काही मराठीतून समजावतो.' },
  ].filter((x): x is Faq => !!x);
}
