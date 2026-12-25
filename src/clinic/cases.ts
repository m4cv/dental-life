// The patients of Stage 11, as plain data. Everyone here is invented. The clinical content follows common undergraduate
// teaching (AAE pulpal diagnoses, 2017 classification of periodontal diseases, SDCEP-style advice on anticoagulants); times are
// shortened for play and the text says the real ones. In every list of options the FIRST is the right one: engine.ts mixes them.
import type { DentalCase, Handling, Question, Step } from './types.ts'

const inject = (site: Handling['sites'][number] = 'injection'): Handling => ({
  kind: 'hold', sites: [site], seconds: 6, gauge: { unit: 'ml', max: 2.2, from: 1.5, to: 2.0 }, how: 'Aspirate, then press and hold: inject slowly, stop between 1.5 and 2.0 ml',
})
const cure: Handling = { kind: 'hold', sites: ['occlusal'], seconds: 4, gauge: { unit: 's', max: 30, from: 20, to: 27 }, how: 'Hold the light close and still for 20 seconds' }

const numb = (ask: Question): Step => ({
  id: 'numb', title: 'Local anaesthesia', tool: 'syringe', others: ['irrigation', 'excavator', 'etch'],
  why: 'Nothing painful starts before the tooth is numb. An aspirating syringe shows whether the tip is in a blood vessel.',
  handling: inject(), gives: {}, ask,
})
const BLOCK: Question = {
  q: 'Which injection numbs a lower molar and its lingual gum best?',
  options: ['Inferior alveolar nerve block with lingual nerve', 'Labial infiltration at the canine', 'Nasopalatine block', 'Greater palatine block'],
  because: 'The lower molars get their feeling from the inferior alveolar nerve; the dense buccal plate makes a simple infiltration unreliable there.',
}
const dam: Step = {
  id: 'dam', title: 'Isolate the tooth', tool: 'dam', others: ['gauze', 'matrix', 'cord'],
  why: 'Rubber dam keeps saliva out and protects the airway from small instruments and hypochlorite.',
  handling: { kind: 'rub', sites: ['gumBuccal', 'gumLingual'], seconds: 1.3, how: 'Tuck the dam in on both sides of the tooth' }, gives: { dam: 1 },
}
const composite = (sites: Handling['sites']): Step[] => [
  { id: 'etch', title: 'Etch', tool: 'etch', others: ['bond', 'irrigation', 'temporary'],
    why: 'Acid opens tiny pores in enamel for the resin. Enamel gets 15 to 30 seconds, dentine no more than 15.',
    handling: { kind: 'hold', sites: ['occlusal'], seconds: 4, gauge: { unit: 's', max: 40, from: 15, to: 30 }, how: 'Hold the gel in place for 15 to 30 seconds, then let go to rinse' }, gives: { etch: 1, blue: 1 } },
  { id: 'bond', title: 'Bond', tool: 'bond', others: ['etch', 'paper', 'medicament'],
    why: 'The adhesive soaks into the etched surface; it is thinned with air and cured.',
    handling: { kind: 'rub', sites, seconds: 1.2, how: 'Brush a thin coat over the whole cavity' }, gives: { bond: 1, etch: 0, blue: 0 } },
  { id: 'fill', title: 'Place the composite', tool: 'composite', others: ['guttaPercha', 'impression', 'temporary'],
    why: 'Composite goes in layers of 2 mm at most, so the light reaches the bottom of each one.',
    handling: { kind: 'rub', sites, seconds: 1.8, how: 'Build the tooth up in layers' }, gives: { fill: 1, bond: 0 } },
  { id: 'cure', title: 'Cure', tool: 'curing', others: ['polisher', 'highSpeed', 'paper'],
    why: 'Blue light sets the resin. Too short leaves it soft and leaking underneath.', handling: cure, gives: {} },
]
const finish: Step = {
  id: 'finish', title: 'Check the bite and polish', tool: 'paper', others: ['shade', 'probe', 'gauze'],
  why: 'The paper marks high spots. A filling that is too high makes the tooth sore to bite on.',
  handling: { kind: 'rub', sites: ['occlusal'], seconds: 1.8, how: 'Mark the bite, then smooth the high spots' }, gives: { matrix: 0, dam: 0 },
}

