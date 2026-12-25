// Who she can talk to, and the messages on her phone. Everyone is invented. Pure data.
import type { AnyDay } from './life.ts'

export type TalkId = 'friend' | 'classmate' | 'guard' | 'clerk' | 'doctor'
export interface Line {
  says: string
  /** Her possible answers, with what the other says back and how it lifts her mood. */
  answers: { text: string; back: string; mood: number; needs?: 'gift' }[]
}
export const TALKERS: Record<TalkId, { name: string; who: string; lines: Line[] }> = {
  friend: { name: 'Noor', who: 'your best friend', lines: [
    { says: 'There you are! I was going to start lunch without you.', answers: [{ text: 'You would never dare.', back: 'True. Lunch alone does not count as lunch.', mood: 8 }, { text: 'I was in the clinic, sorry.', back: 'Your patient got a filling, I got hungry. Fair trade.', mood: 6 }, { text: 'I brought you something.', back: 'For me? You are impossible. Thank you!', mood: 18, needs: 'gift' }] },
    { says: 'I dreamed that I extracted the wrong tooth. Again.', answers: [{ text: 'Count twice, extract once.', back: 'I am writing that on my glove box.', mood: 8 }, { text: 'I have the same dream.', back: 'Then at least we are in it together.', mood: 9 }, { text: 'I brought you something.', back: 'Now I feel better than after eight hours of sleep.', mood: 18, needs: 'gift' }] },
    { says: 'If we pass this year, we go to Gold Mohur beach and stay until sunset.', answers: [{ text: 'WHEN we pass.', back: 'When! You are right. When.', mood: 10 }, { text: 'I will bring the tea.', back: 'And I bring the biscuits. Sugar-free, of course. No, not really.', mood: 9 }, { text: 'I brought you something.', back: 'You remembered! I will keep it on my desk.', mood: 18, needs: 'gift' }] },
    { says: 'My little brother asked me to look at his teeth. He bit me.', answers: [{ text: 'Professional risk.', back: 'I charged him two sweets. He paid with a smile.', mood: 9 }, { text: 'Did you write it in the notes?', back: 'Patient cooperative: no. Teeth: sharp.', mood: 9 }, { text: 'I brought you something.', back: 'It is lovely. I will not let him touch it.', mood: 18, needs: 'gift' }] },
  ] },
  classmate: { name: 'Sara', who: 'from your group', lines: [
    { says: 'Do you have the notes from the last endodontics lecture?', answers: [{ text: 'Yes, take a picture of them.', back: 'You saved my week. I owe you a tea.', mood: 7 }, { text: 'Let us go through them together.', back: 'Even better. I remember more when I explain it.', mood: 9 }] },
    { says: 'The doctor asked me about working length and my mind went blank.', answers: [{ text: 'Half a millimetre to one short of the apex.', back: 'Of course! Why is it so easy when nobody is watching?', mood: 7 }, { text: 'It happens to all of us.', back: 'Thank you. I needed to hear that.', mood: 8 }] },
    { says: 'Is it true there is an exam on Thursday?', answers: [{ text: 'Every Thursday, at the end.', back: 'Then tonight there is no series for me.', mood: 4 }, { text: 'Shall we study by phone?', back: 'Yes! At eight. I will ask, you answer.', mood: 8 }] },
  ] },
  guard: { name: 'Uncle Ali', who: 'the guard', lines: [
    { says: 'Peace be upon you, doctor. Early today!', answers: [{ text: 'And upon you, Uncle Ali. Not a doctor yet.', back: 'I have been calling you that since your first year. I am never wrong.', mood: 8 }, { text: 'How is your tooth?', back: 'Quiet, thank God. I brush it as you told me.', mood: 9 }] },
    { says: 'The power went out twice this morning. The clinic has its generator, do not worry.', answers: [{ text: 'Thank you for telling me.', back: 'Go, go. Your patients are waiting.', mood: 5 }, { text: 'What would we do without you?', back: 'You would look for the key for an hour.', mood: 8 }] },
  ] },
  clerk: { name: 'Mr. Adel', who: 'student affairs', lines: [
    { says: 'Yes? If it is about your attendance, it is in the grade book.', answers: [{ text: 'I just wanted to say good morning.', back: 'Oh. Good morning! That does not happen often here.', mood: 7 }, { text: 'When are the results?', back: 'When the doctors finish marking. Pray for them.', mood: 4 }] },
    { says: 'Remember: thirty minutes late and the door is shut.', answers: [{ text: 'I will be on time.', back: 'That is what I like to hear.', mood: 4 }, { text: 'Even for a flat tyre?', back: 'Show me the tyre.', mood: 7 }] },
  ] },
  doctor: { name: 'The supervising doctor', who: 'in the clinic', lines: [
    { says: 'Before you touch a tooth, talk to its owner. Half the diagnosis is there.', answers: [{ text: 'I always ask about medicines first.', back: 'Good. That question saves lives.', mood: 7 }, { text: 'And if the patient says little?', back: 'Then wait. Silence also answers.', mood: 6 }] },
    { says: 'I watched you last time. Calm hands. Do not rush the etching.', answers: [{ text: 'Fifteen to thirty seconds.', back: 'Exactly. Count them, do not guess them.', mood: 9 }, { text: 'Thank you, doctor.', back: 'Thank me by doing it again.', mood: 8 }] },
  ] },
}
/** Another line every day. */
export const lineFor = (id: TalkId, day: AnyDay, week: number): Line => {
  const { lines } = TALKERS[id]
  const n = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].indexOf(day) + week * 7
  return lines[n % lines.length]
}

