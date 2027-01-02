import { BRAND } from '../config/brand';

export const WORKSPACE_URL = './workspace/';

/** The one main button on the website. */
export function TryButton({ large = false }: { large?: boolean }) {
  return (
    <a className={large ? 'btn btn-primary btn-large' : 'btn btn-primary'} href={WORKSPACE_URL}>
      Try {BRAND.name}
    </a>
  );
}
