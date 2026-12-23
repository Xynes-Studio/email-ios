import { Loading, Note, Screen } from '../../../src/components/ui';
import { TemplateEditor } from '../../../src/features/templates/TemplateEditor';
import { useTemplate } from '../../../src/features/templates/useTemplate';

export default function EditTemplate() {
  const { loading, error, value } = useTemplate();
  if (loading) return <Loading />;
  if (!value) return <Screen><Note error>{error}</Note></Screen>;
  return <TemplateEditor template={value} />;
}
