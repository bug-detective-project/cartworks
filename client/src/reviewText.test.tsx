import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { reviewText } from './reviewText.tsx';

const show = (body: string) => render(<p data-testid="review">{reviewText(body)}</p>);

describe('the text of a review', () => {
  it('shows markup as text', () => {
    const body = 'Loved it <img src=x onerror=alert(1)> and <script>alert(2)</script> <b>solid</b>';
    const { container } = show(body);
    expect(screen.getByTestId('review')).toHaveTextContent(body);
    expect(container.querySelector('img, script')).toBeNull();
    expect(container.querySelectorAll('b')).toHaveLength(0);
  });

  it('turns **heavy** into bold', () => {
    const { container } = show('It is **heavy**, so use **two hands**.');
    expect(screen.getByTestId('review')).toHaveTextContent('It is heavy, so use two hands.');
    expect([...container.querySelectorAll('b')].map((bold) => bold.textContent)).toEqual(['heavy', 'two hands']);
  });

  it('keeps markup inside the bold as text too', () => {
    const { container } = show('**<i>very</i>** nice');
    expect(container.querySelector('b')).toHaveTextContent('<i>very</i>');
    expect(container.querySelector('i')).toBeNull();
  });

  it('leaves a lone ** as it is, and keeps the line breaks of the customer', () => {
    show('5 ** 2 is 25\nSecond line');
    expect(screen.getByTestId('review').textContent).toBe('5 ** 2 is 25\nSecond line');
  });
});
