import type { LanguageCode } from '../types/database';

export interface SupportCategory {
  value: string;
  title: string;
  description: string;
}

const categories: Record<LanguageCode, SupportCategory[]> = {
  en: [
    { value: 'Counselling', title: 'Counselling', description: 'Individual, couples, family and group counselling services.' },
    { value: 'Psychological support', title: 'Psychological support', description: 'Support offered by appropriately qualified psychological professionals.' },
    { value: 'Psychiatric services', title: 'Psychiatric services', description: 'Psychiatric consultations and related professional services.' },
    { value: 'Family and relationship support', title: 'Family and relationship support', description: 'Support for family, parenting and relationship needs.' },
    { value: 'Youth and adolescent support', title: 'Youth and adolescent support', description: 'Age-appropriate support for children, adolescents and young people.' },
    { value: 'Stress management', title: 'Stress management', description: 'Guidance and support for managing stress and everyday pressures.' },
    { value: 'Community and nonprofit support', title: 'Community and nonprofit support', description: 'Community-based programmes and support from nonprofit organisations.' },
    { value: 'Psychosocial support', title: 'Psychosocial support', description: 'Practical and social support that helps people access appropriate community and professional services.' },
    { value: 'Urgent support and crisis referrals', title: 'Urgent support and crisis referrals', description: 'Referral pathways for people seeking urgent support. Immediate danger requires emergency help, not an ordinary booking.' },
    { value: 'Professional consultations', title: 'Professional consultations', description: 'Appointments with listed support professionals.' },
    { value: 'Other support services', title: 'Other support services', description: 'Explore other support services listed by providers.' },
  ],
  fr: [
    { value: 'Counselling', title: 'Conseil et accompagnement', description: 'Services de conseil individuel, conjugal, familial et de groupe.' },
    { value: 'Psychological support', title: 'Soutien psychologique', description: 'Soutien proposé par des professionnels qualifiés en psychologie.' },
    { value: 'Psychiatric services', title: 'Services psychiatriques', description: 'Consultations psychiatriques et services professionnels associés.' },
    { value: 'Family and relationship support', title: 'Soutien familial et relationnel', description: 'Soutien concernant la famille, la parentalité et les relations.' },
    { value: 'Youth and adolescent support', title: 'Soutien aux jeunes et adolescents', description: 'Soutien adapté aux enfants, adolescents et jeunes.' },
    { value: 'Stress management', title: 'Gestion du stress', description: 'Conseils et soutien pour gérer le stress et les pressions quotidiennes.' },
    { value: 'Community and nonprofit support', title: 'Soutien communautaire et associatif', description: 'Programmes communautaires et soutien des organisations à but non lucratif.' },
    { value: 'Psychosocial support', title: 'Soutien psychosocial', description: 'Soutien pratique et social facilitant l’accès aux services communautaires et professionnels adaptés.' },
    { value: 'Urgent support and crisis referrals', title: 'Soutien urgent et orientations de crise', description: 'Parcours d’orientation pour les personnes recherchant un soutien urgent. En cas de danger immédiat, contactez les services d’urgence.' },
    { value: 'Professional consultations', title: 'Consultations professionnelles', description: 'Rendez-vous avec les professionnels de soutien répertoriés.' },
    { value: 'Other support services', title: 'Autres services de soutien', description: 'Découvrez les autres services proposés par les prestataires répertoriés.' },
  ],
  rw: [
    { value: 'Counselling', title: 'Ubujyanama', description: 'Serivisi z’ubujyanama ku muntu ku giti cye, ku bashakanye, ku miryango no mu matsinda.' },
    { value: 'Psychological support', title: 'Ubufasha mu by’imitekerereze', description: 'Ubufasha butangwa n’inzobere zibifitiye ubumenyi n’impamyabushobozi.' },
    { value: 'Psychiatric services', title: 'Serivisi z’ubuvuzi bwo mu mutwe', description: 'Kugana inzobere mu buvuzi bwo mu mutwe n’izindi serivisi zijyanye na bwo.' },
    { value: 'Family and relationship support', title: 'Ubufasha ku muryango n’imibanire', description: 'Ubufasha ku bibazo birebana n’umuryango, kurera no kubana neza.' },
    { value: 'Youth and adolescent support', title: 'Ubufasha ku bana n’urubyiruko', description: 'Ubufasha bujyanye n’imyaka y’abana, ingimbi, abangavu n’urubyiruko.' },
    { value: 'Stress management', title: 'Ubufasha mu guhangana n’igitutu', description: 'Inama n’ubufasha mu guhangana n’igitutu n’ibisabwa bya buri munsi.' },
    { value: 'Community and nonprofit support', title: 'Ubufasha butangwa n’imiryango', description: 'Gahunda z’ubufasha zishingiye ku muryango n’imiryango itagamije inyungu.' },
    { value: 'Psychosocial support', title: 'Ubufasha mu mibereho n’imibanire', description: 'Ubufasha bufatika n’ubushingiye ku mibanire bufasha kubona serivisi z’umuryango n’iz’inzobere.' },
    { value: 'Urgent support and crisis referrals', title: 'Ubufasha bwihutirwa no koherezwa ahandi', description: 'Inzira zo kubona ubufasha bwihutirwa. Iyo hari akaga kihuse, hamagara inzego z’ubutabazi aho gutegereza gahunda isanzwe.' },
    { value: 'Professional consultations', title: 'Kugana inzobere', description: 'Gusaba gahunda yo kubonana n’abatanga ubufasha bari ku rutonde.' },
    { value: 'Other support services', title: 'Izindi serivisi z’ubufasha', description: 'Reba izindi serivisi z’ubufasha zashyizwe ku rutonde n’abazitanga.' },
  ],
};

export function getSupportCategories(language: LanguageCode): SupportCategory[] {
  return categories[language] ?? categories.en;
}
