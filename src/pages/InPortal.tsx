import { Screen } from '@/components/app/Screen';
import { Empty } from '@/components/app/States';
import { Button } from '@/components/ui/button';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang } from '@/hooks/useLang';

// The mobile app has the daily work. Set-up pages open in the partner portal.
const InPortal = ({ path }: { path: string }) => {
  const { t } = useLang();
  const { links } = useInstitute();
  return <Screen title={t('partner_portal')} back={true}><Empty title={t('in_portal')} text={t('in_portal_text')}><Button asChild><a href={`${links.portal}${path}`}>{t('open_portal')}</a></Button></Empty></Screen>;
};
export default InPortal;
