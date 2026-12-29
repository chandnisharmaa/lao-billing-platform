import type { SourceDocument } from '../types';
import { LAO } from '../links';

const pageDate = 'No date shown on the page';

export const DOCUMENTS: SourceDocument[] = [
  { id: 'rules', title: 'Legal Aid Services Rules', url: LAO.rules, documentDate: 'Consolidated to March 31, 2025', kind: 'pdf' },
  { id: 'tariff', title: 'Tariff and Billing Handbook', url: LAO.tariffHandbook, documentDate: 'Updated July 27, 2026', kind: 'pdf' },
  { id: 'disbursements', title: 'Disbursements Handbook', url: LAO.disbursementsHandbook, documentDate: 'Updated April 2026', kind: 'pdf' },
  { id: 'submitting', title: 'Policy: Submitting certificate accounts', url: LAO.submittingAccounts, documentDate: 'Published October 2021', kind: 'pdf' },
  { id: 'extension', title: 'Policy: Certificate reinstatement and extension', url: LAO.certificateExtension, documentDate: 'Published October 2021', kind: 'pdf' },
  { id: 'acknowledgement', title: 'Policy: Certificate acknowledgement', url: LAO.certificateAcknowledgement, documentDate: 'Published October 2021', kind: 'pdf' },
  { id: 'prior-authorization', title: 'Policy: Disbursements requiring prior authorization', url: LAO.priorAuthorization, documentDate: 'Published October 2021', kind: 'pdf' },
  { id: 'deadlines-page', title: 'Billing deadlines', url: LAO.deadlines, documentDate: pageDate, kind: 'page' },
  { id: 'family-tips', title: 'Billing tips for family lawyers', url: LAO.familyTips, documentDate: pageDate, kind: 'page' },
  { id: 'dockets-page', title: 'Dockets', url: LAO.dockets, documentDate: pageDate, kind: 'page' },
  { id: 'discretion-page', title: 'Discretion', url: LAO.discretion, documentDate: pageDate, kind: 'page' },
  { id: 'discretion-guidelines', title: 'Discretion guidelines', url: LAO.discretionGuidelines, documentDate: pageDate, kind: 'page' },
  { id: 'annual-limits', title: 'Annual billing limits', url: LAO.annualLimits, documentDate: pageDate, kind: 'page' },
  { id: 'eft', title: 'Electronic Fund Transfer (EFT) messages', url: LAO.eftMessages, documentDate: pageDate, kind: 'page' },
  { id: 'rules-page', title: 'LASA 2020 Rules and Policies', url: LAO.rulesAndPolicies, documentDate: pageDate, kind: 'page' },
];

export function documentById(id: string): SourceDocument | undefined {
  return DOCUMENTS.find((d) => d.id === id);
}
