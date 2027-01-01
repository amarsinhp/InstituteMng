import { MessageCircle } from 'lucide-react';
import { isMobile, waLink } from '@shared/lib/format';
import { Actions, Btn, EnquiryForm, Photos, Points, Questions, Visit } from './parts';
import { Design, P, useWords } from './words';

type Q = P & { d: Design };

export function Courses({ site, d }: Q) {
  const { t } = useWords(site);
  return <d.Box first title={t('our_courses')}>{site.courses.length ? <d.CourseList site={site} list={site.courses} /> : <p className="text-xl">{t('courses_soon')}</p>}<div className="pt-8"><Actions site={site} /></div></d.Box>;
}
export function Gallery({ site, d }: Q) {
  const { t } = useWords(site);
  return <d.Box first title={t('gallery')}>{site.photos.length ? <Photos site={site} /> : <p className="text-xl">{t('photos_soon')}</p>}</d.Box>;
}
export function About({ site, d }: Q) {
  const { t, about, points, faqs, services } = useWords(site);
  return (
    <>
      <d.Box first title={t('about_us')}><div className="grid gap-10 lg:grid-cols-[3fr_2fr]"><div className="space-y-8"><p className={`whitespace-pre-line ${d.look.lead}`}>{about}</p><Actions site={site} /></div><Visit site={site} /></div></d.Box>
      {points.length > 0 && <d.Box title={t('what_you_get')}><Points site={site} /></d.Box>}
      {services && <d.Box title={t('site_services')}><p className="max-w-[60ch] whitespace-pre-line text-xl leading-relaxed">{services}</p></d.Box>}
      {faqs.length > 0 && <d.Box title={t('questions')}><Questions site={site} /></d.Box>}
    </>
  );
}
export function Contact({ site, d }: Q) {
  const { t } = useWords(site);
  return (
    <d.Box first title={t('admission_enquiry')}><p className="pb-6 text-xl">{t('admission_enquiry_text')}</p>
      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]"><EnquiryForm site={site} />
        <div className="space-y-6"><h2 className="text-2xl font-bold">{t('visit_us')}</h2><Visit site={site} />{isMobile(site.whatsapp) && <Btn href={waLink(site.whatsapp!)}><MessageCircle className="h-5 w-5" aria-hidden />{t('whatsapp')}</Btn>}</div></div>
    </d.Box>
  );
}
export function Privacy({ site, d }: Q) {
  const { t, address } = useWords(site);
  return <d.Box first title={t('privacy')}><div className="max-w-[68ch] space-y-7 text-lg leading-relaxed">{([1, 2, 3, 4, 5] as const).map((n) => <div key={n} className="space-y-1.5"><h2 className="text-2xl font-bold">{t(`privacy_h${n}`)}</h2><p>{t(`privacy_p${n}`, { name: site.name, phone: site.phone ?? '', address })}</p></div>)}</div></d.Box>;
}