const endoPulpitis: DentalCase = {
  id: 'endo-pulpitis', subject: 'endo3', title: 'Pain that keeps him awake', tooth: 46, box: 'occlusal',
  patient: { name: 'Saleh', age: 34, look: 'man' },
  complaint: 'Doctor, this tooth throbs all night. Cold water makes it unbearable.',
  history: [
    { id: 'pain', ask: 'What is the pain like, and how long does it last?', answer: 'Throbbing. After something cold it goes on for ten minutes or more. Last night it woke me up by itself.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'No illnesses, no medicines, no allergies that I know of.', key: true },
    { id: 'relief', ask: 'Does anything make it better?', answer: 'Painkillers help for a few hours, then it comes back.', key: true },
    { id: 'brush', ask: 'Which toothbrush do you use?', answer: 'The green one from the grocery.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: 'A large dark cavity on the biting surface of 46.', key: true },
    { id: 'cold', test: 'Cold test', finding: '46: sharp pain that lingers for more than 30 seconds. 45 and 47: a brief, normal response.', key: true },
    { id: 'percussion', test: 'Tap on the tooth', finding: '46 is tender to tapping. The neighbours are not.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'Deep decay reaching the pulp of 46. The ligament space at the root tips is slightly widened.', key: true, xray: true },
  ],
  xray: { caries: 'deep' },
  diagnosis: {
    options: ['Symptomatic irreversible pulpitis with symptomatic apical periodontitis', 'Reversible pulpitis', 'Pulp necrosis with chronic apical abscess', 'Dentine hypersensitivity'],
    because: 'Pain that lingers after cold and comes by itself means the pulp cannot recover. Tenderness to tapping shows the tissue around the root tip is inflamed too.',
  },
  start: { caries: 1 },
  steps: [
    numb(BLOCK), dam,
    { id: 'access', title: 'Open the access cavity', tool: 'highSpeed', others: ['slowSpeed', 'kFile', 'scaler'],
      why: 'The high-speed bur, with water, opens the roof of the pulp chamber. All the decay comes out on the way.',
      handling: { kind: 'rub', sites: ['occlusal'], seconds: 4, sharp: true, how: 'Cut inside the ring only' }, gives: { caries: 0, cavity: 1, access: 1 } },
    { id: 'length', title: 'Find the working length', tool: 'apexLocator', others: ['perioProbe', 'probe', 'guttaPercha'],
      why: 'The electronic locator, confirmed with a radiograph, shows where the canal ends.',
      ask: { q: 'Where should the preparation end?', options: ['About 0.5 to 1 mm short of the radiographic apex', 'Exactly 2 mm beyond the apex', 'At the middle of the root', 'At the canal opening'], because: 'That is close to the natural narrowing of the canal: files and filling stay inside the tooth.' },
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'mm', max: 23, from: 19.5, to: 20.5 }, how: 'The apex is at 21 mm. Advance and stop between 19.5 and 20.5 mm' }, gives: {} },
    { id: 'shape', title: 'Shape the canals', tool: 'kFile', others: ['highSpeed', 'excavator', 'curette'],
      why: 'Files widen and taper the canals so the irrigant can reach the end.',
      handling: { kind: 'rub', sites: ['mesial', 'occlusal', 'distal'], seconds: 1.8, how: 'Work the files gently in each canal' }, gives: {} },
    { id: 'irrigate', title: 'Irrigate', tool: 'irrigation', others: ['etch', 'bond', 'medicament'],
      why: 'Sodium hypochlorite dissolves pulp tissue and kills bacteria. Files alone never touch every wall.',
      ask: { q: 'How is hypochlorite delivered safely?', options: ['Slowly, with a side-vented needle that never binds in the canal', 'With firm pressure to push it through the apex', 'With the needle wedged at full length', 'Without rubber dam, so it can drain'], because: 'Hypochlorite forced past the root tip causes severe pain, swelling and bleeding.' },
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'ml', max: 6, from: 3, to: 5 }, how: 'Irrigate slowly with 3 to 5 ml' }, gives: {} },
    { id: 'obturate', title: 'Fill the canals', tool: 'guttaPercha', others: ['composite', 'cord', 'temporary'],
      why: 'Gutta-percha with sealer closes the dry, clean canals to bacteria.',
      handling: { kind: 'rub', sites: ['mesial', 'distal'], seconds: 1.8, how: 'Seat the cones in the canals' }, gives: { gutta: 1 } },
    { id: 'seal', title: 'Seal the crown', tool: 'temporary', others: ['gauze', 'paper', 'medicament'],
      why: 'A leaking top undoes a good root filling. A crown or an onlay follows soon, because the molar is now weaker.',
      handling: { kind: 'rub', sites: ['occlusal'], seconds: 2, how: 'Press the material into the opening' }, gives: { temp: 1, dam: 0 } },
  ],
  advice: { q: 'What do you tell Saleh before he goes?', options: ['It may be tender for a few days; simple painkillers help. Come back for the crown', 'Take antibiotics for two weeks', 'Chew hard food on it to settle it', 'The tooth needs nothing more, ever'], because: 'Mild tenderness is normal. Antibiotics do not treat pulpitis, and the tooth needs a covering restoration.' },
}

