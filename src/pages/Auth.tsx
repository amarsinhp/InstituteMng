import { LoginBox } from '@/components/auth/LoginBox';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang } from '@/hooks/useLang';
import { APP_NAME } from '@/config/app';
import { place } from '@/lib/place';

// Login of the partner portal and the mobile app. The app shows only the institute's own name.
const Auth = () => {
  const { t } = useLang();
  const { brand } = useInstitute();
  const portal = place.kind === 'portal';
  return (
    <LoginBox name={brand?.name || APP_NAME} short={brand?.short_name} logo={brand?.logo_url} label={portal ? t('partner_portal') : undefined} text={t(portal ? 'portal_login_text' : 'login_text')} home="/dashboard">
      {!place.key && <a href="/register" className="py-2">{t('new_institute')}</a>}
    </LoginBox>
  );
};
export default Auth;
