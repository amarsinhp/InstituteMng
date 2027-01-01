import { useLocation } from 'react-router-dom';
import { Screen } from '@/components/Screen';
import { Empty } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';

// A page that is not in the app opens in the partner portal.
const InPortal = () => {
  const { t } = useLang();
  const { links } = useInstitute();
  const { pathname, search } = useLocation();
  return <Screen title={t('partner_portal')} back><Empty title={t('in_portal')} text={t('in_portal_text')}><Button asChild><a href={`${links.portal}${pathname}${search}`}>{t('open_portal')}</a></Button></Empty></Screen>;
};
export default InPortal;
