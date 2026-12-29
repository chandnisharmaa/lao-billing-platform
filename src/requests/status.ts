import type { HoursRequest, RequestRoute } from '../domain/types';

export const REQUEST_STATUS_LABEL: Record<HoursRequest['status'], string> = {
  collecting: 'Collecting details',
  drafting: 'Draft to review',
  approved: 'Approved by you',
  sent: 'Sent to LAO',
};

export const ROUTE_LABEL: Record<RequestRoute, string> = {
  authorization: 'Added authorization',
  discretion: 'Discretionary increase',
  'case-management': 'Case management budget',
};

export function inProgress(request: HoursRequest): boolean {
  return request.status !== 'sent';
}
