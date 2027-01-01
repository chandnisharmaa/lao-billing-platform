/** Product naming lives here so it can be changed in one place (and in the HTML page titles). */
export const BRAND = {
  name: 'Owed',
  independence: 'Owed is independent. Legal Aid Ontario did not make it, does not run it and has not endorsed it.',
  notAdvice:
    'It checks your log against rules LAO has published. It does not give legal advice, send anything to LAO, or decide what LAO will pay.',
} as const;

/**
 * Who runs Owed. The policy pages print whatever is filled in here. Until there is an email or
 * address, they point to the project's public issue page, which works but is not private.
 */
export const BUSINESS = {
  legalName: '',
  email: 'sharma.chandnii001@gmail.com',
  address: '',
  issues: 'https://github.com/chandnisharmaa/lao-billing-platform/issues',
  policiesUpdated: 'January 1, 2027',
} as const;