const endoAbscess: DentalCase = {
  id: 'endo-abscess', subject: 'endo3', title: 'A pimple on the gum', tooth: 36, box: 'occlusal',
  patient: { name: 'Umm Khaled', age: 51, look: 'abaya' },
  complaint: 'There is a small pimple on my gum. It drains something bitter, but it does not hurt.',
  history: [
    { id: 'pain', ask: 'Did this tooth hurt before?', answer: 'Very much, about a year ago. Then the pain stopped by itself.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'I have diabetes, controlled with tablets. And penicillin gives me a rash.', key: true },
    { id: 'fever', ask: 'Any fever, swelling of the face or trouble swallowing?', answer: 'No, nothing like that.', key: true },
    { id: 'food', ask: 'What did you eat today?', answer: 'Bread, honey and tea.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: 'Old decay in 36 and a sinus tract on the buccal gum beside it.', key: true },
    { id: 'cold', test: 'Cold test', finding: '36: no response at all. 35 and 37 respond normally.', key: true },
    { id: 'probe', test: 'Probe the pockets', finding: '2 to 3 mm all round. The gum attachment is healthy.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'A clear dark area around the root tips of 36. A gutta-percha point put into the sinus tract leads to it.', key: true, xray: true },
  ],
  xray: { caries: 'deep', lesion: true },
  diagnosis: {
    options: ['Pulp necrosis with chronic apical abscess', 'Symptomatic irreversible pulpitis', 'Periodontal abscess', 'Normal pulp'],
    because: 'No response to cold, a dark area at the root tip and a draining sinus point to a dead, infected pulp. Normal pocket depths rule out a gum origin.',
  },
  start: { caries: 1, inflamed: 0.35 },
  steps: [
    numb({ ...BLOCK, q: 'The pulp is dead. Which block still makes the clamp and the work comfortable on 36?' }), dam,
    { id: 'access', title: 'Open the access cavity', tool: 'highSpeed', others: ['curette', 'kFile', 'polisher'], why: 'Opening the chamber lets the infection drain through the tooth.',
      handling: { kind: 'rub', sites: ['occlusal'], seconds: 4, sharp: true, how: 'Cut inside the ring only' }, gives: { caries: 0, cavity: 1, access: 1 } },
    { id: 'length', title: 'Find the working length', tool: 'apexLocator', others: ['probe', 'perioProbe', 'cord'], why: 'The locator also works in an infected canal, once it is not flooded.',
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'mm', max: 23, from: 20, to: 21 }, how: 'The apex is at 21.5 mm. Stop between 20 and 21 mm' }, gives: {} },
    { id: 'irrigate', title: 'Shape and irrigate', tool: 'irrigation', others: ['bond', 'medicament', 'etch'], why: 'In a dead, infected tooth disinfection matters even more than shape.',
      ask: { q: 'Should she take antibiotics today?', options: ['No: the infection is local and drains; cleaning the canals is the treatment', 'Yes, amoxicillin for ten days', 'Yes, two antibiotics to be safe', 'Yes, because she has diabetes'], because: 'Antibiotics are for spreading infection or fever. She is also allergic to penicillin, so amoxicillin would be dangerous.' },
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'ml', max: 8, from: 5, to: 7 }, how: 'Irrigate slowly with 5 to 7 ml' }, gives: {} },
    { id: 'dress', title: 'Dress the canals', tool: 'medicament', others: ['guttaPercha', 'composite', 'etch'], why: 'Calcium hydroxide keeps killing bacteria for one to two weeks. The root filling follows once the sinus has closed.',
      handling: { kind: 'rub', sites: ['mesial', 'distal'], seconds: 1.8, how: 'Place the paste in the canals' }, gives: { gutta: 0.6 } },
    { id: 'seal', title: 'Close the tooth', tool: 'temporary', others: ['gauze', 'cord', 'impression'], why: 'The opening is sealed at least 3 mm thick, so saliva stays out.',
      handling: { kind: 'rub', sites: ['occlusal'], seconds: 2, how: 'Press the material into the opening' }, gives: { temp: 1, dam: 0 } },
  ],
  advice: { q: 'When does she need to come back at once?', options: ['Fever, a swollen face or trouble swallowing', 'If the tooth feels normal', 'If the sinus closes', 'Only when she has time'], because: 'Those are signs of an infection that spreads. The sinus closing is what we hope for.' },
}

