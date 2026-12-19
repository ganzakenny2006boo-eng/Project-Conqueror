import type { LanguageCode } from '../types/database';

export interface ProposedProviderListing {
  name: string;
  kind: string;
  status: string;
}

export interface MentalHealthConcern {
  title: string;
  description: string;
}

interface PublicSupportContent {
  providerNotice: string;
  proposedProvidersTitle: string;
  proposedProvidersIntro: string;
  providerStatus: string;
  additionalClinics: string;
  additionalClinicsDescription: string;
  concernsTitle: string;
  concernsIntro: string;
  concernsDisclaimer: string;
  requestSupport: string;
  providers: ProposedProviderListing[];
  concerns: MentalHealthConcern[];
}

const content: Record<LanguageCode, PublicSupportContent> = {
  en: {
    providerNotice: 'Temporary proposed listings. These names are not confirmation of a partnership, provider approval, or verified professional credentials.',
    proposedProvidersTitle: 'Proposed Support Providers',
    proposedProvidersIntro: 'The following names are being considered for future collaboration. Details will be updated or removed as discussions and verification progress.',
    providerStatus: 'Temporary listing · confirmation pending',
    additionalClinics: 'Additional clinics',
    additionalClinicsDescription: 'Other clinic names and details will be added after discussions and confirmation.',
    concernsTitle: 'What would you like support with?',
    concernsIntro: 'People seek mental-health support for many different reasons. You do not need to know a diagnosis to ask for guidance.',
    concernsDisclaimer: 'These are examples of concerns for which someone may seek support, not diagnoses. The directory does not mean that a particular provider currently offers each service.',
    requestSupport: 'Request support',
    providers: [
      { name: 'Ndera Hospital', kind: 'Proposed institution', status: 'Temporary listing · confirmation pending' },
      { name: 'Kenny', kind: 'Proposed individual listing', status: 'Temporary listing · details pending' },
      { name: 'Dr Japhet', kind: 'Proposed professional listing', status: 'Temporary listing · credentials pending' },
      { name: 'Dr William', kind: 'Proposed professional listing', status: 'Temporary listing · credentials pending' },
      { name: 'Dr Derrick', kind: 'Proposed professional listing', status: 'Temporary listing · credentials pending' },
    ],
    concerns: [
      { title: 'Stress and burnout', description: 'Feeling overwhelmed, under pressure, exhausted, or unable to cope with everyday demands.' },
      { title: 'Anxiety and panic', description: 'Persistent worry, fear, nervousness, panic episodes, or avoiding situations because of fear.' },
      { title: 'Depression and low mood', description: 'Ongoing sadness, hopelessness, loss of interest, low energy, or difficulty functioning.' },
      { title: 'Trauma and post-traumatic stress', description: 'Distress after violence, accidents, abuse, frightening events, or other traumatic experiences.' },
      { title: 'Grief and bereavement', description: 'Coping with the death of someone, separation, loss, or a major life change.' },
      { title: 'Suicidal thoughts and self-harm', description: 'Thoughts of suicide, urges to hurt yourself, or concern about someone who may be at risk.' },
      { title: 'Psychosis-related experiences', description: 'Hearing or seeing things others do not, strongly held unusual beliefs, or feeling disconnected from reality.' },
      { title: 'Bipolar and significant mood changes', description: 'Periods of unusually elevated energy or mood, deep lows, or major changes in sleep and activity.' },
      { title: 'Alcohol and substance use', description: 'Concern about alcohol, drugs, medication misuse, dependence, or the effects of substance use.' },
      { title: 'Eating and body-image concerns', description: 'Distress about eating, weight, body image, restrictive eating, bingeing, or purging.' },
      { title: 'Sleep difficulties', description: 'Persistent insomnia, nightmares, disrupted sleep, or sleeping much more or less than usual.' },
      { title: 'Anger and emotional regulation', description: 'Difficulty managing anger, strong emotions, impulsive reactions, or frequent conflict.' },
      { title: 'Loneliness and isolation', description: 'Feeling alone, disconnected, excluded, or finding it difficult to build supportive relationships.' },
      { title: 'Relationships and family', description: 'Relationship conflict, marriage difficulties, family tension, separation, or communication challenges.' },
      { title: 'Parenting and caregiver stress', description: 'Emotional strain related to parenting, caring responsibilities, or supporting a family member.' },
      { title: 'Children and adolescents', description: 'Emotional, behavioural, social, or school-related difficulties affecting a child or young person.' },
      { title: 'Attention, learning and development', description: 'Questions or support needs relating to attention, learning, development, ADHD, or autism.' },
      { title: 'Pregnancy and after childbirth', description: 'Emotional difficulties during pregnancy or after birth, including postpartum distress.' },
      { title: 'School, study and work pressure', description: 'Academic stress, workplace difficulties, bullying, performance pressure, or career-related distress.' },
      { title: 'Major life changes', description: 'Difficulty adjusting to relocation, unemployment, illness, disability, retirement, or other transitions.' },
      { title: 'Living with illness or disability', description: 'Emotional and psychosocial support while managing chronic illness, pain, or disability.' },
      { title: 'Self-esteem and confidence', description: 'Low self-worth, shame, persistent self-criticism, or difficulty feeling confident.' },
      { title: 'Social and communication difficulties', description: 'Difficulty interacting with others, making connections, or navigating social situations.' },
      { title: 'Other emotional or psychosocial concerns', description: 'Any other experience affecting your emotional wellbeing, relationships, daily life, or sense of safety.' },
    ],
  },
  fr: {
    providerNotice: 'Références temporaires proposées. Ces noms ne confirment ni un partenariat, ni une approbation, ni des qualifications professionnelles vérifiées.',
    proposedProvidersTitle: 'Prestataires de soutien proposés',
    proposedProvidersIntro: 'Les noms suivants sont envisagés pour une éventuelle collaboration. Les informations seront mises à jour ou retirées au fur et à mesure des échanges et des vérifications.',
    providerStatus: 'Référence temporaire · confirmation en attente',
    additionalClinics: 'Autres cliniques',
    additionalClinicsDescription: 'Les noms et informations des autres cliniques seront ajoutés après discussion et confirmation.',
    concernsTitle: 'Pour quel besoin souhaitez-vous du soutien ?',
    concernsIntro: 'Les personnes recherchent un soutien en santé mentale pour de nombreuses raisons. Il n’est pas nécessaire de connaître un diagnostic pour demander conseil.',
    concernsDisclaimer: 'Ces exemples décrivent des difficultés pour lesquelles une personne peut chercher du soutien ; ils ne constituent pas des diagnostics. Leur présence ne signifie pas qu’un prestataire propose actuellement chaque service.',
    requestSupport: 'Demander du soutien',
    providers: [
      { name: 'Hôpital de Ndera', kind: 'Établissement proposé', status: 'Référence temporaire · confirmation en attente' },
      { name: 'Kenny', kind: 'Personne proposée', status: 'Référence temporaire · informations en attente' },
      { name: 'Dr Japhet', kind: 'Professionnel proposé', status: 'Référence temporaire · qualifications en attente' },
      { name: 'Dr William', kind: 'Professionnel proposé', status: 'Référence temporaire · qualifications en attente' },
      { name: 'Dr Derrick', kind: 'Professionnel proposé', status: 'Référence temporaire · qualifications en attente' },
    ],
    concerns: [
      { title: 'Stress et épuisement', description: 'Se sentir dépassé, sous pression, épuisé ou incapable de faire face aux exigences quotidiennes.' },
      { title: 'Anxiété et crises de panique', description: 'Inquiétude persistante, peur, nervosité, crises de panique ou évitement de certaines situations.' },
      { title: 'Dépression et humeur dépressive', description: 'Tristesse durable, désespoir, perte d’intérêt, manque d’énergie ou difficultés au quotidien.' },
      { title: 'Traumatisme et stress post-traumatique', description: 'Détresse après des violences, accidents, abus, événements effrayants ou autres expériences traumatisantes.' },
      { title: 'Deuil et perte', description: 'Faire face au décès d’un proche, à une séparation, à une perte ou à un changement important.' },
      { title: 'Pensées suicidaires et automutilation', description: 'Pensées suicidaires, envie de se faire du mal ou inquiétude pour une personne qui pourrait être en danger.' },
      { title: 'Expériences liées à la psychose', description: 'Entendre ou voir des choses que les autres ne perçoivent pas, croyances inhabituelles très fortes ou perte de contact avec la réalité.' },
      { title: 'Trouble bipolaire et changements importants de l’humeur', description: 'Périodes d’énergie ou d’humeur inhabituellement élevées, périodes de grande baisse ou changements marqués du sommeil et de l’activité.' },
      { title: 'Alcool et consommation de substances', description: 'Préoccupations liées à l’alcool, aux drogues, au mauvais usage de médicaments, à la dépendance ou à leurs conséquences.' },
      { title: 'Alimentation et image corporelle', description: 'Souffrance liée à l’alimentation, au poids, à l’image corporelle, aux restrictions, aux crises alimentaires ou aux purges.' },
      { title: 'Troubles du sommeil', description: 'Insomnie persistante, cauchemars, sommeil perturbé ou durée de sommeil inhabituellement longue ou courte.' },
      { title: 'Colère et régulation des émotions', description: 'Difficulté à gérer la colère, les émotions intenses, les réactions impulsives ou les conflits fréquents.' },
      { title: 'Solitude et isolement', description: 'Se sentir seul, déconnecté, exclu ou avoir du mal à créer des relations de soutien.' },
      { title: 'Relations et famille', description: 'Conflits relationnels, difficultés conjugales, tensions familiales, séparation ou problèmes de communication.' },
      { title: 'Parentalité et charge des aidants', description: 'Fatigue émotionnelle liée à l’éducation des enfants, aux responsabilités de soins ou au soutien d’un proche.' },
      { title: 'Enfants et adolescents', description: 'Difficultés émotionnelles, comportementales, sociales ou scolaires touchant un enfant ou un jeune.' },
      { title: 'Attention, apprentissage et développement', description: 'Questions ou besoins de soutien concernant l’attention, l’apprentissage, le développement, le TDAH ou l’autisme.' },
      { title: 'Grossesse et période après l’accouchement', description: 'Difficultés émotionnelles pendant la grossesse ou après la naissance, y compris la détresse post-partum.' },
      { title: 'Pression scolaire, universitaire et professionnelle', description: 'Stress lié aux études, difficultés au travail, harcèlement, pression de performance ou inquiétudes professionnelles.' },
      { title: 'Grands changements de vie', description: 'Difficulté à s’adapter à un déménagement, au chômage, à une maladie, à un handicap, à la retraite ou à une transition.' },
      { title: 'Vivre avec une maladie ou un handicap', description: 'Soutien émotionnel et psychosocial face à une maladie chronique, à la douleur ou au handicap.' },
      { title: 'Estime de soi et confiance', description: 'Faible estime de soi, honte, autocritique persistante ou difficulté à avoir confiance en soi.' },
      { title: 'Difficultés sociales et de communication', description: 'Difficulté à interagir, à créer des liens ou à faire face aux situations sociales.' },
      { title: 'Autres difficultés émotionnelles ou psychosociales', description: 'Toute autre expérience qui affecte le bien-être émotionnel, les relations, la vie quotidienne ou le sentiment de sécurité.' },
    ],
  },
  rw: {
    providerNotice: 'Amazina y’agateganyo y’abashobora gukorana natwe. Aya mazina ntasobanura ko ubufatanye bwamaze kwemezwa, ko abatanga serivisi bemerewe, cyangwa ko impamyabumenyi zabo zagenzuwe.',
    proposedProvidersTitle: 'Abatanga Ubufasha Bashobora Gukorana Natwe',
    proposedProvidersIntro: 'Aya mazina arimo gutekerezwaho mu bufatanye bushoboka. Amakuru azavugururwa cyangwa akurweho uko ibiganiro n’igenzura bizagenda.',
    providerStatus: 'Urutonde rw’agateganyo · kwemezwa birategerejwe',
    additionalClinics: 'Andi mavuriro',
    additionalClinicsDescription: 'Amazina n’amakuru y’andi mavuriro bizongerwaho nyuma y’ibiganiro no kubyemeza.',
    concernsTitle: 'Ni iki wifuza gufashwamo?',
    concernsIntro: 'Abantu bashaka ubufasha ku buzima bwo mu mutwe kubera impamvu zitandukanye. Ntugomba kuba uzi indwara ufite kugira ngo usabe kugirwa inama.',
    concernsDisclaimer: 'Ibi ni ingero z’ibibazo umuntu ashobora gushakira ubufasha; si indwara zemejwe. Kuba byashyizwe hano ntibivuze ko umutanga ubufasha runaka atanga buri serivisi.',
    requestSupport: 'Saba ubufasha',
    providers: [
      { name: 'Ibitaro bya Ndera', kind: 'Ikigo gishobora gukorana natwe', status: 'Urutonde rw’agateganyo · kwemezwa birategerejwe' },
      { name: 'Kenny', kind: 'Umuntu ushobora gukorana natwe', status: 'Urutonde rw’agateganyo · amakuru arategerejwe' },
      { name: 'Dr Japhet', kind: 'Inzobere ishobora gukorana natwe', status: 'Urutonde rw’agateganyo · impamyabumenyi zitegerejwe' },
      { name: 'Dr William', kind: 'Inzobere ishobora gukorana natwe', status: 'Urutonde rw’agateganyo · impamyabumenyi zitegerejwe' },
      { name: 'Dr Derrick', kind: 'Inzobere ishobora gukorana natwe', status: 'Urutonde rw’agateganyo · impamyabumenyi zitegerejwe' },
    ],
    concerns: [
      { title: 'Guhangayika no kunanirwa mu mutwe', description: 'Kumva ibintu bikurenze, guhorana igitutu, kunanirwa cyangwa kubura ubushobozi bwo guhangana n’ibisabwa buri munsi.' },
      { title: 'Ubwoba n’ibitero by’ubwoba', description: 'Guhorana impungenge, ubwoba, guhagarika umutima cyangwa kwirinda ibintu kubera ubwoba.' },
      { title: 'Agahinda gakabije no kwiheba', description: 'Agahinda kamara igihe, kwiheba, kubura ubushake, imbaraga nke cyangwa kunanirwa gukora ibikorwa bya buri munsi.' },
      { title: 'Ihungabana n’ingaruka z’ibyago bikomeye', description: 'Kugira ibibazo byo mu mutwe nyuma y’ihohoterwa, impanuka, ibyakubabaje cyangwa ibindi bintu biteye ubwoba.' },
      { title: 'Agahinda ko kubura uwo wakundaga', description: 'Guhangana n’urupfu rw’uwo wakundaga, gutandukana, igihombo cyangwa impinduka zikomeye mu buzima.' },
      { title: 'Ibitekerezo byo kwiyahura no kwikomeretsa', description: 'Kugira ibitekerezo byo kwiyahura, kwifuza kwikomeretsa cyangwa guhangayikira umuntu ushobora kuba ari mu kaga.' },
      { title: 'Ibibazo byo kutabona cyangwa kumva ibintu nk’abandi', description: 'Kumva cyangwa kubona ibintu abandi batabona, kugira imyizerere idasanzwe ikomeye cyangwa kutamenya neza ibiri ukuri.' },
      { title: 'Impinduka zikomeye z’imyumvire', description: 'Ibihe byo kugira imbaraga cyangwa ibyishimo birenze ibisanzwe, ibihe by’agahinda gakomeye cyangwa impinduka mu bitotsi no mu bikorwa.' },
      { title: 'Inzoga n’ibindi biyobyabwenge', description: 'Impungenge zijyanye n’inzoga, ibiyobyabwenge, gukoresha nabi imiti, kubatwa na byo cyangwa ingaruka zabyo.' },
      { title: 'Imirire n’uko umuntu abona umubiri we', description: 'Guhangayikishwa no kurya, ibiro, ishusho y’umubiri, kwiyima ibiryo cyangwa kurya birenze urugero.' },
      { title: 'Ibibazo byo gusinzira', description: 'Kubura ibitotsi igihe kirekire, kurota nabi, gusinzira nabi cyangwa gusinzira cyane cyangwa duke bidasanzwe.' },
      { title: 'Uburakari no kugenzura amarangamutima', description: 'Kunanirwa kugenzura uburakari, amarangamutima akomeye, gukora ibintu utabanje gutekereza cyangwa guhora mu makimbirane.' },
      { title: 'Irungu no kwigunga', description: 'Kumva uri wenyine, utandukanye n’abandi, usigaye inyuma cyangwa kunanirwa kubaka umubano ugufasha.' },
      { title: 'Imibanire n’umuryango', description: 'Amakimbirane mu mibanire, ibibazo by’abashakanye, amakimbirane mu muryango cyangwa kunanirwa kuganira neza.' },
      { title: 'Kurera no kwita ku bandi', description: 'Umunaniro wo mu mutwe uterwa no kurera, kwita ku muntu urwaye cyangwa gufasha uwo mu muryango.' },
      { title: 'Abana n’ingimbi n’abangavu', description: 'Ibibazo by’amarangamutima, imyitwarire, imibanire cyangwa ishuri bigira ingaruka ku mwana cyangwa umwangavu.' },
      { title: 'Kwita ku bitekerezo, kwiga no gukura', description: 'Ibibazo cyangwa ubufasha bukenewe ku kwita ku bitekerezo, kwiga, gukura, ADHD cyangwa autism.' },
      { title: 'Gutwita na nyuma yo kubyara', description: 'Ibibazo by’amarangamutima mu gihe cyo gutwita cyangwa nyuma yo kubyara.' },
      { title: 'Igitutu cyo ku ishuri, muri kaminuza no ku kazi', description: 'Guhangayikishwa n’amasomo, ibibazo ku kazi, gutotezwa cyangwa igitutu cyo gukora neza.' },
      { title: 'Impinduka zikomeye mu buzima', description: 'Kugorwa no kumenyera kwimuka, kubura akazi, uburwayi, ubumuga, ikiruhuko cy’izabukuru cyangwa izindi mpinduka.' },
      { title: 'Kubana n’uburwayi cyangwa ubumuga', description: 'Ubufasha bwo mu marangamutima no mu mibereho ku muntu ufite uburwayi bw’igihe kirekire, ububabare cyangwa ubumuga.' },
      { title: 'Kwiyizera no kwiyakira', description: 'Kwisuzugura, kugira ipfunwe, guhora wicira urubanza cyangwa kubura icyizere muri wowe.' },
      { title: 'Ibibazo byo kuganira no kubana n’abandi', description: 'Kugorwa no kuganira n’abandi, kugirana ubucuti cyangwa kwitwara mu bandi.' },
      { title: 'Ibindi bibazo by’amarangamutima n’imibereho', description: 'Ikindi kibazo cyose kigira ingaruka ku marangamutima, imibanire, ubuzima bwa buri munsi cyangwa umutekano wawe.' },
    ],
  },
};

export function getPublicSupportContent(language: LanguageCode): PublicSupportContent {
  return content[language] ?? content.en;
}
