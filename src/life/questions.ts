// The quiz questions of the nine subjects, as plain data. The FIRST option is always the right one (quiz.ts mixes them).
import type { SubjectId } from '../academics/timetable.ts'

export interface QuizItem {
  q: string
  a: [string, string, string, string]
  why: string
}
const Q = (q: string, right: string, b: string, c: string, d: string, why: string): QuizItem => ({ q, a: [right, b, c, d], why })

export const QUESTIONS: Record<SubjectId, QuizItem[]> = {
  perio1: [
    Q('What is the main cause of gingivitis?', 'Bacterial plaque biofilm', 'Lack of vitamin D', 'Brushing too often', 'Cold food', 'Plaque left along the gum line causes the inflammation.'),
    Q('How deep is a healthy gingival sulcus, measured with a probe?', '1 to 3 mm', '4 to 5 mm', '6 to 7 mm', '8 to 10 mm', 'Up to 3 mm without bleeding is considered healthy.'),
    Q('Which finding separates periodontitis from gingivitis?', 'Loss of attachment and bone', 'Bleeding', 'Redness', 'Swelling', 'Gingivitis is reversible; lost attachment is not.'),
    Q('Which of these fibres anchor the tooth root to the bone?', "Sharpey's fibres", 'Purkinje fibres', 'Tomes fibres', 'Elastic fibres of the lip', "Sharpey's fibres are the ends of the ligament in cementum and bone."),
    Q('Which factor most strongly worsens periodontitis?', 'Smoking', 'Drinking milk', 'Reading at night', 'Blood group', 'Smokers lose more attachment and heal worse.'),
    Q('Why does gum bleed less in smokers although disease is present?', 'Nicotine narrows small blood vessels', 'Smoke kills plaque', 'The gum is thicker with health', 'Calculus seals the pocket', 'Less bleeding can hide the disease.'),
    Q('Calculus is best described as …', 'Mineralised plaque', 'Dead bone', 'Food remains', 'Enamel growth', 'Minerals from saliva or pocket fluid harden the plaque.'),
    Q('When is the result of non-surgical periodontal treatment usually checked?', 'After about 3 months', 'The next day', 'After 5 years', 'Never', 'The tissues need weeks to heal before probing again.'),
  ],
  fixedPros3: [
    Q('What does the ferrule of a crown rely on?', 'About 2 mm of sound tooth above the margin', 'A long post only', 'Thick cement', 'The neighbouring tooth', 'The band of crown around sound tooth protects against fracture.'),
    Q('Which total convergence of the walls is the usual aim?', 'About 6 to 20 degrees', '0 degrees', '45 degrees', '90 degrees', 'Nearly parallel walls hold the crown and still let it seat.'),
    Q('Which margin is common for a monolithic zirconia crown?', 'A light chamfer', 'A feather edge below the gum in every case', 'No margin', 'A sharp bevel of 60 degrees', 'A chamfer gives enough thickness and a clear line to scan.'),
    Q('What is a pontic?', 'The artificial tooth that replaces the missing one in a bridge', 'The prepared tooth', 'The temporary cement', 'The impression tray', 'It hangs between the retainers.'),
    Q("Ante's law compares …", 'The root surface of abutments and of the missing teeth', 'Shade and value', 'Cement and dentine', 'Enamel thickness and age', 'It is a guide to how much support a bridge needs.'),
    Q('Why is a temporary crown important?', 'It protects the tooth and keeps it in position', 'It whitens the tooth', 'It replaces root treatment', 'It is stronger than the final crown', 'Without it teeth drift and dentine is sensitive.'),
    Q('Which material gives very accurate impressions and stays stable?', 'Addition silicone', 'Alginate kept overnight', 'Impression plaster in deep undercuts', 'Wax alone', 'Alginate must be poured soon because it shrinks.'),
    Q('About how much occlusal reduction does a posterior zirconia crown need?', '1 to 1.5 mm', '0.1 mm', '4 mm', '6 mm', 'Enough for strength without weakening the tooth.'),
  ],
  endo3: [
    Q('Which irrigant dissolves necrotic pulp tissue?', 'Sodium hypochlorite', 'Saline', 'EDTA', 'Distilled water', 'EDTA removes the smear layer but does not dissolve tissue.'),
    Q('What does EDTA remove?', 'The inorganic part of the smear layer', 'Gutta-percha', 'Bacteria in the blood', 'Composite', 'It binds calcium.'),
    Q('How many canals are most often found in an upper first molar?', 'Four, with a second mesiobuccal canal', 'One', 'Two', 'Six', 'The MB2 canal is common and easily missed.'),
    Q('Lingering pain after cold suggests …', 'Irreversible pulpitis', 'A healthy pulp', 'A dead pulp', 'Gingivitis', 'A healthy pulp settles within seconds.'),
    Q('Where should a root filling end on the radiograph?', '0 to 2 mm short of the apex', '3 mm beyond the apex', 'In the middle third', 'At the canal opening', 'That length has the best success.'),
    Q('Why is rubber dam essential in root canal treatment?', 'It protects the airway and keeps saliva out', 'It numbs the tooth', 'It colours the canal', 'It speeds up healing of bone', 'It is the standard of care.'),
    Q('What is apexification used for?', 'A dead pulp in a tooth with an open apex', 'A cracked cusp', 'A deep pocket', 'Crowded teeth', 'It creates a barrier at the open end.'),
    Q('Which intracanal dressing is commonly used between visits?', 'Calcium hydroxide', 'Zinc phosphate', 'Alginate', 'Eugenol on cotton for a year', 'Its high pH kills bacteria.'),
  ],
  opDent4: [
    Q('How long is enamel usually etched with 37% phosphoric acid?', '15 to 30 seconds', '3 seconds', '3 minutes', '10 minutes', 'Longer etching does not improve the bond.'),
    Q('What is the usual maximum thickness of a composite layer?', '2 mm', '5 mm for every material', '8 mm', '10 mm', 'Light must reach the bottom; bulk-fill materials are the exception.'),
    Q('Which cavity class is on the side of a back tooth between the teeth?', 'Class II', 'Class I', 'Class III', 'Class V', "Black's class II covers the proximal surfaces of premolars and molars."),
    Q('Moisture during bonding mostly causes …', 'A weak bond and leakage', 'A stronger bond', 'A whiter filling', 'Less shrinkage', 'Isolation matters more than the brand.'),
    Q('What helps to rebuild a tight contact point?', 'A sectional matrix with ring and wedge', 'A thick flat band alone', 'More etching', 'Leaving a gap', 'The curved band gives the shape, the ring separates the teeth.'),
    Q('Glass ionomer cement is known for …', 'Releasing fluoride and bonding chemically to tooth', 'Being the strongest material', 'Needing total dryness for days', 'Conducting heat', 'That makes it useful when caries risk is high.'),
    Q('Selective caries removal near the pulp means …', 'Leaving firm or leathery dentine over the pulp', 'Always exposing the pulp', 'Leaving soft decay at the margins', 'Not using a bur', 'It lowers the risk of exposure.'),
    Q('Which shrinks while it sets and pulls on the cavity walls?', 'Composite resin', 'Amalgam after a day', 'Gold inlay', 'Gutta-percha at rest', 'Layering reduces the stress.'),
  ],
  ortho1: [
    Q("In Angle's class II molar relation the lower first molar is …", 'Behind its normal position', 'In front of its normal position', 'Missing', 'Rotated by 90 degrees', 'Distal by at least half a cusp.'),
    Q('What is overjet?', 'The horizontal distance between upper and lower incisors', 'The vertical overlap', 'Crowding of canines', 'The midline shift', 'The vertical overlap is the overbite.'),
    Q('A normal overjet is about …', '2 to 3 mm', '0 mm', '7 mm', '10 mm', 'Larger values raise the risk of trauma.'),
    Q('At what age do the first permanent molars usually erupt?', 'About 6 years', 'About 2 years', 'About 12 years', 'About 18 years', 'They come behind the milk teeth.'),
    Q('What happens on the side towards which a tooth moves?', 'Bone is resorbed', 'Bone is laid down', 'Enamel grows', 'Nothing', 'Osteoclasts work on the pressure side.'),
    Q('What does a cephalometric radiograph show?', 'The relation of jaws and teeth from the side', 'Only decay', 'The tongue muscles', 'Blood flow', 'It is taken in a fixed head position.'),
    Q('Leeway space is …', 'The size difference between milk molars with canine and their successors', 'The gap of a lost tooth', 'The room for wisdom teeth', 'A diastema', 'It helps the molars settle.'),
    Q('Why is a retainer worn after treatment?', 'Teeth tend to move back', 'To whiten the teeth', 'To close the bite further', 'To protect from decay', 'Fibres and bone need time to settle.'),
  ],
  remPros3: [
    Q('A Kennedy class I arch has …', 'Free ends on both sides', 'A free end on one side', 'A space with teeth on both sides', 'Only front teeth missing', 'Class II has one free end.'),
    Q('What is the job of a rest?', 'To pass load to the tooth and stop the denture sinking', 'To colour the denture', 'To close the palate', 'To hold the lips', 'It also keeps the clasp in place.'),
    Q('Which plane guides the setting of teeth in a complete denture?', 'The occlusal plane', 'The Frankfort plane of the neck', 'The plane of the ears', 'No plane', "It is checked against Camper's line."),
    Q('The posterior palatal seal lies …', 'At the junction of hard and soft palate', 'On the tongue', 'At the incisive papilla', 'On the molars', 'It keeps air out under the upper denture.'),
    Q('Freeway space is usually about …', '2 to 4 mm', '0 mm', '10 mm', '15 mm', 'The difference between rest and biting height.'),
    Q('What is denture stomatitis most often linked to?', 'Candida and wearing the denture at night', 'Too much fluoride', 'New teeth', 'A high overbite', 'Night rest and cleaning are the first treatment.'),
    Q('What joins the parts of a partial denture on both sides?', 'The major connector', 'The clasp tip', 'The rest seat', 'The flange', 'For example a lingual bar.'),
    Q('Why are old dentures checked every year?', 'The ridge shrinks and the fit is lost', 'They grow', 'They become too strong', 'The law of shade changes', 'A loose denture hurts and can hide disease.'),
  ],
  oralMed1: [
    Q('A white patch that cannot be wiped off or explained is called …', 'Leukoplakia', 'Thrush', 'Linea alba', 'Geographic tongue', 'It needs a biopsy because some can turn malignant.'),
    Q('Which white patch can be wiped off?', 'Pseudomembranous candidiasis', 'Lichen planus', 'Leukoplakia', 'Leukoedema', 'It leaves a red surface.'),
    Q('An ulcer that has not healed after how long needs urgent referral?', '2 to 3 weeks', '2 days', '6 months', '1 year', 'Cancer has to be ruled out.'),
    Q('Wickham striae are typical of …', 'Oral lichen planus', 'Herpes', 'Mumps', 'Gingivitis', 'Fine white lines, often on both cheeks.'),
    Q('Recurrent aphthous ulcers usually affect …', 'Movable lining mucosa', 'The hard palate only', 'Enamel', 'The skin of the hands', 'Herpes prefers the bound-down mucosa.'),
    Q('Where is oral cancer most common?', 'Side of the tongue and floor of the mouth', 'Upper gum', 'Middle of the hard palate', 'Upper lip', 'These places are checked in every patient.'),
    Q('Dry mouth is called …', 'Xerostomia', 'Trismus', 'Ankyloglossia', 'Halitosis', 'Medicines are the most common cause.'),
    Q('Herpes labialis is caused by …', 'Herpes simplex virus', 'Candida', 'Staphylococcus', 'Lack of sleep alone', 'The virus stays in the trigeminal ganglion.'),
  ],
  oralSurg1: [
    Q('What causes a dry socket?', 'Loss of the blood clot', 'Too much sleep', 'A filling next to it', 'Fluoride', 'Pain starts 2 to 4 days after the extraction.'),
    Q('Which nerve is most at risk when a lower wisdom tooth is removed?', 'Inferior alveolar and lingual nerves', 'Optic nerve', 'Facial nerve in the ear', 'Greater palatine nerve', 'The patient is told before surgery.'),
    Q('What does adrenaline in local anaesthetic do?', 'Narrows vessels, so it lasts longer and bleeds less', 'Kills bacteria', 'Prevents allergy', 'Numbs the tongue only', 'Use less in severe heart disease.'),
    Q('A patient faints in the chair. What do you do first?', 'Lay flat and raise the legs', 'Sit upright', 'Give food', 'Continue quickly', 'Blood returns to the brain within a minute.'),
    Q('For which sign do you send a patient with a dental infection to hospital?', 'Trouble swallowing or breathing', 'Mild tenderness', 'A small sinus tract', 'A loose filling', 'Swelling of the floor of the mouth can close the airway.'),
    Q('Which INR is generally accepted for a simple extraction on warfarin?', 'Below 4', 'Above 6', 'Exactly 1', 'Any value', 'Measured within the last days, with local measures against bleeding.'),
    Q('Medication-related osteonecrosis of the jaw is linked to …', 'Bisphosphonates', 'Paracetamol', 'Vitamin C', 'Antacids', 'Ask about osteoporosis and cancer treatment.'),
    Q('Trismus means …', 'Limited mouth opening', 'Loss of taste', 'Dry mouth', 'A split tooth', 'It may follow a nerve block or an infection.'),
  ],
  research: [
    Q('Which study gives the strongest evidence for a treatment?', 'Systematic review of randomised trials', 'Case report', 'Expert opinion', 'Laboratory study', 'It combines the best trials.'),
    Q('A p-value of 0.03 means …', 'Such a result would be rare if there were no real difference', 'The treatment works in 97% of patients', 'The study is perfect', 'The effect is large', 'It says nothing about the size of the effect.'),
    Q('Why are patients put into groups at random?', 'So that the groups are alike at the start', 'To save time', 'To have fewer patients', 'To please the sponsor', 'Known and unknown factors are spread evenly.'),
    Q('Sensitivity of a test is …', 'The share of sick people it finds', 'The share of healthy people it clears', 'Its price', 'How fast it is', 'Clearing the healthy is specificity.'),
    Q('What must a participant give before a study?', 'Informed consent', 'Payment', 'A family member', 'Nothing', 'Freely, after a clear explanation.'),
    Q('A study that looks back from disease to earlier causes is a …', 'Case-control study', 'Randomised trial', 'Cohort study', 'Cross-sectional study', 'It is quick and good for rare diseases.'),
    Q('Double-blind means …', 'Neither patient nor examiner knows the treatment', 'The results are secret', 'Two rooms are used', 'Nobody reads it', 'It prevents expectations from changing the result.'),
    Q('Copying text without naming the source is …', 'Plagiarism', 'Citation', 'Peer review', 'Sampling', 'Cite, even when you use other words.'),
  ],
}
