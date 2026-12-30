import { recordsRoute } from '@/features/records-pages/server/records-route';

export const dynamic = 'force-static';
export const revalidate = 300;

const route = recordsRoute('donations');
export const generateMetadata = route.generateMetadata;
export default route.Page;
