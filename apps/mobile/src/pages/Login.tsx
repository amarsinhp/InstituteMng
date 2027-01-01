import { LoginBox } from '@shared/components/auth/LoginBox';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';

// The app shows only the institute's own name.
const Login = () => {
  const { t } = useLang();
  const { brand } = useInstitute();
  return <LoginBox name={brand?.name || APP_NAME} short={brand?.short_name} logo={brand?.logo_url} text={t('login_text')} home="/dashboard" />;
};
export default Login;
