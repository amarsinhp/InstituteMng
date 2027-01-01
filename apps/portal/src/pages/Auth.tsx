import { LoginBox } from '@shared/components/auth/LoginBox';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';
import { place } from '@shared/lib/place';

const Auth = () => {
  const { t } = useLang();
  const { brand } = useInstitute();
  return (
    <LoginBox name={brand?.name || APP_NAME} short={brand?.short_name} logo={brand?.logo_url} label={t('partner_portal')} text={t('portal_login_text')} home="/dashboard">
      {!place.key && <a href="/register" className="py-2">{t('new_institute')}</a>}
    </LoginBox>
  );
};
export default Auth;
