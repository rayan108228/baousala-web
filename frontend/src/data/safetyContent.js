/**
 * Safety page content. Every number, place and step comes from:
 *  - HB  = AUI Student Handbook 2026–2027 (Important Campus Phone Numbers p.12, Health Center p.19–20,
 *          Counseling & Safety and Security p.21–24, Housing emergencies)
 *  - CAT = AUI Catalog 2025–2026 (Community Care and Safety Office)
 *  - CCSO = CCSO announcement to all students, staff and faculty (September 2026)
 * "tel" is the full number to call from a phone (05 35 86 + 4-digit extension, as the Handbook explains).
 */
export const SOURCES = {
  HB: 'AUI Student Handbook 2026–2027',
  CAT: 'AUI Catalog 2025–2026',
  CCSO: 'CCSO announcement, September 2026',
}

export const EMERGENCY = { ext: '2222', tel: '0535862222', display: '05 35 86 22 22', intl: '+212 535 86 22 22' }

// Places shown with "Show on map" (ids match the Campus Map buildings).
export const OFFICES = [
  { id: 'security', building: '9', ext: '2222', tel: '0535862222', src: 'HB' },
  { id: 'health', building: '26', ext: '2057', tel: '0535862057', src: 'HB' },
  { id: 'ccso', building: '7', ext: '2323', tel: '0535862323', src: 'CAT' },
  { id: 'counseling6', building: '6', ext: '2034', tel: '0535862034', src: 'HB' },
  { id: 'counseling8b', building: '8B', ext: '2157', tel: '0535862157', src: 'HB' },
  { id: 'housing', building: '39', ext: '3131', tel: '0535863131', src: 'HB' },
]

// Important Campus Phone Numbers (Handbook p.12) + a few from other Handbook sections.
export const NUMBERS = [
  { key: 'security', ext: '2222', tel: '0535862222' },
  { key: 'harassment', ext: '2323', tel: '0535862323' },
  { key: 'health', ext: '2057', tel: '0535862057' },
  { key: 'counseling', ext: '2034 / 3136', tel: '0535862034' },
  { key: 'housingF', ext: '3333', tel: '0535863333' },
  { key: 'housingM', ext: '555' },
  { key: 'hallMen', ext: '2066', tel: '0535862066' },
  { key: 'hallWomen', ext: '2063', tel: '0535862063' },
  { key: 'mainGate', ext: '2165', tel: '0535862165' },
  { key: 'downtown', ext: '3315', tel: '0535863315' },
  { key: 'securityDirector', ext: '2163', tel: '0535862163' },
  { key: 'nova', ext: '9 · 06 00 66 31 72', tel: '0600663172' },
  { key: 'switchboard', ext: '9 · 05 35 86 77 77', tel: '0535867777' },
  { key: 'maintenance', ext: '777 / 2600' },
  { key: 'its', ext: '666 · 05 35 86 24 00', tel: '0535862400' },
  { key: 'insurance', ext: '2452', tel: '0535862452' },
  { key: 'businessOffice', ext: '2368', tel: '0535862368' },
  { key: 'enrollment', ext: '2174 / 2175 / 2327', tel: '0535862174' },
  { key: 'oip', ext: '2065', tel: '0535862065' },
  { key: 'library', ext: '2190', tel: '0535862190' },
  { key: 'dining', ext: '2709', tel: '0535862709' },
  { key: 'sports', ext: '2015', tel: '0535862015' },
  { key: 'studentActivities', ext: '2013', tel: '0535862013' },
  { key: 'sga', ext: '888' },
  { key: 'vpsa', ext: '2031', tel: '0535862031' },
  { key: 'store', ext: '2020', tel: '0535862020' },
  { key: 'postOffice', ext: '4000', tel: '0535864000' },
  { key: 'police', ext: '19', tel: '19' },
]

