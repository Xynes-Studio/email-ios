import { Loading, Note, Screen } from '../../../src/components/ui';
import { ComposeScreen } from '../../../src/features/compose/ComposeScreen';
import { useTemplate } from '../../../src/features/templates/useTemplate';

export default function UseTemplate() {
  const { loading, error, value } = useTemplate();
  if (value) return <ComposeScreen template={value} />;
  if (loading) return <Loading />;
  return <Screen><Note error>{error}</Note></Screen>;
}
