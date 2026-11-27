import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from './test/renderApp.tsx';

it('shows the shop name in the header', async () => {
  await renderApp('/');
  expect(screen.getByRole('banner')).toHaveTextContent('Alder & Finch');
});
