import { CheckCircle2, CircleSlash, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { BackupButton } from './backup-button';
import type { SecretHeaderState, SettingsView } from './load-settings';

/**
 * Label / value pair (description-list.md). The layout follows the width of the <dl> (@container), not the screen:
 * stacked under 384px, a 7rem label column from 384px, 12rem from 576px. `pair` keeps two equal columns below 576px
 * (the Odoo column map: both sides are short codes, stacking would double the block's height).
 */
function Row({ term, children, pair = false }: { term: string; children: ReactNode; pair?: boolean }) {
  const columns = pair
    ? 'grid-cols-2 gap-4 @xl:grid-cols-[12rem_minmax(0,1fr)] @xl:gap-6'
    : 'gap-0.5 @sm:grid-cols-[7rem_minmax(0,1fr)] @sm:gap-6 @xl:grid-cols-[12rem_minmax(0,1fr)]';
  return (
    <div className={`grid items-baseline border-b border-border py-2.5 text-sm last:border-b-0 ${columns}`}>
      <dt className="min-w-0 wrap-anywhere text-muted-foreground">{term}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere text-foreground">{children}</dd>
    </div>
  );
}

const DL = '@container';

const SECRET = {
  configured: { icon: CheckCircle2, label: 'configured', tone: 'text-status-pass' },
  not_set: { icon: CircleSlash, label: 'notSet', tone: 'text-status-skipped' },
  invalid: { icon: XCircle, label: 'invalid', tone: 'text-status-fail' },
} as const satisfies Record<SecretHeaderState, { icon: typeof CheckCircle2; label: string; tone: string }>;

const num = (chunks: ReactNode) => <span className="num">{chunks}</span>;

/** Settings are read-only here: values come from the environment (.env) and the rules in the database. The secret header shows only its state. */
export function SettingsPanels({ view }: { view: SettingsView }) {
  const t = useTranslations('settings');
  const secret = SECRET[view.secretHeader];
  const SecretIcon = secret.icon;
  return (
    <>
      <Panel title={t('connection.title')} id="settings-connection">
        <dl className={DL}>
          <Row term={t('connection.storeUrl')}><span className="num">{view.storeUrl}</span></Row>
          <Row term={t('connection.rate')}>{t.rich('connection.rateValue', { n: view.requestsPerSecond, rate: String(view.requestsPerSecond), num })}</Row>
          <Row term={t('connection.pdpHtml')}>{t.rich('connection.pdpHtmlValue', { n: view.pdpHtmlMaxAgeHours, hours: String(view.pdpHtmlMaxAgeHours), num })}</Row>
          <Row term={t('connection.secretHeader')}>
            <span className={`inline-flex items-center gap-1.5 font-medium ${secret.tone}`}>
              <SecretIcon aria-hidden="true" className="size-4" />
              {t(`connection.secret.${secret.label}`)}
            </span>
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{t('connection.secretNote')}</span>
          </Row>
        </dl>
      </Panel>
      <Panel title={t('machine.title')} id="settings-machine">
        <dl className={DL}>
          <Row term={t('machine.timezone')}>{t.rich('machine.timezoneValue', { zone: view.timezone, num })}</Row>
          <Row term={t('machine.dataDir')}><span className="num">{view.dataDir}</span></Row>
          <Row term={t('machine.dbFile')}><span className="num">{view.dbFile}</span></Row>
        </dl>
      </Panel>
      <Panel title={t('backup.title')} hint={t('backup.hint')} id="settings-backup">
        <BackupButton />
      </Panel>
      <Panel title={t('odooColumns.title')} hint={t('odooColumns.hint')} id="settings-odoo-columns">
        {view.odooColumns ? (
          <dl lang="en" className={DL}>
            {view.odooColumns.map(([field, column]) => (
              <Row key={field} term={field} pair><span className="num">{column}</span></Row>
            ))}
          </dl>
        ) : (
          <Banner variant="error" title={t('odooColumns.unreadable')} />
        )}
      </Panel>
      {view.thresholds ? (
        <Panel title={t('thresholds.title')} hint={t('thresholds.hint')} id="settings-thresholds">
          <dl className={DL}>
            <Row term="old_sku_max">{t.rich('thresholds.oldSkuMax', { value: String(view.thresholds.oldSkuMax ?? '–'), num })}</Row>
            <Row term="wreath_new_min">{t.rich('thresholds.wreathNewMin', { value: String(view.thresholds.wreathNewMin ?? '–'), num })}</Row>
          </dl>
        </Panel>
      ) : null}
      {view.ruleErrors.length ? <RuleErrorsPanel lines={view.ruleErrors} /> : null}
    </>
  );
}
