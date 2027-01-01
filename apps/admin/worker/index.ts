// In front of the admin portal. It only gives the files, and keeps the pages out of Google and out of other websites' frames.
import { APP_NAME } from '../../../packages/shared/src/config/app';
import { BaseEnv, file, safe, setHead } from '../../../packages/shared/worker/site';

export default {
  async fetch(req: Request, env: BaseEnv): Promise<Response> {
    const got = await file(req, env.ASSETS, '/_admin');
    return got.file ?? safe(setHead(got.page!, { title: `Admin portal | ${APP_NAME}`, meta: {}, add: '<meta name="robots" content="noindex">' }));
  },
};