export const CONTENT = {
  en: {
    title: 'Safety', sub: 'Who to call and what to do. Information from the AUI Student Handbook 2026–2027.',
    emergencyTitle: 'Someone sick, injured or in danger? Call Campus Security first.',
    emergencyText: 'From a campus phone dial the extension. From a mobile, call the full number.',
    call: 'Call', ext: 'Ext', fromAbroad: 'From outside Morocco', police: 'Off campus: Police 19',
    quick: { sick: 'Sick or injured', psych: 'Psychological emergency', harassment: 'Sexual harassment', unsafe: 'Feeling unsafe' },
    sections: {
      sick: {
        title: 'Someone is sick or injured',
        steps: [
          { t: 'Call Campus Security first: Ext 2222 / 05 35 86 22 22.', src: 'HB' },
          { t: 'The Health Center is on the ground floor of Building 26. It is open 8:30 AM – 11:00 PM; medical consultations 9:00 AM – 6:00 PM. A doctor and a nurse are on standby 24 hours a day, 7 days a week.', src: 'HB' },
          { t: 'After working hours, contact the Hall Director (men: Ext 2066, women: Ext 2063), Security (Ext 2222) or the nurse on duty (Ext 2057).', src: 'HB' },
          { t: 'In the residences, the Housing emergency service answers 24/7 at Ext 3333 (05 35 86 33 33). Housing Officers and Resident Assistants help by informing doctors and assisting the patient.', src: 'HB' },
          { t: 'If the student is too unwell to leave the room, the Hall Director arranges a van with a security agent to the Health Center. Doctors only go into a student’s room in life-threatening situations.', src: 'HB' },
          { t: 'If more care is needed, Health Center staff issue a referral to AUI’s partners: the Moroccan Military Hospitals, Annakhil Polyclinic and Avicenne Clinic in Fez.', src: 'HB' },
        ],
      },
      psych: {
        title: 'Psychological emergency',
        steps: [
          { t: 'Go to the Health Center (Building 26). Counselors rotate to offer a 24/7 on-call service.', src: 'HB' },
          { t: 'Counselors are clinical psychologists offering confidential personal, social, academic, career and crisis counseling. Book with counselor@aui.ma or call Ext 2034 or 3136.', src: 'HB' },
          { t: 'Counseling offices: Building 6, Room 108 (Ext 2034) and Building 8B, Room 309 (Ext 2157). Psychiatrists also see students at the Health Center.', src: 'HB' },
          { t: 'Walk-in sessions (no appointment needed) are offered every semester for people who cannot wait.', src: 'HB' },
        ],
      },
      harassment: {
        title: 'Sexual harassment or misconduct',
        steps: [
          { t: 'Sexual harassment emergency reporting: Ext 2323 / 05 35 86 23 23. For any emergency: Ext 2222.', src: 'HB' },
          { t: 'The Community Care and Safety Office (CCSO) is in Building 7, Room 13. Walk-in hours: Tuesdays and Wednesdays, 3:00 – 6:00 PM. Email: CCSO@aui.ma.', src: 'CAT' },
          { t: 'You can also report online: forms.office.com/r/QhCs8X06Xy. Reports are handled confidentially and with care; the CCSO listens, explains your options and guides you through the process.', src: 'CCSO' },
          { t: 'If you experience or witness sexual misconduct, preserve any evidence and write down as many details as you can.', src: 'CCSO' },
          { t: 'AUI has had a no-tolerance policy for sexual harassment, sexual offenses and sexual violence since 2000. Sanctions can go up to expulsion, and some offenses are punishable under Moroccan law.', src: 'HB' },
          { t: 'No Violence Alliance (NoVA): dial 9 from campus or 06 00 66 31 72.', src: 'HB' },
        ],
        formUrl: 'https://forms.office.com/r/QhCs8X06Xy',
      },
      unsafe: {
        title: 'Feeling unsafe or being followed',
        steps: [
          { t: 'Off campus, call the police at 19. Near campus, call Campus Security at 05 35 86 22 22. Without phone credit, go into a public place and ask for help.', src: 'HB' },
          { t: 'Note the person’s appearance. If followed by a car, turn around and walk the other way, and try to remember the plate number, colour and make.', src: 'HB' },
          { t: 'Walk in groups at night, avoid isolated areas such as the forest (walks in the university forest are forbidden), and use the shuttle or a petit taxi.', src: 'HB' },
          { t: 'Lost your room key? Check first with Lost and Found at the Security office in Building 9.', src: 'HB' },
        ],
      },
    },
    officesTitle: 'Where to go', showOnMap: 'Show on map', directions: 'Directions',
    offices: {
      security: { name: 'Campus Security', where: 'Building 9, ground floor – Lost and Found' },
      health: { name: 'Health Center', where: 'Building 26, ground floor – open 8:30 AM – 11:00 PM' },
      ccso: { name: 'Community Care and Safety Office (CCSO)', where: 'Building 7, Room 13 – Tue & Wed 3–6 PM' },
      counseling6: { name: 'Counseling Services', where: 'Building 6, Room 108' },
      counseling8b: { name: 'Counseling Services', where: 'Building 8B, Room 309' },
      housing: { name: 'Housing & Residence Life', where: 'Building 39 front desk (also Building 38)' },
    },
    numbersTitle: 'Other useful numbers', numbersHelp: 'All 4-digit extensions can be reached from outside the university by dialing 05 35 86 + extension.', filter: 'Filter…',
    numbers: {
      security: 'Campus Security (emergencies)', harassment: 'Sexual harassment emergency reporting', health: 'Health Center (nurse on duty)', counseling: 'Counseling',
      housingF: 'Housing – female / Housing emergency 24/7', housingM: 'Housing – male', hallMen: 'Hall Director – men', hallWomen: 'Hall Director – women', mainGate: 'Main Gate',
      downtown: 'Security – Downtown', securityDirector: 'Security & Safety Director', nova: 'No Violence Alliance (NoVA)', switchboard: 'Switchboard / operator',
      maintenance: 'Grounds and Maintenance (emergencies)', its: 'IT Services (Service Desk)', insurance: 'Insurance', businessOffice: 'Business Office', enrollment: 'Enrollment',
      oip: 'Office of International Programs', library: 'Library', dining: 'Dining Services', sports: 'Sports & Athletics', studentActivities: 'Student Activities',
      sga: 'Student Government Association', vpsa: 'Vice President for Student Affairs', store: 'Campus Store', postOffice: 'Post Office', police: 'Police (off campus)',
    },
    sourceLabel: 'Source', sourcesNote: 'Sources: AUI Student Handbook 2026–2027; CCSO details from the AUI Catalog 2025–2026 and the CCSO announcement of September 2026. Baousala is a student project: in an emergency, always call first.',
  },
  fr: {
    title: 'Sécurité', sub: 'Qui appeler et que faire. Informations tirées du Guide de l’étudiant AUI 2026–2027.',
    emergencyTitle: 'Quelqu’un est malade, blessé ou en danger ? Appelez d’abord la Sécurité du campus.',
    emergencyText: 'Depuis un téléphone du campus, composez le poste. Depuis un mobile, appelez le numéro complet.',
    call: 'Appeler', ext: 'Poste', fromAbroad: 'Depuis l’étranger', police: 'Hors campus : Police 19',
    quick: { sick: 'Malade ou blessé', psych: 'Urgence psychologique', harassment: 'Harcèlement sexuel', unsafe: 'Sentiment d’insécurité' },
    sections: {
      sick: {
        title: 'Quelqu’un est malade ou blessé',
        steps: [
          { t: 'Appelez d’abord la Sécurité du campus : poste 2222 / 05 35 86 22 22.', src: 'HB' },
          { t: 'Le Centre de santé est au rez-de-chaussée du bâtiment 26. Il est ouvert de 8h30 à 23h ; consultations médicales de 9h à 18h. Un médecin et une infirmière sont de garde 24h/24, 7j/7.', src: 'HB' },
          { t: 'Après les heures de travail, contactez le Hall Director (hommes : poste 2066, femmes : poste 2063), la Sécurité (poste 2222) ou l’infirmière de garde (poste 2057).', src: 'HB' },
          { t: 'Dans les résidences, le service d’urgence du logement répond 24h/24 au poste 3333 (05 35 86 33 33). Les Housing Officers et les Resident Assistants aident en prévenant les médecins et en assistant le patient.', src: 'HB' },
          { t: 'Si l’étudiant est trop malade pour quitter sa chambre, le Hall Director organise un transport en van avec un agent de sécurité jusqu’au Centre de santé. Les médecins n’entrent dans une chambre qu’en cas de danger de mort.', src: 'HB' },
          { t: 'Si des soins supplémentaires sont nécessaires, le Centre de santé délivre une orientation vers les partenaires d’AUI : les hôpitaux militaires marocains, la Polyclinique Annakhil et la Clinique Avicenne à Fès.', src: 'HB' },
        ],
      },
      psych: {
        title: 'Urgence psychologique',
        steps: [
          { t: 'Rendez-vous au Centre de santé (bâtiment 26). Les conseillers assurent à tour de rôle une permanence 24h/24, 7j/7.', src: 'HB' },
          { t: 'Les conseillers sont des psychologues cliniciens offrant un accompagnement confidentiel personnel, social, académique, professionnel et de crise. Rendez-vous : counselor@aui.ma ou postes 2034 ou 3136.', src: 'HB' },
          { t: 'Bureaux : bâtiment 6, salle 108 (poste 2034) et bâtiment 8B, salle 309 (poste 2157). Des psychiatres reçoivent aussi les étudiants au Centre de santé.', src: 'HB' },
          { t: 'Des séances sans rendez-vous sont proposées chaque semestre pour ceux qui ne peuvent pas attendre.', src: 'HB' },
        ],
      },
      harassment: {
        title: 'Harcèlement ou violence sexuelle',
        steps: [
          { t: 'Signalement d’urgence pour harcèlement sexuel : poste 2323 / 05 35 86 23 23. Pour toute urgence : poste 2222.', src: 'HB' },
          { t: 'Le Community Care and Safety Office (CCSO) se trouve au bâtiment 7, salle 13. Permanences : mardi et mercredi, 15h–18h. E-mail : CCSO@aui.ma.', src: 'CAT' },
          { t: 'Vous pouvez aussi signaler en ligne : forms.office.com/r/QhCs8X06Xy. Les signalements sont traités de façon confidentielle ; le CCSO vous écoute, explique vos options et vous accompagne.', src: 'CCSO' },
          { t: 'Si vous subissez ou êtes témoin de violence sexuelle, conservez toutes les preuves et notez le plus de détails possible.', src: 'CCSO' },
          { t: 'Depuis 2000, AUI applique une tolérance zéro envers le harcèlement, les infractions et les violences sexuelles. Les sanctions peuvent aller jusqu’à l’exclusion, et certaines infractions sont punies par la loi marocaine.', src: 'HB' },
          { t: 'No Violence Alliance (NoVA) : composez le 9 depuis le campus ou le 06 00 66 31 72.', src: 'HB' },
        ],
        formUrl: 'https://forms.office.com/r/QhCs8X06Xy',
      },
      unsafe: {
        title: 'Sentiment d’insécurité ou personne qui vous suit',
        steps: [
          { t: 'Hors campus, appelez la police au 19. Près du campus, appelez la Sécurité au 05 35 86 22 22. Sans crédit, entrez dans un lieu public et demandez de l’aide.', src: 'HB' },
          { t: 'Notez l’apparence de la personne. Si une voiture vous suit, faites demi-tour et marchez dans l’autre sens, et essayez de retenir la plaque, la couleur et la marque.', src: 'HB' },
          { t: 'Marchez en groupe la nuit, évitez les zones isolées comme la forêt (les promenades dans la forêt de l’université sont interdites) et utilisez la navette ou un petit taxi.', src: 'HB' },
          { t: 'Clé de chambre perdue ? Vérifiez d’abord aux objets trouvés, au bureau de la Sécurité (bâtiment 9).', src: 'HB' },
        ],
      },
    },
    officesTitle: 'Où aller', showOnMap: 'Voir sur la carte', directions: 'Itinéraire',
    offices: {
      security: { name: 'Sécurité du campus', where: 'Bâtiment 9, rez-de-chaussée – objets trouvés' },
      health: { name: 'Centre de santé', where: 'Bâtiment 26, rez-de-chaussée – ouvert 8h30–23h' },
      ccso: { name: 'Community Care and Safety Office (CCSO)', where: 'Bâtiment 7, salle 13 – mar. & mer. 15h–18h' },
      counseling6: { name: 'Services de conseil (Counseling)', where: 'Bâtiment 6, salle 108' },
      counseling8b: { name: 'Services de conseil (Counseling)', where: 'Bâtiment 8B, salle 309' },
      housing: { name: 'Logement & vie en résidence', where: 'Accueil du bâtiment 39 (et bâtiment 38)' },
    },
    numbersTitle: 'Autres numéros utiles', numbersHelp: 'Tous les postes à 4 chiffres sont joignables de l’extérieur en composant le 05 35 86 + le poste.', filter: 'Filtrer…',
    numbers: {
      security: 'Sécurité du campus (urgences)', harassment: 'Signalement d’urgence – harcèlement sexuel', health: 'Centre de santé (infirmière de garde)', counseling: 'Counseling',
      housingF: 'Logement – femmes / urgences logement 24h/24', housingM: 'Logement – hommes', hallMen: 'Hall Director – hommes', hallWomen: 'Hall Director – femmes', mainGate: 'Entrée principale',
      downtown: 'Sécurité – centre-ville', securityDirector: 'Directeur de la sécurité', nova: 'No Violence Alliance (NoVA)', switchboard: 'Standard',
      maintenance: 'Maintenance (urgences)', its: 'Services informatiques (Service Desk)', insurance: 'Assurance', businessOffice: 'Business Office', enrollment: 'Inscriptions',
      oip: 'Office of International Programs', library: 'Bibliothèque', dining: 'Restauration', sports: 'Sports', studentActivities: 'Activités étudiantes',
      sga: 'Association des étudiants (SGA)', vpsa: 'Vice-président aux affaires étudiantes', store: 'Boutique du campus', postOffice: 'Bureau de poste', police: 'Police (hors campus)',
    },
    sourceLabel: 'Source', sourcesNote: 'Sources : Guide de l’étudiant AUI 2026–2027 ; détails du CCSO tirés du Catalogue AUI 2025–2026 et de l’annonce du CCSO de septembre 2026. Baousala est un projet étudiant : en cas d’urgence, appelez toujours d’abord.',
  },
  ar: {
    title: 'السلامة', sub: 'بمن تتصل وماذا تفعل. المعلومات مأخوذة من دليل الطالب لجامعة الأخوين 2026–2027.',
    emergencyTitle: 'شخص مريض أو مصاب أو في خطر؟ اتصل أولًا بأمن الحرم الجامعي.',
    emergencyText: 'من هاتف داخل الحرم اطلب الرقم الداخلي. من الهاتف المحمول اتصل بالرقم الكامل.',
    call: 'اتصال', ext: 'الرقم الداخلي', fromAbroad: 'من خارج المغرب', police: 'خارج الحرم: الشرطة 19',
    quick: { sick: 'مريض أو مصاب', psych: 'حالة نفسية طارئة', harassment: 'تحرش جنسي', unsafe: 'الشعور بعدم الأمان' },
    sections: {
      sick: {
        title: 'شخص مريض أو مصاب',
        steps: [
          { t: 'اتصل أولًا بأمن الحرم الجامعي: الرقم الداخلي 2222 / 05 35 86 22 22.', src: 'HB' },
          { t: 'يوجد المركز الصحي في الطابق الأرضي للبناية 26. يفتح من 8:30 صباحًا إلى 11:00 ليلًا، والاستشارات الطبية من 9:00 إلى 18:00. طبيب وممرضة في الخدمة 24 ساعة طوال أيام الأسبوع.', src: 'HB' },
          { t: 'بعد أوقات العمل، اتصل بمدير السكن (الذكور: 2066، الإناث: 2063) أو بالأمن (2222) أو بالممرضة المناوبة (2057).', src: 'HB' },
          { t: 'في السكن الجامعي، تجيب خدمة الطوارئ 24/7 على الرقم 3333 (05 35 86 33 33). يساعد مسؤولو السكن والمرافقون الطلبة بإخبار الأطباء ومساعدة المريض.', src: 'HB' },
          { t: 'إذا كان الطالب مريضًا جدًا ولا يستطيع مغادرة غرفته، ينظم مدير السكن نقله بسيارة مع عون أمن إلى المركز الصحي. لا يدخل الأطباء غرفة الطالب إلا في الحالات التي تهدد الحياة.', src: 'HB' },
          { t: 'إذا احتاج الأمر إلى علاج إضافي، يمنح طاقم المركز الصحي إحالة إلى شركاء الجامعة: المستشفيات العسكرية المغربية، ومصحة النخيل، ومصحة ابن سينا بفاس.', src: 'HB' },
        ],
      },
      psych: {
        title: 'حالة نفسية طارئة',
        steps: [
          { t: 'توجّه إلى المركز الصحي (البناية 26). يتناوب المرشدون النفسيون لتقديم خدمة مداومة 24/7.', src: 'HB' },
          { t: 'المرشدون أخصائيون نفسيون يقدمون إرشادًا سريًا شخصيًا واجتماعيًا وأكاديميًا ومهنيًا وفي الأزمات. لحجز موعد: counselor@aui.ma أو الرقم 2034 أو 3136.', src: 'HB' },
          { t: 'المكاتب: البناية 6، القاعة 108 (2034) والبناية 8B، القاعة 309 (2157). كما يستقبل أطباء نفسيون الطلبة في المركز الصحي.', src: 'HB' },
          { t: 'تُقدَّم كل فصل جلسات دون موعد لمن لا يستطيع الانتظار.', src: 'HB' },
        ],
      },
      harassment: {
        title: 'التحرش أو الاعتداء الجنسي',
        steps: [
          { t: 'للإبلاغ العاجل عن التحرش الجنسي: الرقم الداخلي 2323 / 05 35 86 23 23. لأي حالة طارئة: 2222.', src: 'HB' },
          { t: 'يوجد مكتب الرعاية والسلامة المجتمعية (CCSO) في البناية 7، القاعة 13. الاستقبال دون موعد: الثلاثاء والأربعاء من 15:00 إلى 18:00. البريد: CCSO@aui.ma.', src: 'CAT' },
          { t: 'يمكنك أيضًا الإبلاغ عبر الإنترنت: forms.office.com/r/QhCs8X06Xy. تُعالج البلاغات بسرية وعناية؛ يستمع إليك المكتب ويشرح خياراتك ويرافقك خلال الإجراءات.', src: 'CCSO' },
          { t: 'إذا تعرضت لاعتداء جنسي أو شهدته، احتفظ بكل الأدلة ودوّن أكبر عدد ممكن من التفاصيل.', src: 'CCSO' },
          { t: 'منذ سنة 2000 تطبق الجامعة سياسة عدم التسامح مطلقًا مع التحرش والاعتداءات والعنف الجنسي. قد تصل العقوبات إلى الطرد، وبعض الأفعال يعاقب عليها القانون المغربي.', src: 'HB' },
          { t: 'تحالف لا للعنف (NoVA): اطلب 9 من داخل الحرم أو 06 00 66 31 72.', src: 'HB' },
        ],
        formUrl: 'https://forms.office.com/r/QhCs8X06Xy',
      },
      unsafe: {
        title: 'الشعور بعدم الأمان أو وجود من يتبعك',
        steps: [
          { t: 'خارج الحرم، اتصل بالشرطة على 19. قرب الحرم، اتصل بالأمن على 05 35 86 22 22. إن لم يكن لديك رصيد، ادخل مكانًا عامًا واطلب المساعدة.', src: 'HB' },
          { t: 'لاحظ ملامح الشخص. إذا تبعتك سيارة، استدر وامشِ في الاتجاه المعاكس، وحاول حفظ رقم اللوحة واللون ونوع السيارة.', src: 'HB' },
          { t: 'امشِ مع مجموعة ليلًا، وتجنب الأماكن المعزولة مثل الغابة (التجول في غابة الجامعة ممنوع)، واستعمل الحافلة أو سيارة الأجرة الصغيرة.', src: 'HB' },
          { t: 'أضعت مفتاح غرفتك؟ تحقق أولًا من مكتب المفقودات لدى الأمن في البناية 9.', src: 'HB' },
        ],
      },
    },
    officesTitle: 'إلى أين تتوجه', showOnMap: 'عرض على الخريطة', directions: 'الاتجاهات',
    offices: {
      security: { name: 'أمن الحرم الجامعي', where: 'البناية 9، الطابق الأرضي – المفقودات' },
      health: { name: 'المركز الصحي', where: 'البناية 26، الطابق الأرضي – من 8:30 إلى 23:00' },
      ccso: { name: 'مكتب الرعاية والسلامة المجتمعية (CCSO)', where: 'البناية 7، القاعة 13 – الثلاثاء والأربعاء 15:00–18:00' },
      counseling6: { name: 'خدمات الإرشاد النفسي', where: 'البناية 6، القاعة 108' },
      counseling8b: { name: 'خدمات الإرشاد النفسي', where: 'البناية 8B، القاعة 309' },
      housing: { name: 'السكن والحياة الجامعية', where: 'مكتب الاستقبال في البناية 39 (وأيضًا 38)' },
    },
    numbersTitle: 'أرقام مفيدة أخرى', numbersHelp: 'يمكن الاتصال بكل الأرقام الداخلية المكونة من 4 أرقام من خارج الجامعة بطلب 05 35 86 + الرقم الداخلي.', filter: 'تصفية…',
    numbers: {
      security: 'أمن الحرم (الطوارئ)', harassment: 'الإبلاغ العاجل عن التحرش الجنسي', health: 'المركز الصحي (الممرضة المناوبة)', counseling: 'الإرشاد النفسي',
      housingF: 'السكن – الإناث / طوارئ السكن 24/7', housingM: 'السكن – الذكور', hallMen: 'مدير السكن – الذكور', hallWomen: 'مدير السكن – الإناث', mainGate: 'البوابة الرئيسية',
      downtown: 'الأمن – وسط المدينة', securityDirector: 'مدير الأمن والسلامة', nova: 'تحالف لا للعنف (NoVA)', switchboard: 'المقسم الهاتفي',
      maintenance: 'الصيانة (الطوارئ)', its: 'خدمات المعلوميات', insurance: 'التأمين', businessOffice: 'المكتب المالي', enrollment: 'التسجيل',
      oip: 'مكتب البرامج الدولية', library: 'المكتبة', dining: 'خدمات الإطعام', sports: 'الرياضة', studentActivities: 'الأنشطة الطلابية',
      sga: 'مجلس الطلبة', vpsa: 'نائب الرئيس لشؤون الطلبة', store: 'متجر الحرم', postOffice: 'مكتب البريد', police: 'الشرطة (خارج الحرم)',
    },
    sourceLabel: 'المصدر', sourcesNote: 'المصادر: دليل الطالب لجامعة الأخوين 2026–2027؛ تفاصيل مكتب CCSO من الدليل الأكاديمي 2025–2026 وإعلان المكتب في شتنبر 2026. بوصلة مشروع طلابي: في حالة الطوارئ، اتصل دائمًا أولًا.',
  },
}
