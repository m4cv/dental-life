// The instruments and materials of the dental cases (Stage 11): names and what each is for, as plain data.
export type ToolId =
  | 'mirror' | 'probe' | 'perioProbe' | 'syringe' | 'dam' | 'highSpeed' | 'slowSpeed' | 'excavator' | 'matrix' | 'etch' | 'bond'
  | 'composite' | 'curing' | 'paper' | 'polisher' | 'kFile' | 'apexLocator' | 'irrigation' | 'medicament' | 'guttaPercha' | 'temporary'
  | 'cord' | 'impression' | 'elevator' | 'forceps' | 'curette' | 'gauze' | 'suture' | 'scaler' | 'prophy' | 'shade' | 'crownBur'

export const TOOLS: Record<ToolId, { name: string; use: string }> = {
  mirror: { name: 'Dental mirror', use: 'indirect vision and holding the cheek away' },
  probe: { name: 'Explorer', use: 'feeling a tooth surface' },
  perioProbe: { name: 'Periodontal probe', use: 'measuring pockets in millimetres' },
  syringe: { name: 'Anaesthetic syringe', use: 'local anaesthesia' },
  dam: { name: 'Rubber dam', use: 'keeping the tooth dry and the airway safe' },
  highSpeed: { name: 'High-speed handpiece', use: 'cutting enamel and dentine under water spray' },
  slowSpeed: { name: 'Slow-speed round bur', use: 'removing soft carious dentine' },
  excavator: { name: 'Spoon excavator', use: 'scooping out soft caries by hand' },
  matrix: { name: 'Sectional matrix and wedge', use: 'rebuilding a contact point' },
  etch: { name: 'Phosphoric acid 37%', use: 'etching enamel and dentine' },
  bond: { name: 'Bonding agent', use: 'bonding composite to the tooth' },
  composite: { name: 'Composite resin', use: 'tooth-coloured filling' },
  curing: { name: 'Curing light', use: 'setting resin with blue light' },
  paper: { name: 'Articulating paper', use: 'marking the bite' },
  polisher: { name: 'Polishing discs', use: 'finishing composite' },
  kFile: { name: 'Endodontic files', use: 'shaping root canals' },
  apexLocator: { name: 'File with apex locator', use: 'finding the working length' },
  irrigation: { name: 'Sodium hypochlorite', use: 'disinfecting root canals' },
  medicament: { name: 'Calcium hydroxide', use: 'dressing a canal between visits' },
  guttaPercha: { name: 'Gutta-percha and sealer', use: 'filling root canals' },
  temporary: { name: 'Temporary restoration', use: 'sealing the tooth until the next visit' },
  cord: { name: 'Retraction cord', use: 'opening the gum margin before an impression' },
  impression: { name: 'Silicone impression', use: 'copying the prepared tooth' },
  elevator: { name: 'Luxating elevator', use: 'widening the socket and loosening the tooth' },
  forceps: { name: 'Extraction forceps', use: 'delivering a loosened tooth' },
  curette: { name: 'Gracey curette', use: 'cleaning root surfaces below the gum' },
  gauze: { name: 'Sterile gauze', use: 'pressure to stop bleeding' },
  suture: { name: 'Suture', use: 'closing and supporting the wound' },
  scaler: { name: 'Ultrasonic scaler', use: 'removing calculus' },
  prophy: { name: 'Rubber cup and paste', use: 'polishing away plaque and stain' },
  shade: { name: 'Shade guide', use: 'matching the colour before the tooth dries' },
  crownBur: { name: 'Tapered chamfer bur', use: 'reducing a tooth for a crown' },
}