const classTwo: DentalCase = {
  id: 'op-class2', subject: 'opDent4', title: 'Food stuck between the teeth', tooth: 46, box: 'distal',
  patient: { name: 'Hana', age: 22, look: 'woman' },
  complaint: 'Food gets stuck here every time I eat, and sweets sting for a second.',
  history: [
    { id: 'pain', ask: 'How long does the sting last?', answer: 'A second or two. It stops as soon as the sweet is gone.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'I am healthy. I take nothing, and I have no allergies.', key: true },
    { id: 'night', ask: 'Does it ever hurt by itself or at night?', answer: 'No, never.', key: true },
    { id: 'study', ask: 'Do you study here?', answer: 'Yes, pharmacy, second year.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: 'A dark shadow under the far marginal ridge of 46.', key: true },
    { id: 'cold', test: 'Cold test', finding: '46: a sharp response that stops at once when the cold is taken away.', key: true },
    { id: 'percussion', test: 'Tap on the tooth', finding: 'No tenderness.', key: true },
    { id: 'xray', test: 'Bitewing radiograph', finding: 'Decay on the distal side of 46 into the middle third of dentine, clear of the pulp.', key: true, xray: true },
  ],
  xray: { caries: 'distal' },
  diagnosis: {
    options: ['Distal caries in dentine with reversible pulpitis', 'Symptomatic irreversible pulpitis', 'Cracked tooth', 'Chronic periodontitis'],
    because: 'A short sting that stops with its cause means the pulp can recover once the decay is gone.',
  },
  start: { caries: 1 },
  steps: [
    numb(BLOCK), dam,
    { id: 'cut', title: 'Open the cavity', tool: 'highSpeed', others: ['scaler', 'prophy', 'forceps'], why: 'The high-speed bur goes through the enamel ridge to reach the decay. A strip of metal protects the neighbour.',
      handling: { kind: 'rub', sites: ['occlusal', 'distal'], seconds: 2.4, sharp: true, how: 'Cut the two marked areas, nothing else' }, gives: { cavity: 0.8 } },
    { id: 'soft', title: 'Remove the soft decay', tool: 'slowSpeed', others: ['highSpeed', 'polisher', 'probe'], why: 'Near the pulp a slow round bur or a spoon excavator is safer than the high-speed one.',
      ask: { q: 'How far do you go in the deepest part?', options: ['Stop at firm dentine near the pulp; keep the edges fully clean', 'Until the pulp is seen', 'Leave soft decay at the edges', 'Remove everything stained, even if hard'], because: 'Selective removal avoids opening a healthy pulp, and clean edges give a good seal.' },
      handling: { kind: 'rub', sites: ['occlusal', 'distal'], seconds: 1.8, sharp: true, how: 'Light strokes over the brown areas' }, gives: { cavity: 1, caries: 0 } },
    { id: 'matrix', title: 'Place the matrix', tool: 'matrix', others: ['cord', 'dam', 'gauze'], why: 'A curved matrix and a wedge give a tight contact, so food stops getting stuck.',
      handling: { kind: 'rub', sites: ['distal'], seconds: 1.8, how: 'Slide it in at the distal side and push the wedge home' }, gives: { matrix: 1 } },
    ...composite(['distal', 'occlusal']), finish,
  ],
  advice: { q: 'What keeps this from coming back?', options: ['Fluoride toothpaste twice a day, floss, and sweets only with meals', 'Brushing harder', 'Rinsing with salt instead of brushing', 'Avoiding all brushing for a week'], because: 'This decay started between the teeth, where a brush does not reach.' },
}

const classFour: DentalCase = {
  id: 'op-class4', subject: 'opDent4', title: 'The broken front tooth', tooth: 11,
  patient: { name: 'Yasser', age: 19, look: 'man' },
  complaint: 'I fell playing football yesterday and broke my front tooth. I cannot smile like this.',
  history: [
    { id: 'fall', ask: 'Did you faint, vomit or feel dizzy after the fall?', answer: 'No. I got up and went on playing.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'None.', key: true },
    { id: 'piece', ask: 'Do you have the broken piece?', answer: 'No, I lost it on the pitch.', key: true },
    { id: 'score', ask: 'Did your team win?', answer: 'Three to one!', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: 'The corner of 11 is broken through enamel and dentine. No pink spot, no bleeding.', key: true },
    { id: 'move', test: 'Check if it moves', finding: '11 and 21 are firm. The bite is normal.', key: true },
    { id: 'cold', test: 'Cold test', finding: '11 responds like the other front teeth.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'The root is whole and the ligament space is normal.', key: true, xray: true },
  ],
  xray: { incisor: true },
  diagnosis: {
    options: ['Uncomplicated crown fracture (enamel and dentine)', 'Complicated crown fracture (pulp exposed)', 'Root fracture', 'Lateral luxation'],
    because: 'Enamel and dentine are lost but the pulp is covered, the tooth is firm and the root is intact.',
  },
  start: { broken: 1 },
  steps: [
    { id: 'shade', title: 'Choose the shade', tool: 'shade', others: ['paper', 'etch', 'probe'], why: 'The colour is matched first, in daylight, while the tooth is wet: a dry tooth looks lighter.',
      ask: { q: 'When is the shade chosen?', options: ['Before the rubber dam, while the tooth is wet', 'After etching', 'After an hour of drying', 'After polishing'], because: 'Enamel turns whiter as it dries, and the match would be wrong.' },
      handling: { kind: 'rub', sites: ['buccal'], seconds: 1.5, how: 'Hold the guide beside the tooth' }, gives: {} },
    dam,
    { id: 'bevel', title: 'Bevel the edge', tool: 'polisher', others: ['excavator', 'curette', 'forceps'], why: 'A long shallow bevel on enamel hides the joint and gives more surface to bond to.',
      handling: { kind: 'rub', sites: ['edge'], seconds: 2, sharp: true, how: 'Smooth along the broken edge' }, gives: {} },
    ...composite(['edge', 'buccal']).map((s) => ({ ...s, handling: s.handling.kind === 'hold' ? { ...s.handling, sites: ['edge' as const] } : s.handling, gives: s.id === 'fill' ? { ...s.gives, broken: 0 } : s.gives })),
    { id: 'polish', title: 'Shape and polish', tool: 'polisher', others: ['highSpeed', 'scaler', 'gauze'], why: 'Discs from coarse to fine give the shine of enamel, and plaque holds less on a smooth surface.',
      handling: { kind: 'rub', sites: ['edge', 'buccal'], seconds: 1.6, how: 'Polish the corner and the front' }, gives: { dam: 0, fill: 0 } },
  ],
  advice: { q: 'What about follow-up for this tooth?', options: ['Check the pulp again after 6 to 8 weeks and after one year; wear a mouthguard for football', 'No follow-up is needed', 'Root canal treatment next week anyway', 'Take the tooth out if it feels cold'], because: 'A pulp can die weeks after a blow, so it is tested again. A mouthguard prevents the next one.' },
}

const crown: DentalCase = {
  id: 'pros-crown', subject: 'fixedPros3', title: 'A crown for a root-filled molar', tooth: 46,
  patient: { name: 'Fatima', age: 45, look: 'abaya' },
  complaint: 'The root treatment on this tooth is finished. They told me it needs a crown.',
  history: [
    { id: 'pain', ask: 'Any pain since the root treatment?', answer: 'None at all.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'Only an allergy to nickel. Cheap earrings give me a rash.', key: true },
    { id: 'grind', ask: 'Do you grind your teeth at night?', answer: 'My husband has never heard me.', key: true },
    { id: 'colour', ask: 'Do you like gold jewellery?', answer: 'Of course! But not in my mouth.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: '46 has a large sound filling and thin walls. More than 2 mm of tooth stands above the gum all round.', key: true },
    { id: 'probe', test: 'Probe the pockets', finding: '2 mm all round, no bleeding.', key: true },
    { id: 'bite', test: 'Check the bite', finding: 'The opposing tooth is natural and there is room for a crown.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'A dense root filling to the right length and a healthy root tip.', key: true, xray: true },
  ],
  xray: { rootFilled: true },
  diagnosis: {
    options: ['Root-filled molar with thin walls: full-coverage crown', 'Failed root canal: treat again', 'Unrestorable tooth: extract', 'Healthy tooth: no treatment'],
    because: 'The root filling is sound and there is enough tooth for a ferrule. Covering the cusps prevents the walls from splitting.',
  },
  start: { fill: 0.6 },
  steps: [
    numb(BLOCK),
    { id: 'top', title: 'Reduce the biting surface', tool: 'crownBur', others: ['slowSpeed', 'polisher', 'scaler'], why: 'Depth cuts guide the bur, and the reduction follows the cusps instead of being flat.',
      ask: { q: 'Which crown suits Fatima?', options: ['Monolithic zirconia: strong, tooth-coloured and free of nickel', 'Nickel-chromium metal-ceramic', 'Full nickel-chromium', 'A stainless-steel crown for life'], because: 'She is allergic to nickel, which is also part of stainless steel.' },
      handling: { kind: 'rub', sites: ['occlusal'], seconds: 3, sharp: true, how: 'Take 1.5 mm off the top, evenly' }, gives: { prep: 0.4, fill: 0 } },
    { id: 'axial', title: 'Reduce the sides', tool: 'crownBur', others: ['forceps', 'excavator', 'curette'], why: 'Nearly parallel walls (6 to 10 degrees) hold the crown; the chamfer line gives it a clear edge.',
      handling: { kind: 'rub', sites: ['buccal', 'distal', 'lingual', 'mesial'], seconds: 1.6, sharp: true, how: 'Go once round the tooth without touching the neighbours' }, gives: { prep: 1 } },
    { id: 'cord', title: 'Open the gum margin', tool: 'cord', others: ['suture', 'dam', 'gauze'], why: 'The cord pushes the gum aside for a few minutes so the impression records the edge.',
      handling: { kind: 'rub', sites: ['gumBuccal', 'gumDistal', 'gumLingual', 'gumMesial'], seconds: 0.9, how: 'Tuck the cord in all round' }, gives: { cord: 1 } },
    { id: 'impression', title: 'Take the impression', tool: 'impression', others: ['composite', 'temporary', 'guttaPercha'], why: 'Addition silicone is accurate and stays stable until the laboratory pours it.',
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'min', max: 6, from: 4, to: 5.2 }, how: 'Hold the tray still until it sets, 4 to 5 minutes' }, gives: { putty: 0, cord: 0 } },
    { id: 'temp', title: 'Fit a temporary crown', tool: 'temporary', others: ['medicament', 'etch', 'bond'], why: 'It protects the tooth and keeps the neighbours from drifting until the crown is ready.',
      handling: { kind: 'rub', sites: ['occlusal', 'buccal'], seconds: 1.5, how: 'Seat it and wipe the excess cement away' }, gives: { crown: 1 } },
  ],
  advice: { q: 'What do you tell Fatima about the temporary crown?', options: ['Avoid sticky food, keep it clean, and call if it comes off', 'Do not brush there until the real crown', 'Chew gum to test it', 'It lasts for ten years'], because: 'Temporary cement is weak on purpose. A lost temporary lets the tooth move and the crown will not fit.' },
}

const partial: DentalCase = {
  id: 'pros-partial', subject: 'remPros3', title: 'Missing back teeth', tooth: 45, missing: [46, 47, 36, 37],
  patient: { name: 'Hajj Omar', age: 66, look: 'man' },
  complaint: 'I lost the back teeth on both sides. I cannot chew meat any more.',
  history: [
    { id: 'before', ask: 'Have you ever worn a denture?', answer: 'Never. I am a little afraid of it.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'Blood pressure tablets. They make my mouth dry.', key: true },
    { id: 'want', ask: 'What do you hope for?', answer: 'To eat with my grandchildren.', key: true },
    { id: 'team', ask: 'Tea or coffee?', answer: 'Tea with milk, always.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look at the ridges', finding: 'Both back ridges are empty behind the second premolars. The gum is firm and healthy.', key: true },
    { id: 'probe', test: 'Probe the premolars', finding: '3 mm, and the teeth are firm: good supports.', key: true },
    { id: 'space', test: 'Check the room above', finding: 'The upper teeth are in place, with enough room for denture teeth.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'The premolar roots have good bone. No roots were left in the ridge.', key: true, xray: true },
  ],
  xray: { missing: true },
  diagnosis: {
    options: ['Partially edentulous lower arch, Kennedy class I', 'Kennedy class II', 'Kennedy class III', 'Kennedy class IV'],
    because: 'Empty spaces on both sides with no tooth behind them make a class I. One side only would be class II.',
  },
  start: {},
  steps: [
    { id: 'rest', title: 'Prepare a rest seat', tool: 'highSpeed', others: ['forceps', 'curette', 'excavator'], why: 'A small spoon-shaped seat in the premolar carries the denture, so it does not sink into the gum.',
      ask: { q: 'Where does the rest go when the ridge behind is free?', options: ['On the mesial side of the last premolar', 'On the gum of the ridge', 'On the front teeth only', 'No rest is needed'], because: 'A mesial rest lets the clasp release the tooth when the back of the denture is pressed down.' },
      handling: { kind: 'rub', sites: ['mesial'], seconds: 2.2, sharp: true, how: 'Cut a shallow, rounded seat' }, gives: { cavity: 0.25 } },
    { id: 'polish', title: 'Smooth the seat', tool: 'polisher', others: ['etch', 'slowSpeed', 'cord'], why: 'Rough enamel collects plaque under the metal.',
      handling: { kind: 'rub', sites: ['mesial', 'occlusal'], seconds: 1.3, how: 'Polish the prepared seat' }, gives: {} },
    { id: 'impression', title: 'Final impression', tool: 'impression', others: ['temporary', 'guttaPercha', 'composite'], why: 'A special tray with a moulded border records the ridge and the teeth together.',
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'min', max: 6, from: 4, to: 5.2 }, how: 'Hold the tray still until it sets, 4 to 5 minutes' }, gives: { putty: 0 } },
    { id: 'shade', title: 'Choose shade and shape', tool: 'shade', others: ['paper', 'probe', 'suture'], why: 'The denture teeth should look like his own.',
      handling: { kind: 'rub', sites: ['buccal'], seconds: 1.5, how: 'Compare with the premolar in daylight' }, gives: {} },
  ],
  advice: { q: 'What should Hajj Omar know about his first denture?', options: ['Take it out at night, clean it every day, and come back for adjustments', 'Sleep with it for the first year', 'Clean it with boiling water', 'Sore spots are normal: never come back'], because: 'The gum needs rest at night. Sore spots are common at first and are eased at a visit.' },
}

const extraction = (over: Partial<DentalCase> & Pick<DentalCase, 'id' | 'title' | 'patient' | 'complaint' | 'history' | 'exam' | 'diagnosis' | 'tooth' | 'advice'>, extra: Step[], ask: Question): DentalCase => ({
  subject: 'oralSurg1', box: 'occlusal', xray: { caries: 'deep', boneLoss: 0.15 }, start: { caries: 1, broken: 0.5 },
  steps: [
    numb(ask),
    { id: 'luxate', title: 'Loosen the tooth', tool: 'elevator', others: ['excavator', 'scaler', 'probe'], why: 'The elevator goes down the ligament space and widens the socket. It rests on bone, never on the next tooth.',
      handling: { kind: 'rub', sites: ['gumMesial', 'gumBuccal', 'gumDistal'], seconds: 1.8, sharp: true, how: 'Work round the neck of the tooth' }, gives: { loose: 1 } },
    { id: 'deliver', title: 'Deliver the tooth', tool: 'forceps', others: ['curette', 'elevator', 'matrix'], why: 'Lower molar forceps grip below the crown, at the fork of the roots.',
      ask: { q: 'Which movement delivers a two-rooted lower molar?', options: ['Slow figure-of-eight, mostly buccal and lingual', 'Fast turning like a screw', 'Straight pulling only', 'Pushing against the front teeth'], because: 'Two roots cannot be rotated. Slow side-to-side pressure expands the bone.' },
      handling: { kind: 'rub', sites: ['buccal', 'lingual'], seconds: 2.4, how: 'Move slowly from side to side' }, gives: { out: 1 } },
    ...extra,
    { id: 'press', title: 'Stop the bleeding', tool: 'gauze', others: ['cord', 'dam', 'irrigation'], why: 'Firm biting on gauze lets the clot form, and the clot is what heals the socket.',
      handling: { kind: 'hold', sites: ['occlusal'], seconds: 5, gauge: { unit: 'min', max: 30, from: 15, to: 25 }, how: 'Keep pressure for 15 to 20 minutes' }, gives: { clot: 1 } },
  ],
  ...over,
})

const simpleExtraction = extraction({
  id: 'surg-molar', title: 'Too late for a filling', tooth: 46,
  patient: { name: 'Nabil', age: 39, look: 'man' },
  complaint: 'This tooth has been breaking for two years. Now there is almost nothing left of it.',
  history: [
    { id: 'pain', ask: 'Does it hurt now?', answer: 'It comes and goes when I chew.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'No illnesses and no medicines.', key: true },
    { id: 'past', ask: 'Any trouble after an earlier extraction?', answer: 'No, it healed in a week.', key: true },
    { id: 'smoke', ask: 'Do you smoke?', answer: 'Ten cigarettes a day.', key: true },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: '46 is broken down below the gum. No sound wall is left for a filling or a crown.', key: true },
    { id: 'percussion', test: 'Tap on the tooth', finding: 'Slightly tender.', key: true },
    { id: 'move', test: 'Check if it moves', finding: 'Firm. The tissues around it are healthy.', key: false },
    { id: 'xray', test: 'Periapical radiograph', finding: 'Two separate straight roots, well away from the nerve canal.', key: true, xray: true },
  ],
  diagnosis: { options: ['Unrestorable tooth: extraction', 'Reversible pulpitis: filling', 'Gingivitis: cleaning', 'Healthy tooth: no treatment'], because: 'Without about 2 mm of sound tooth above the gum nothing can hold a crown, and the root is decayed below bone level.' },
  advice: { q: 'What matters most in the first day?', options: ['No rinsing, no smoking, no straw: keep the clot in place', 'Rinse hard every hour', 'Touch the socket to clean it', 'Hot tea at once'], because: 'Losing the clot causes a dry socket, and smoking makes it far more likely.' },
}, [], BLOCK)

const warfarin = extraction({
  id: 'surg-warfarin', title: 'A patient on warfarin', tooth: 36,
  patient: { name: 'Amina', age: 63, look: 'abaya' },
  complaint: 'My doctor said to have this tooth taken out, but I take medicine for my heart.',
  history: [
    { id: 'medical', ask: 'Which medicine do you take, and why?', answer: 'Warfarin, for an irregular heartbeat. I test my blood every month.', key: true },
    { id: 'inr', ask: 'Do you have a recent INR result?', answer: 'Yes, from yesterday: 2.4.', key: true },
    { id: 'allergy', ask: 'Any allergies or other medicines?', answer: 'No allergies. Sometimes I take ibuprofen for my knee.', key: true },
    { id: 'home', ask: 'Did you come alone?', answer: 'My son is waiting outside.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look with the mirror', finding: '36 is decayed down to the gum.', key: true },
    { id: 'percussion', test: 'Tap on the tooth', finding: 'Tender.', key: true },
    { id: 'pulse', test: 'Take her blood pressure', finding: '135 over 80.', key: true },
    { id: 'xray', test: 'Periapical radiograph', finding: 'Decay under the bone level on one side. The roots are straight.', key: true, xray: true },
  ],
  diagnosis: { options: ['Unrestorable tooth: extraction with local measures against bleeding', 'Unrestorable tooth: stop warfarin for a week first', 'Reversible pulpitis: filling', 'No dental treatment is possible'], because: 'With a stable INR below 4 a simple extraction is done without stopping warfarin. Stopping it risks a stroke.' },
  advice: { q: 'Which painkiller do you suggest?', options: ['Paracetamol at the normal dose, and no ibuprofen or aspirin', 'More ibuprofen', 'Aspirin', 'All of them together'], because: 'Ibuprofen and aspirin raise the risk of bleeding with warfarin.' },
}, [
  { id: 'suture', title: 'Pack and suture', tool: 'suture', others: ['paper', 'elevator', 'polisher'], why: 'A resorbable dressing and stitches support the clot. In a patient on warfarin they are routine.',
    handling: { kind: 'rub', sites: ['gumBuccal', 'gumLingual'], seconds: 1.8, how: 'Pass the needle through both sides' }, gives: { stitches: 1 } },
], { ...BLOCK, q: 'Which injection do you give for 36, slowly and with aspiration?' })

const gingivitis: DentalCase = {
  id: 'perio-gingivitis', subject: 'perio1', title: 'Bleeding when she brushes', tooth: 42,
  patient: { name: 'Reem', age: 27, look: 'woman' },
  complaint: 'My gums bleed every time I brush, so I brush less.',
  history: [
    { id: 'long', ask: 'How long have they been bleeding?', answer: 'For about three months.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines, allergies, or a pregnancy?', answer: 'No, none of those.', key: true },
    { id: 'clean', ask: 'How do you clean your teeth?', answer: 'Once a day, quickly. I do not use floss.', key: true },
    { id: 'gum', ask: 'Which chewing gum do you like?', answer: 'Mint.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look at the gums', finding: 'Red, swollen edges with plaque and calculus behind the lower front teeth.', key: true },
    { id: 'probe', test: 'Probe the pockets', finding: '2 to 3 mm everywhere. It bleeds at 45% of the sites.', key: true },
    { id: 'move', test: 'Check if teeth move', finding: 'All firm.', key: false },
    { id: 'xray', test: 'Radiographs', finding: 'The bone reaches its normal height. No bone loss.', key: true, xray: true },
  ],
  xray: { incisor: true },
  diagnosis: { options: ['Generalised gingivitis caused by plaque', 'Periodontitis stage III', 'Acute leukaemia', 'Healthy gums'], because: 'Bleeding at more than 30% of the sites, no deep pockets and no bone loss: inflammation that is fully reversible.' },
  start: { inflamed: 1, plaque: 1, calculus: 1 },
  steps: [
    { id: 'chart', title: 'Chart the pockets', tool: 'perioProbe', others: ['elevator', 'highSpeed', 'cord'], why: 'The probe walks gently round each tooth (about 25 g of force) at six sites.',
      handling: { kind: 'rub', sites: ['gumMesial', 'gumBuccal', 'gumDistal'], seconds: 1.3, how: 'Walk the probe along the gum' }, gives: {} },
    { id: 'scale', title: 'Remove the calculus', tool: 'scaler', others: ['highSpeed', 'forceps', 'etch'], why: 'Calculus is hardened plaque: no toothbrush removes it.',
      ask: { q: 'How is the ultrasonic tip held?', options: ['Side of the tip, nearly flat to the tooth, always moving', 'Point straight at the enamel', 'Still, with firm pressure', 'Without water'], because: 'The point gouges the tooth, and a still or dry tip overheats it.' },
      handling: { kind: 'rub', sites: ['nextMesial', 'buccal', 'nextDistal', 'gumBuccal'], seconds: 1.5, how: 'Keep the tip moving over the deposits' }, gives: { calculus: 0 } },
    { id: 'polish', title: 'Polish', tool: 'prophy', others: ['polisher', 'slowSpeed', 'bond'], why: 'A rubber cup with paste takes off the last plaque and stain.',
      handling: { kind: 'rub', sites: ['nextMesial', 'buccal', 'nextDistal'], seconds: 1.4, how: 'Light touches on each tooth' }, gives: { plaque: 0, inflamed: 0.4 } },
  ],
  advice: { q: 'What do you tell Reem about the bleeding?', options: ['Brush gently twice a day along the gum line and floss: the bleeding stops in a week or two', 'Stop brushing until it stops', 'Take antibiotics', 'It is normal and needs nothing'], because: 'Bleeding is a sign of plaque left behind, not of too much brushing.' },
}

const periodontitis: DentalCase = {
  id: 'perio-pockets', subject: 'perio1', title: 'Gums that pull back', tooth: 42,
  patient: { name: 'Mansour', age: 48, look: 'man' },
  complaint: 'My teeth look longer than before and my breath smells.',
  history: [
    { id: 'smoke', ask: 'Do you smoke or chew qat?', answer: 'I smoke five or six cigarettes a day, and qat at weddings.', key: true },
    { id: 'medical', ask: 'Any illnesses, medicines or allergies?', answer: 'My sugar was a little high last year. I never checked again.', key: true },
    { id: 'family', ask: 'Did your parents lose teeth early?', answer: 'My father had none left at fifty.', key: true },
    { id: 'work', ask: 'What do you do for a living?', answer: 'I sell fabrics in Crater.', key: false },
  ],
  exam: [
    { id: 'look', test: 'Look at the gums', finding: 'The gums have pulled back about 2 mm, with calculus along the roots.', key: true },
    { id: 'probe', test: 'Probe the pockets', finding: '4 to 5 mm at most sites, with bleeding. Attachment loss up to 4 mm.', key: true },
    { id: 'move', test: 'Check if teeth move', finding: 'Slight movement of the lower front teeth. No tooth was lost to this.', key: true },
    { id: 'xray', test: 'Radiographs', finding: 'Even bone loss of about a quarter of the root length.', key: true, xray: true },
  ],
  xray: { incisor: true, boneLoss: 0.5 },
  diagnosis: { options: ['Generalised periodontitis, stage II', 'Gingivitis caused by plaque', 'Necrotising gingivitis', 'Healthy gums on a reduced periodontium'], because: 'Attachment and bone are lost: up to 4 mm, pockets no deeper than 5 mm and bone loss of 15 to 33% make it stage II.' },
  start: { inflamed: 0.9, plaque: 0.9, calculus: 1, recession: 1 },
  steps: [
    { id: 'chart', title: 'Chart the pockets', tool: 'perioProbe', others: ['forceps', 'kFile', 'crownBur'], why: 'The full chart shows where treatment is needed, and later whether it worked.',
      ask: { q: 'Which simple test do you ask for as well?', options: ['A blood sugar test (HbA1c)', 'A chest radiograph', 'A hearing test', 'Nothing'], because: 'Uncontrolled diabetes makes periodontitis worse, and treating the gums helps blood sugar.' },
      handling: { kind: 'rub', sites: ['gumMesial', 'gumBuccal', 'gumDistal'], seconds: 1.3, how: 'Walk the probe along the gum' }, gives: {} },
    { ...numb({ q: 'Which anaesthetic is enough for cleaning below the gum at the lower front teeth?', options: ['Local infiltration beside these teeth', 'General anaesthesia', 'A greater palatine block', 'Maxillary nerve block'], because: 'The bone is thin around the lower front teeth, so an infiltration works well there.' }), handling: inject('gumBuccal') },
    { id: 'scale', title: 'Scale above the gum', tool: 'scaler', others: ['prophy', 'polisher', 'etch'], why: 'The heavy deposits come off first, so the roots can be seen and reached.',
      handling: { kind: 'rub', sites: ['nextMesial', 'buccal', 'nextDistal'], seconds: 1.5, how: 'Keep the tip moving over the deposits' }, gives: { calculus: 0.35 } },
    { id: 'root', title: 'Clean the root surfaces', tool: 'curette', others: ['excavator', 'elevator', 'probe'], why: 'A Gracey curette has one cutting edge and a rounded back that spares the gum.',
      handling: { kind: 'rub', sites: ['gumMesial', 'gumBuccal', 'gumDistal'], seconds: 1.8, how: 'Short overlapping strokes, from the pocket upward' }, gives: { calculus: 0, inflamed: 0.5 } },
    { id: 'polish', title: 'Polish', tool: 'prophy', others: ['slowSpeed', 'bond', 'cord'], why: 'Smooth surfaces are easier to keep clean at home.',
      handling: { kind: 'rub', sites: ['nextMesial', 'buccal', 'nextDistal'], seconds: 1.2, how: 'Light touches on each tooth' }, gives: { plaque: 0 } },
  ],
  advice: { q: 'What decides whether this treatment lasts?', options: ['Daily cleaning between the teeth, no smoking, and a new check in about 3 months', 'One cleaning is enough for life', 'Mouthwash instead of brushing', 'Softer food'], because: 'Periodontitis is controlled, not cured. The response is checked after about three months.' },
}

export const CASES: readonly DentalCase[] = [endoPulpitis, endoAbscess, classTwo, classFour, crown, partial, simpleExtraction, warfarin, gingivitis, periodontitis]
export const caseById = (id: string): DentalCase | undefined => CASES.find((c) => c.id === id)
