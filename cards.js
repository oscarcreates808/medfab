/**
 * Built-in high-yield USMLE-style starter deck (42 cards across 6 organ-system skills).
 * Each card maps to a MedFab skill ID: cardio, pharm, micro, neuro, path, biochem.
 */
window.MEDFAB_STARTER_CARDS = [
  // ── CARDIOLOGY (7) ──
  {
    id: 'cardio-1',
    skill: 'cardio',
    front: 'Which coronary artery most commonly supplies the AV node?',
    back: 'Right coronary artery (RCA) in ~80–85% of people (right-dominant circulation).',
    pearl: 'Inferior MI (leads II, III, aVF) frequently causes bradycardia or AV block due to AV nodal ischemia.'
  },
  {
    id: 'cardio-2',
    skill: 'cardio',
    front: 'What murmur is a harsh crescendo-decrescendo systolic ejection murmur radiating to the carotids?',
    back: 'Aortic stenosis (AS).',
    pearl: 'Classic triad: angina, syncope, dyspnea (SAD). Pulsus parvus et tardus (weak, delayed pulse).'
  },
  {
    id: 'cardio-3',
    skill: 'cardio',
    front: 'Which ECG leads correspond to an anterior wall MI (LAD territory)?',
    back: 'Leads V1–V4.',
    pearl: 'Lateral = I, aVL, V5–V6 (LCx). Inferior = II, III, aVF (RCA).'
  },
  {
    id: 'cardio-4',
    skill: 'cardio',
    front: 'A patient presents with pericarditis that improves when leaning forward. Which ECG finding is earliest?',
    back: 'Diffuse ST-segment elevations with PR-segment depressions (especially PR elevation in aVR).',
    pearl: 'First-line treatment for idiopathic/viral pericarditis: NSAIDs + colchicine.'
  },
  {
    id: 'cardio-5',
    skill: 'cardio',
    front: 'What defines Beck triad in cardiac tamponade?',
    back: 'Hypotension, JVD (elevated jugular venous pressure), and muffled (distant) heart sounds.',
    pearl: 'Also look for pulsus paradoxus (>10 mmHg drop in SBP during inspiration).'
  },
  {
    id: 'cardio-6',
    skill: 'cardio',
    front: 'Which heart sound occurs in early diastole during rapid ventricular filling of a dilated, failing LV?',
    back: 'S3 gallop (volume overload / systolic HF).',
    pearl: 'S4 occurs in late diastole (atrial kick into a stiff ventricle—pressure overload / concentric LVH).'
  },
  {
    id: 'cardio-7',
    skill: 'cardio',
    front: 'Which maneuver decreases the intensity of a hypertrophic cardiomyopathy (HCM) murmur?',
    back: 'Increased preload or afterload (squatting, passive leg raise, handgrip).',
    pearl: 'Decreasing LV volume (Valsalva, standing) worsens dynamic outflow obstruction and makes HCM louder.'
  },

  // ── PHARMACOLOGY (7) ──
  {
    id: 'pharm-1',
    skill: 'pharm',
    front: 'What is the mechanism of action of loop diuretics (furosemide, bumetanide)?',
    back: 'Inhibit the Na-K-2Cl cotransporter (NKCC2) in the thick ascending limb of the loop of Henle.',
    pearl: 'Mnemonic: OH DANG — Ototoxicity, Hypokalemia, Dehydration, Allergy (sulfa), Nephritis (interstitial), Gout.'
  },
  {
    id: 'pharm-2',
    skill: 'pharm',
    front: 'What antidote reverses acetaminophen toxicity, and how does it work?',
    back: 'N-acetylcysteine (NAC) — replenishes hepatic glutathione stores to bind NAPQI.',
    pearl: 'Use the Rumack-Matthew nomogram at 4 hours post-ingestion for single acute overdoses.'
  },
  {
    id: 'pharm-3',
    skill: 'pharm',
    front: 'Why are ACE inhibitors contraindicated in bilateral renal artery stenosis?',
    back: 'They dilate the efferent arteriole, causing a sharp drop in GFR and acute kidney injury.',
    pearl: 'Dry cough and angioedema are caused by increased bradykinin; switch to an ARB if cough occurs.'
  },
  {
    id: 'pharm-4',
    skill: 'pharm',
    front: 'Which antiarrhythmic blocks K+ channels, prolongs QT, and causes thyroid, lung, and liver toxicity?',
    back: 'Amiodarone (Class III).',
    pearl: 'Also causes blue-gray skin discoloration and corneal microdeposits; check baseline PFTs, LFTs, and TSH.'
  },
  {
    id: 'pharm-5',
    skill: 'pharm',
    front: 'What is the mechanism of vancomycin resistance in VRE?',
    back: 'Terminal D-Ala-D-Ala peptide of peptidoglycan precursor is mutated to D-Ala-D-Lac.',
    pearl: 'This eliminates a critical hydrogen bond, markedly lowering vancomycin binding affinity.'
  },
  {
    id: 'pharm-6',
    skill: 'pharm',
    front: 'Which drug reverses heparin overdose?',
    back: 'Protamine sulfate (positively charged molecule binds negatively charged heparin).',
    pearl: 'Protamine fully reverses unfractionated heparin (UFH) but only partially reverses LMWH.'
  },
  {
    id: 'pharm-7',
    skill: 'pharm',
    front: 'How do direct oral Factor Xa inhibitors (apixaban, rivaroxaban) differ from dabigatran?',
    back: 'Apixaban/rivaroxaban directly inhibit Factor Xa; dabigatran directly inhibits thrombin (Factor IIa).',
    pearl: 'Reversal agents: andexanet alfa (Xa inhibitors), idarucizumab (dabigatran).'
  },

  // ── MICROBIOLOGY (7) ──
  {
    id: 'micro-1',
    skill: 'micro',
    front: 'Which Gram-positive organism causes "currant jelly" vs. "rusty" sputum?',
    back: 'Streptococcus pneumoniae causes rusty sputum. (Klebsiella pneumoniae—Gram-negative—causes currant jelly sputum.)',
    pearl: 'S. pneumoniae is lancet-shaped diplococci, alpha-hemolytic, optochin-sensitive, and bile-soluble.'
  },
  {
    id: 'micro-2',
    skill: 'micro',
    front: 'Which virulence factor allows Staphylococcus aureus to evade opsonization and phagocytosis?',
    back: 'Protein A — binds the Fc region of IgG.',
    pearl: 'Compare with Group A Strep (S. pyogenes), which uses M protein to prevent phagocytosis.'
  },
  {
    id: 'micro-3',
    skill: 'micro',
    front: 'A hiker presents with erythema migrans (targetoid rash) and facial nerve palsy. Which vector transmits the cause?',
    back: 'Ixodes scapularis (deer tick) transmitting Borrelia burgdorferi (Lyme disease).',
    pearl: 'Same tick also transmits Anaplasma and Babesia (co-infection is possible).'
  },
  {
    id: 'micro-4',
    skill: 'micro',
    front: 'Which RNA virus requires both reverse transcriptase and integrase to replicate?',
    back: 'HIV (Retrovirus — diploid +ssRNA).',
    pearl: 'Envelope gp120 attaches to CD4 + CCR5/CXCR4; gp41 mediates membrane fusion.'
  },
  {
    id: 'micro-5',
    skill: 'micro',
    front: 'What fungal organism appears as broad-based budding yeast in tissue?',
    back: 'Blastomyces dermatitidis.',
    pearl: 'Endemic to Great Lakes & Ohio/Mississippi River valleys; causes granulomatous lung, skin, and bone lesions.'
  },
  {
    id: 'micro-6',
    skill: 'micro',
    front: 'Which organism causes atypical pneumonia with cold agglutinins (IgM) and no cell wall?',
    back: 'Mycoplasma pneumoniae.',
    pearl: 'Treat with macrolides (azithromycin), doxycycline, or fluoroquinolones — beta-lactams fail (no cell wall).'
  },
  {
    id: 'micro-7',
    skill: 'micro',
    front: 'What stain is used to visualize Cryptococcus neoformans capsule in CSF?',
    back: 'India ink (clear halo) or mucicarmine; cryptococcal antigen (CrAg) test is most sensitive.',
    pearl: 'Associated with pigeon droppings and severe HIV/AIDS (CD4 < 100).'
  },

  // ── NEUROLOGY (7) ──
  {
    id: 'neuro-1',
    skill: 'neuro',
    front: 'A patient has fluent speech filled with nonsense words (word salad) and poor comprehension. Where is the lesion?',
    back: 'Wernicke area (superior temporal gyrus, usually left/dominant hemisphere).',
    pearl: 'Blood supply: inferior division of the left middle cerebral artery (MCA).'
  },
  {
    id: 'neuro-2',
    skill: 'neuro',
    front: 'Which cranial nerve passes through the superior orbital fissure and causes a "down-and-out" eye when damaged?',
    back: 'CN III (oculomotor nerve).',
    pearl: 'Parasympathetic fibers run superficially — compression (e.g., PComm aneurysm) blows the pupil; diabetic ischemia spares the pupil.'
  },
  {
    id: 'neuro-3',
    skill: 'neuro',
    front: 'What classic triad defines Normal Pressure Hydrocephalus (NPH)?',
    back: 'Wet (urinary incontinence), Wobbly (magnetic gait ataxia), and Wacky (dementia).',
    pearl: 'Ventricles appear enlarged out of proportion to sulcal atrophy; symptoms transiently improve after large-volume LP.'
  },
  {
    id: 'neuro-4',
    skill: 'neuro',
    front: 'What causes the classic "lucid interval" followed by rapid neurologic decline after head trauma?',
    back: 'Epidural hematoma — typically rupture of the middle meningeal artery (pterion fracture).',
    pearl: 'CT shows a biconvex (lens-shaped) hyperdensity that does NOT cross suture lines.'
  },
  {
    id: 'neuro-5',
    skill: 'neuro',
    front: 'Which spinal cord tract carries pain and temperature sensation, and where does it decussate?',
    back: 'Spinothalamic tract — decussates within 1–2 levels in the anterior white commissure of the spinal cord.',
    pearl: 'Dorsal columns (fine touch, vibration, proprioception) decussate in the medulla.'
  },
  {
    id: 'neuro-6',
    skill: 'neuro',
    front: 'Which neurotransmitter pathway degenerates in Parkinson disease?',
    back: 'Dopaminergic neurons of the substantia nigra pars compacta (nigrostriatal pathway).',
    pearl: 'TRAP: Tremor (pill-rolling at rest), Rigidity (cogwheel), Akinesia/bradykinesia, Postural instability.'
  },
  {
    id: 'neuro-7',
    skill: 'neuro',
    front: 'A patient presents with ascending symmetric weakness and areflexia 2 weeks after Campylobacter jejuni infection. Diagnosis?',
    back: 'Guillain-Barré syndrome (acute inflammatory demyelinating polyradiculoneuropathy).',
    pearl: 'CSF shows albuminocytologic dissociation (high protein, normal WBC). Treat with IVIG or plasmapheresis.'
  },

  // ── PATHOLOGY (7) ──
  {
    id: 'path-1',
    skill: 'path',
    front: 'What type of necrosis is classically seen in an acute ischemic infarct of the brain?',
    back: 'Liquefactive necrosis (rich in hydrolytic enzymes from microglia/neutrophils).',
    pearl: 'Most other solid organs (heart, kidney, spleen) undergo coagulative necrosis.'
  },
  {
    id: 'path-2',
    skill: 'path',
    front: 'Which histologic cell is the hallmark of classic Hodgkin lymphoma?',
    back: 'Reed-Sternberg cell (large binucleated "owl-eye" cell, CD15+ and CD30+).',
    pearl: 'Bimodal age distribution; contiguous nodal spread; B symptoms (fever, night sweats, weight loss).'
  },
  {
    id: 'path-3',
    skill: 'path',
    front: 'Which nephritic syndrome is characterized by linear IgG deposition along the glomerular basement membrane?',
    back: 'Goodpasture syndrome (anti-GBM disease targeting type IV collagen alpha-3 chain).',
    pearl: 'Presents with both hemoptysis (pulmonary hemorrhage) and hematuria (RPGN).'
  },
  {
    id: 'path-4',
    skill: 'path',
    front: 'What translocation defines Chronic Myeloid Leukemia (CML)?',
    back: 't(9;22) — Philadelphia chromosome creating the BCR-ABL1 fusion tyrosine kinase.',
    pearl: 'Treated with tyrosine kinase inhibitors (imatinib, dasatinib). Leukocyte alkaline phosphatase (LAP) is low.'
  },
  {
    id: 'path-5',
    skill: 'path',
    front: 'What finding on peripheral blood smear suggests intravascular hemolysis with mechanical shearing (TTP/HUS/DIC)?',
    back: 'Schistocytes (fragmented "helmet" RBCs).',
    pearl: 'Also expect elevated LDH, elevated indirect bilirubin, and markedly decreased haptoglobin.'
  },
  {
    id: 'path-6',
    skill: 'path',
    front: 'Which lung cancer is most strongly associated with hypercalcemia via PTHrP secretion?',
    back: 'Squamous cell carcinoma of the lung (central, cavitary, keratin pearls, intercellular bridges).',
    pearl: 'Small cell lung cancer is associated with SIADH, ACTH (Cushing), and Lambert-Eaton syndrome.'
  },
  {
    id: 'path-7',
    skill: 'path',
    front: 'What defines reversible cell injury on electron microscopy vs. irreversible injury?',
    back: 'Reversible: cellular swelling, ER swelling, blebbing. Irreversible: severe membrane disruption & amorphous mitochondrial densities.',
    pearl: 'Calcium influx into the cytosol activates degradative enzymes that drive irreversible cell death.'
  },

  // ── BIOCHEMISTRY (7) ──
  {
    id: 'biochem-1',
    skill: 'biochem',
    front: 'What is the rate-limiting enzyme of glycolysis, and what is its most potent allosteric activator?',
    back: 'Phosphofructokinase-1 (PFK-1), potently activated by fructose-2,6-bisphosphate (and AMP).',
    pearl: 'Inhibited by ATP and citrate — signals that the cell already has abundant energy.'
  },
  {
    id: 'biochem-2',
    skill: 'biochem',
    front: 'Which vitamin deficiency causes pyruvate dehydrogenase dysfunction and Wernicke-Korsakoff syndrome?',
    back: 'Vitamin B1 (thiamine / TPP).',
    pearl: 'Always give thiamine BEFORE glucose in malnourished/AUD patients to prevent precipitating Wernicke encephalopathy.'
  },
  {
    id: 'biochem-3',
    skill: 'biochem',
    front: 'Which enzyme defect causes Classic Galactosemia, leading to cataracts, hepatomegaly, and E. coli sepsis?',
    back: 'Galactose-1-phosphate uridyltransferase (GALT) deficiency.',
    pearl: 'Treatment: strictly exclude galactose and lactose from the diet.'
  },
  {
    id: 'biochem-4',
    skill: 'biochem',
    front: 'What is the primary purpose of the Hexose Monophosphate (pentose phosphate) shunt?',
    back: 'Generates NADPH (for reductive biosynthesis & glutathione reduction) and ribose-5-phosphate (nucleotides).',
    pearl: 'Rate-limiting enzyme: G6PD. Deficiency causes hemolytic anemia with Heinz bodies and bite cells under oxidative stress.'
  },
  {
    id: 'biochem-5',
    skill: 'biochem',
    front: 'Which amino acid is the precursor to niacin (B3), serotonin, and melatonin?',
    back: 'Tryptophan.',
    pearl: 'Carcinoid syndrome and Hartnup disease can deplete tryptophan, causing pellagra-like symptoms (3 Ds).'
  },
  {
    id: 'biochem-6',
    skill: 'biochem',
    front: 'Which vitamin is required for hydroxylation of proline and lysine during collagen synthesis?',
    back: 'Vitamin C (ascorbic acid).',
    pearl: 'Deficiency (scurvy): corkscrew hairs, perifollicular hemorrhage, swollen gums, poor wound healing.'
  },
  {
    id: 'biochem-7',
    skill: 'biochem',
    front: 'What happens to the rate-limiting step of the urea cycle (CPS I) during hyperammonemia?',
    back: 'CPS I is activated by N-acetylglutamate (NAG); it combines NH3 + CO2 + 2 ATP inside mitochondria to make carbamoyl phosphate.',
    pearl: 'OTC deficiency causes elevated orotic acid with normal megaloblastic anemia screen (distinguishes from orotic aciduria).'
  }
];