export interface Message {
  id: string
  from: string
  /** The day (and the first week) it comes, and the time. */
  day: AnyDay
  week?: number
  at: number
  text: string
}
export const MESSAGES: Message[] = [
  { id: 'dad-1', from: 'Dad', day: 'sat', at: 390, text: 'Good morning, doctor of the family. This week’s allowance is in your bag. Spend it well, and eat properly.' },
  { id: 'noor-1', from: 'Noor', day: 'sat', week: 1, at: 420, text: 'First day back! I am in the courtyard after the lecture. Bring stories.' },
  { id: 'mum-1', from: 'Mum', day: 'sat', week: 1, at: 990, text: 'If you pass the grocery on Ninety Street, bring rice and tomatoes. I will cook something good.' },
  { id: 'group-1', from: 'Group B', day: 'sun', at: 380, text: 'Clinic today, everybody. Coat, gloves, mask, and a smile under the mask.' },
  { id: 'sara-1', from: 'Sara', day: 'mon', at: 1200, text: 'Four lectures in one day. My brain has a white flag.' },
  { id: 'mum-2', from: 'Mum', day: 'tue', at: 960, text: 'Your grandmother asks when you will make her new teeth. She says she can wait one year, not two.' },
  { id: 'noor-2', from: 'Noor', day: 'wed', at: 1170, text: 'Exam tomorrow at the end of the last lecture! Ask me anything. Except prosthodontics.' },
  { id: 'group-2', from: 'Group B', day: 'thu', at: 400, text: 'Reminder: surgery and perio in the clinic, then research, then the weekly exam. Then sleep.' },
  { id: 'mum-3', from: 'Mum', day: 'fri', at: 540, text: 'It is Friday. Close the book for a few hours and go out. The teeth will still be there tomorrow.' },
  { id: 'noor-3', from: 'Noor', day: 'fri', at: 1020, text: 'The sea was perfect today. Next Friday you come with us!' },
]
/** The messages that have arrived by now, newest first. */
export function inbox(day: AnyDay, week: number, now: number): Message[] {
  return MESSAGES.filter((m) => m.day === day && now >= m.at && (!m.week || m.week === week)).sort((a, b) => b.at - a.at)
}
