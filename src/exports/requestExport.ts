import type { HoursRequest } from '../domain/types';
import { formatDate, today } from '../deadlines/dates';
import { canExport } from '../requests/requests';
import { draftText } from '../requests/compose';
import { buildDocx, type DocBlock } from './docx';

const approvalLine = (r: HoursRequest) => `Reviewed and approved by ${r.approval!.name}, ${formatDate(today(new Date(r.approval!.at)))}`;

/** Refuses anything the lawyer has not approved in full. The interface hides the buttons too. */
function requireApproval(r: HoursRequest) {
  if (!canExport(r)) throw new Error('This draft has not been approved.');
}

export function requestDocx(r: HoursRequest) {
  requireApproval(r);
  const blocks: DocBlock[] = [{ type: 'title', text: 'Request for additional hours' }];
  for (const s of r.sections) blocks.push({ type: 'heading', text: s.heading }, { type: 'paragraph', text: s.body });
  blocks.push({ type: 'note', text: approvalLine(r) });
  return buildDocx(blocks, { footer: r.isDemo ? 'Demonstration data' : '' });
}

export function requestText(r: HoursRequest): string {
  requireApproval(r);
  return `Request for additional hours\n\n\n${draftText(r.sections)}\n\n\n${approvalLine(r)}\n`;
}
