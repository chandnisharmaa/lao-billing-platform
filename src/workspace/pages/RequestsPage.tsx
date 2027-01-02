import { EmptyState } from '../../components/ui';
import { newId, store } from '../../persistence/store';
import { useAppState } from '../../persistence/useStore';
import { newRequest } from '../../requests/requests';
import type { PageProps } from '../App';
import { PageHeader } from '../PageHeader';
import { go, href } from '../router';
import { RequestRows } from '../tables';
import { RequestPage } from './requests/RequestPage';

export function startRequest(caseId: string | null) {
  const caseRecord = store.getState().cases.find((c) => c.id === caseId) ?? null;
  const request = newRequest(newId(), caseRecord);
  void store.put('requests', request);
  store.record(`${request.title} started`, href('requests', request.id), request.isDemo);
  go(href('requests', request.id));
}

export function RequestsPage({ route }: PageProps) {
  const { requests } = useAppState();
  if (route.id) {
    const request = requests.find((r) => r.id === route.id);
    return request ? (
      <RequestPage key={request.id} request={request} route={route} />
    ) : (
      <>
        <PageHeader title="Request not found" back={{ href: href('requests'), label: 'Additional Hours Requests' }} />
        <p>It may have been deleted from this browser.</p>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Additional Hours Requests"
        intro="Answer some questions about the case and Tenths puts your answers into a draft. Anything you skip is left as a yellow blank."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => startRequest(null)}>
            Start a request
          </button>
        }
      />
      {requests.length ? (
        <RequestRows requests={requests} empty="" />
      ) : (
        <EmptyState title="No requests yet">
          <p>If you start from a case, its certificate details are filled in for you.</p>
        </EmptyState>
      )}
    </>
  );
}
