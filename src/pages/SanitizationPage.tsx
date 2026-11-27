import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { SanitizationWorkspaceShell } from '../features/sanitization/SanitizationWorkspaceShell';

export function SanitizationPage() {
  useDocumentTitle('Sanitization Workspace');

  return <SanitizationWorkspaceShell />;
}
