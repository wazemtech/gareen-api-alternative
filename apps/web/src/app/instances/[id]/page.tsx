import { InstanceDetail } from '../../../components/instance-detail';

export default function InstancePage({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  return <InstanceDetail key={params.id} instanceId={params.id} tab={searchParams.tab || 'overview'} />;
}
