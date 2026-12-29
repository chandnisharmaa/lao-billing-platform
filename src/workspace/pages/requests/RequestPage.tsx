import { ConfirmButton, DemoTag, Field } from '../../../components/ui';
import { useDraft } from '../../../components/inputs';
import type { HoursRequest } from '../../../domain/types';
import { store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { REQUEST_STATUS_LABEL } from '../../../requests/status';
import { PageHeader } from '../../PageHeader';
import { go, href, type Route } from '../../router';
import { DetailsTab } from './DetailsTab';
import { DraftTab } from './DraftTab';

export function RequestPage({ request, route }: { request: HoursRequest; route: Route }) {
  const { cases } = useAppState();
  const tab = route.query.get('view') === 'draft' ? 'draft' : 'details';
  const change = (next: HoursRequest) => void store.put('requests', next);
  const title = useDraft(request.title, (value) => value.trim() && change({ ...request, title: value.trim(), updatedAt: new Date().toISOString() }));

  return (
    <>
      <PageHeader
        title={request.title}
        back={{ href: href('requests'), label: 'Additional Hours Requests' }}
        intro={
          <>
            <span className={`status status-${request.status}`}>{REQUEST_STATUS_LABEL[request.status]}</span> {request.isDemo && <DemoTag />}
          </>
        }
      />
      <nav className="tabs" aria-label="Request steps">
        <a href={href('requests', request.id)} aria-current={tab === 'details' ? 'page' : undefined}>
          1. Details
        </a>
        <a href={href('requests', request.id, { view: 'draft' })} aria-current={tab === 'draft' ? 'page' : undefined}>
          2. Draft and approval
        </a>
      </nav>
      {tab === 'details' ? <DetailsTab request={request} change={change} /> : <DraftTab request={request} change={change} />}

      <section className="block request-admin">
        <h2>This request</h2>
        <div className="field-grid">
          <Field label="Name">{(p) => <input {...p} type="text" {...title} />}</Field>
          <Field label="Case">
            {(p) => (
              <select {...p} value={request.caseId ?? ''} onChange={(e) => change({ ...request, caseId: e.target.value || null, updatedAt: new Date().toISOString() })}>
                <option value="">Not linked</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.reference}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <ConfirmButton
          label="Delete request"
          confirmLabel="Delete request"
          message="Delete the answers and the draft? This can’t be undone."
          onConfirm={() => {
            void store.remove({ requests: [request.id] });
            store.record(`${request.title} deleted`, null, request.isDemo);
            go(href('requests'));
          }}
        />
      </section>
    </>
  );
}
