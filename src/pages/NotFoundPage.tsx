import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { Card, EmptyState } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <Card>
      <EmptyState
        icon={<Compass className="h-8 w-8" />}
        title={t('notFound.title')}
        text={t('notFound.text')}
        action={
          <Link to="/">
            <Button>{t('notFound.home')}</Button>
          </Link>
        }
      />
    </Card>
  );
}
